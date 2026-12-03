using System.Text.Json;
using Kustodian.Graph.Query;
using Kustodian.Graph.Run;
using Microsoft.Extensions.Logging;
using Kustodian.Sources.Arg;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kustodian.Sources.Hunting;

/// <summary>
/// The <c>hunting</c> source: a run on Microsoft Defender's advanced hunting through <see cref="HuntingClient"/>. The parameters are
/// substituted as for Graph (<see cref="ParameterSubstitution"/>), and a query error's position is mapped back to the query as
/// written. The timespan is the run's option, or 30 days. Every way a run can fail is an outcome of the <see cref="RunResult"/>
/// (sign-in included); only <see cref="ConsentRequiredException"/> and the caller cancelling are thrown.
/// </summary>
public sealed class HuntingQuerySource(HuntingClient client, ArmDirectory directory, TimeProvider time, ILogger<HuntingQuerySource>? logger = null) : IQuerySource
{
    public const string DefaultTimespan = "P30D";

    /// <summary>The longest timespan with a workspace (<see cref="QueryOptions.MaxTimespanWithWorkspace"/>).</summary>
    public const string WorkspaceTimespan = "P730D";

    private readonly ILogger<HuntingQuerySource> _log = logger ?? NullLogger<HuntingQuerySource>.Instance;

    public string Name => "hunting";

    public async Task<RunResult> RunAsync(QueryRunRequest request, IProgress<RunEvent>? progress, CancellationToken ct)
    {
        var diagnostics = new RunDiagnostics(time, request.RunId);
        var started = time.GetTimestamp();

        RunResult End(RunOutcome outcome, string? message, GraphQueryError? error = null, HuntingAnswer? answer = null) =>
            new(outcome, message, error, answer?.Columns ?? [], answer?.Rows ?? [], answer?.Rows.Count ?? 0, [], time.GetElapsedTime(started))
            {
                RunId = diagnostics.RunId,
                Diagnostics = diagnostics.Entries,
                Permissions = outcome == RunOutcome.NoPermission ? [HuntingClient.Permission] : [],
            };

        var substitution = ParameterSubstitution.Apply(request.Kql, request.Parameters);
        if (substitution.Missing is { } missing)
        {
            return End(RunOutcome.QueryError, $"Fill in {missing} before running.");
        }

        if (substitution.Error is { } invalid)
        {
            return End(RunOutcome.QueryError, invalid.Message);
        }

        var workspace = request.Options?.Workspaces is { Count: > 0 } chosen ? chosen[0] : null;
        // The name shown is the account's own: the request's is the text of whoever wrote the query.
        var name = workspace?.Name;
        ArmWorkspace? match = null;
        try
        {
            // Graph answers from the primary workspace when it can't find the one asked for, so the id is only sent once the
            // account's own list has it.
            if (workspace is not null)
            {
                var access = await WorkspaceCheck.RunAsync(directory, request.AccountKey, workspace, ct);
                if (access is not ArmWorkspace found)
                {
                    return End(RunOutcome.WorkspaceUnavailable, access.Value as string);
                }

                match = found;
                name = match.Name;
                diagnostics.Add(new DiagnosticEntry(diagnostics.NowMs, DiagnosticKinds.Note,
                    $"If Defender can't reach {name}, it answers from your primary workspace.", null, null, null));
            }

            progress?.Report(new RunEvent("requesting", "Running the query in Microsoft Defender", diagnostics.RunId));
            // Graph applies the shorter of the timespan (30 days when none is sent) and the query's own filter, so "Set in query"
            // sends the longest the data reaches back.
            var timespan = QueryOptions.SentTimespan(request.Options, DefaultTimespan) ?? (match is null ? DefaultTimespan : WorkspaceTimespan);
            var answer = await client.RunAsync(request.AccountKey, substitution.Text!, timespan,
                match?.CustomerId, diagnostics, ct);
            progress?.Report(new RunEvent("done", "Microsoft Defender answered", diagnostics.RunId));
            if (answer.Outcome == RunOutcome.QueryError && answer is { Line: { } line, Column: { } column })
            {
                var (mappedLine, mappedColumn) = substitution.MapBack(line, column);
                return End(answer.Outcome, answer.Message, new GraphQueryError(mappedLine, mappedColumn, answer.Message ?? ""));
            }

            if (match is not null && answer.Outcome == RunOutcome.Ok && ForeignTenantId(answer, match.CustomerId))
            {
                diagnostics.Add(new DiagnosticEntry(diagnostics.NowMs, DiagnosticKinds.Warning,
                    $"Some rows came from another workspace than {name}: Defender may have answered from your primary workspace.",
                    null, null, null));
            }

            return End(answer.Outcome, answer.Message, answer: answer.Outcome == RunOutcome.Ok ? answer : null);
        }
        catch (Exception ex) when (SourceFailure.Handles(ex, ct))
        {
            var (outcome, message, cause) = SourceFailure.Of(ex, _log, "hunting");
            return End(outcome, message) with { Cause = cause };
        }
    }

    /// <summary>Whether the answer has a string <c>TenantId</c> column with a non-empty value other than
    /// <paramref name="customerId"/> (a workspace's customer id is a GUID: compared ignoring case).</summary>
    private static bool ForeignTenantId(HuntingAnswer answer, string customerId)
    {
        var index = answer.Columns.ToList().FindIndex(c => c.Name == "TenantId");
        return index >= 0 && answer.Rows.Any(r => r[index] is { ValueKind: JsonValueKind.String } v
            && v.GetString() is { Length: > 0 } id && !string.Equals(id, customerId, StringComparison.OrdinalIgnoreCase));
    }
}
