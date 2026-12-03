import type { Transport } from './bridge';
import type {
  HighlightRule,
  HistoryChanges,
  HistoryRecordParams,
  HistorySeries,
  HistorySnapshot,
  Pins,
  QueryOptions,
  TrackedRow,
} from './wire';
import schema from './fixtures/graph-schema.json';
import { columnName } from './results/smart-filter';
import { IN_QUERY } from './toolbar/timespan';

/**
 * A stand-in host for `vite dev` and tests: it answers the bridge's methods from fixtures, in the shapes the real host
 * sends (camelCase, `durationMs` a number, `outcome` a camelCase string).
 */

const account = {
  key: 'mock-account',
  username: 'analyst@contoso.example',
  tenantName: 'Contoso',
  tenantId: '00000000-0000-0000-0000-000000000001',
  clientId: '04b07795-8ddb-461a-bbee-02f9e1bf7b46',
  clientKind: 'azureCli',
  active: true,
  expired: false,
  scopes: ['Application.Read.All', 'User.Read.All'],
};

const runResult = {
  outcome: 'ok',
  message: null,
  error: null,
  columns: [
    { name: 'displayName', type: 'string' },
    { name: 'appId', type: 'string' },
    { name: 'createdDateTime', type: 'datetime' },
    { name: 'appRoles', type: 'dynamic' },
  ],
  rows: [
    ['Contoso Portal', '11111111-1111-1111-1111-111111111111', '2025-03-04T10:15:00Z', []],
    [
      'Payroll Connector',
      '22222222-2222-2222-2222-222222222222',
      '2025-06-19T08:02:41Z',
      [
        {
          allowedMemberTypes: ['Application'],
          displayName: 'Read employee records',
          id: '4c3a6e1f-2b8d-4e5a-9c71-0d2f6b8e3a14',
          isEnabled: true,
          value: 'Employees.Read.All',
        },
        {
          allowedMemberTypes: ['User', 'Application'],
          displayName: 'Run payroll',
          id: '9e1b7d2c-5f4a-4b3e-8d60-1a7c3e9f2b05',
          isEnabled: false,
          value: 'Payroll.Run',
        },
      ],
    ],
    ['Legacy Intranet', '33333333-3333-3333-3333-333333333333', '2024-11-27T14:30:12Z', null],
  ],
  total: 3,
  tables: [
    {
      table: 'applications',
      requests: ['applications?$select=displayName,appId,createdDateTime,appRoles&$top=999'],
      unfiltered: false,
      unreadable: [],
      denied: [],
      perObject: [],
      perObjectFailed: 0,
      perObjectCapped: false,
      perObjectCached: 0,
      relationships: [],
      unlicensed: [],
      unlicensedReason: null,
      licenseLeftOut: [],
    },
  ],
  durationMs: 420,
  droppedValues: 0,
  runId: 'mock-run',
  diagnostics: [
    {
      atMs: 10,
      kind: 'request',
      detail: 'GET applications?$select=displayName,appId,createdDateTime,appRoles&$top=999',
      status: 200,
      durationMs: 300,
      bytes: 2048,
    },
  ],
};

const explainView = {
  error: null,
  refusal: null,
  tables: [
    {
      table: 'applications',
      url: "applications?$select=displayName%2CappId%2CcreatedDateTime%2Cid&$filter=displayName%20eq%20'Payroll'&$top=999",
      select: ['displayName', 'appId', 'createdDateTime', 'id'],
      filter: "displayName eq 'Payroll'",
      top: null,
      pushed: ["displayName == 'Payroll'"],
      local: [{ condition: "appId has 'abc'", reason: "Graph doesn't allow this operator on appId" }],
      perObject: [],
      permissions: ['Application.Read.All'],
      docsUrl: 'https://learn.microsoft.com/graph/api/resources/application?view=graph-rest-beta',
      orderBy: null,
      count: false,
      headers: [],
      licenseLeftOut: [],
      missingLicense: null,
      missingLicenseSource: null,
      relationships: [],
      filteredLocally: false,
    },
  ],
  limits: {
    objectsPerTable: 50000,
    fetchBudgetMb: 512,
    perObjectReadsPerTable: 2000,
    relationshipObjectsPerTable: 100,
    relationshipEntriesPerObject: 1000,
  },
};

const defaultSettings = {
  version: 1,
  theme: 'dark',
  rawDefaultVersion: 'beta',
  signIn: { clientId: null, tenant: null },
  limits: {
    graphObjectsPerTable: 50000,
    fetchBudgetMb: 512,
    engineTimeoutSeconds: 120,
    engineHeapMb: 1024,
    engineWorkers: 2,
    perObjectReadsPerTable: 2000,
    perObjectCacheMinutes: 30,
    graphRowsPerRun: 50000,
    argRowsPerRun: 50000,
  },
  telemetry: null,
  errorReports: null,
};

/** `arm.subscriptions`', `arm.managementGroups`' and `arm.resourceTypes`' answers, as `ArmHandler` writes them. */
const armSubscriptions = {
  subscriptions: [
    { id: '00000000-0000-0000-0000-000000000011', name: 'Production', tenantId: account.tenantId, state: 'Enabled' },
    { id: '00000000-0000-0000-0000-000000000012', name: 'Development', tenantId: account.tenantId, state: 'Enabled' },
  ],
};
const armManagementGroups = { groups: [{ name: 'contoso-platform', displayName: 'Platform' }] };
const armResourceTypes = {
  types: ['microsoft.compute/virtualmachines', 'microsoft.keyvault/vaults', 'microsoft.storage/storageaccounts'],
};
/** `schema.licenses` as for a tenant with Microsoft Entra ID P1 and no Intune: sign-in logs and sign-in activity are licensed,
 * managed devices aren't. */
const entraP1OrP2 = {
  license: 'Microsoft Entra ID P1 or P2',
  plans: ['AAD_PREMIUM', 'AAD_PREMIUM_P2'],
  source: 'https://learn.microsoft.com/graph/api/resources/signin?view=graph-rest-1.0',
  state: 'available',
};
const schemaLicenses = {
  known: true,
  reason: null,
  tables: {
    auditLogs_signIns: entraP1OrP2,
    deviceManagement_managedDevices: {
      license: 'Microsoft Intune',
      plans: ['INTUNE_A', 'INTUNE_EDU', 'INTUNE_SMBIZ', 'INTUNE_A_GOV', 'INTUNE_A_VL'],
      source: 'https://learn.microsoft.com/graph/api/resources/intune-shared-manageddevice?view=graph-rest-beta',
      state: 'missing',
    },
  },
  columns: {
    users: {
      signInActivity: { ...entraP1OrP2, source: 'https://learn.microsoft.com/graph/api/resources/user?view=graph-rest-1.0#properties' },
    },
  },
};

const workspace = (name: string, resourceGroup: string, subscriptionId: string, location: string, customerId: string) => ({
  customerId,
  name,
  resourceId: `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroup}/providers/microsoft.operationalinsights/workspaces/${name}`,
  resourceGroup,
  subscriptionId,
  location,
});
const armWorkspaces = {
  workspaces: [
    workspace(
      'appi-web-prod-ws',
      'rg-web-prod',
      '00000000-0000-0000-0000-000000000011',
      'westeurope',
      '5b0e2c1a-3f4d-4e6a-9c1b-7a8d2e4f6a10',
    ),
    workspace('contoso-dev-logs', 'rg-dev', '00000000-0000-0000-0000-000000000012', 'westeurope', '8d3f9a52-1c7e-4b08-a6d4-2e9b5c7f1a33'),
    workspace('contoso-logs', 'rg-logging', '00000000-0000-0000-0000-000000000011', 'westeurope', 'c41a7e90-6b2d-4f35-8e17-d09a3b6c5e22'),
    workspace(
      'contoso-sentinel',
      'rg-security',
      '00000000-0000-0000-0000-000000000011',
      'westeurope',
      'e7a9b3d4-52c1-4a68-b0f3-91d6c8e2a477',
    ),
    workspace(
      'contoso-sentinel-dr',
      'rg-security',
      '00000000-0000-0000-0000-000000000011',
      'northeurope',
      '2f6c8d10-9a4b-47e3-85d2-b3e1f7a09c55',
    ),
  ],
};

/** The columns Graph lists for a user without `$select`. */
const listedUserColumns = [
  'businessPhones',
  'displayName',
  'givenName',
  'id',
  'jobTitle',
  'mail',
  'mobilePhone',
  'officeLocation',
  'preferredLanguage',
  'surname',
  'userPrincipalName',
];

/** A column as `SchemaHandler` writes it for advanced hunting and Resource Graph: Graph's own fields are null. */
const column = (name: string, type: string) => ({
  name,
  type,
  description: '',
  filterable: null,
  listable: null,
  complexType: null,
  collection: false,
});
const table = (name: string, description: string, columns: [string, string][]) => ({
  name,
  path: null,
  area: null,
  description,
  docsUrl: null,
  permissions: null,
  columns: columns.map(([n, t]) => column(n, t)),
});

/** `schema.get {source: "hunting"}`: a few of the tenant's tables and the four built-in functions, as `SchemaView.From` writes
 * a tenant's schema (`origin: tenant`). */
const huntingSchema = {
  source: 'hunting',
  origin: 'tenant',
  fallbackReason: null,
  generatedAt: '2026-10-21T06:12:00Z',
  tables: [
    table('AADSignInEventsBeta', 'Microsoft Entra sign-ins.', [
      ['Timestamp', 'datetime'],
      ['AccountUpn', 'string'],
      ['IPAddress', 'string'],
      ['Application', 'string'],
      ['ErrorCode', 'int'],
      ['Country', 'string'],
    ]),
    table('DeviceInfo', 'Machine information, including OS information.', [
      ['Timestamp', 'datetime'],
      ['DeviceId', 'string'],
      ['DeviceName', 'string'],
      ['OSPlatform', 'string'],
    ]),
    table('DeviceProcessEvents', 'Process creation and related events.', [
      ['Timestamp', 'datetime'],
      ['DeviceId', 'string'],
      ['DeviceName', 'string'],
      ['FileName', 'string'],
      ['ProcessCommandLine', 'string'],
      ['SHA1', 'string'],
    ]),
    table('IdentityLogonEvents', 'Authentication events on Active Directory and Microsoft online services.', [
      ['Timestamp', 'datetime'],
      ['AccountUpn', 'string'],
      ['ActionType', 'string'],
      ['LogonType', 'string'],
      ['IPAddress', 'string'],
    ]),
  ],
  functions: [
    {
      name: 'AssignedIPAddresses',
      description: 'The latest IP addresses assigned to a device, or those it had at a point in time.',
      parameters: [
        { name: 'DeviceId', type: 'string' },
        { name: 'Timestamp', type: 'datetime' },
      ],
    },
    {
      name: 'DeviceFromIP',
      description: 'The devices that were assigned an IP address at a point in time.',
      parameters: [
        { name: 'IP', type: 'string' },
        { name: 'Timestamp', type: 'datetime' },
      ],
    },
    {
      name: 'FileProfile',
      description: 'Adds what Microsoft knows about each file to the rows, such as prevalence and signer.',
      parameters: [
        { name: 'SHA1', type: 'string' },
        { name: 'limit', type: 'long' },
      ],
    },
    {
      name: 'SeenBy',
      description: 'The onboarded devices that have seen a device through device discovery.',
      parameters: [{ name: 'DeviceId', type: 'string' }],
    },
  ],
  complexTypes: {},
};

const ARG_COLUMNS: [string, string][] = [
  ['id', 'string'],
  ['name', 'string'],
  ['type', 'string'],
  ['tenantId', 'string'],
  ['location', 'string'],
  ['resourceGroup', 'string'],
  ['subscriptionId', 'string'],
  ['properties', 'dynamic'],
  ['tags', 'dynamic'],
];

/** `schema.get {source: "arg"}`: some of the bundled Resource Graph tables (`SchemaView.FromArg`). */
const argSchema = {
  source: 'arg',
  origin: 'builtIn',
  fallbackReason: null,
  generatedAt: '2026-10-21T00:00:00Z',
  tables: [
    table('Resources', 'Resources in the subscriptions the account can read.', ARG_COLUMNS),
    table('ResourceContainers', 'Subscriptions, resource groups and management groups.', ARG_COLUMNS),
    table('AuthorizationResources', 'Role assignments and role definitions.', ARG_COLUMNS),
    table('SecurityResources', 'Microsoft Defender for Cloud assessments and alerts.', ARG_COLUMNS),
  ],
  functions: [],
  complexTypes: {},
};

const LOGS_COLUMNS: [string, string][] = [
  ['TimeGenerated', 'datetime'],
  ['Computer', 'string'],
  ['Message', 'string'],
];
/** `schema.get {source: "logs", workspace}`: a small canned schema for each mock workspace, as `SchemaView.FromLogs` writes it. */
const logsSchema = (names: string[]) => ({
  source: 'logs',
  origin: 'tenant',
  fallbackReason: null,
  generatedAt: '2026-10-21T06:12:00Z',
  tables: names.map((name) => table(name, '', LOGS_COLUMNS)),
  functions: [],
  complexTypes: {},
});

/** `query.run`'s answer for advanced hunting and Resource Graph: no Graph tables, one request in the log (per page). */
function serverRunResult(source: 'hunting' | 'arg' | 'logs') {
  const detail =
    source === 'hunting'
      ? 'POST security/runHuntingQuery'
      : source === 'logs'
        ? 'POST v1/workspaces/{customerId}/query'
        : 'POST providers/Microsoft.ResourceGraph/resources';
  return {
    ...runResult,
    columns: [
      { name: 'Timestamp', type: 'datetime' },
      { name: 'Name', type: 'string' },
    ],
    rows: [
      ['2026-10-21T09:38:12Z', source === 'hunting' ? 't.dahl@contoso.example' : source === 'logs' ? 'GET /api/orders' : 'stcontosoweb01'],
      [
        '2026-10-21T08:57:31Z',
        source === 'hunting' ? 'svc-backup@contoso.example' : source === 'logs' ? 'POST /api/checkout' : 'stsharedlogs',
      ],
    ],
    total: 2,
    tables: [],
    diagnostics: [{ atMs: 5, kind: 'request', detail, status: 200, durationMs: 380, bytes: 1024 }],
  };
}

/** A `count()` query's answer: a text and a number column, so Chart and Stat widgets have something to show. */
let countedRuns = 0;
function countedResult<T extends typeof runResult>(base: T): T {
  return {
    ...base,
    columns: [
      { name: 'Name', type: 'string' },
      { name: 'Count', type: 'long' },
    ],
    rows: [
      ['Finance', 42 + countedRuns++], // rises each run, so a Stat on an every-run Values history shows a change
      ['Engineering', 128],
      ['Sales', 67],
    ],
    total: 3,
  };
}

/** A `hourofday` query's answer: sign-ins by Day (timespan, `dayofweek`) and Hour (int), busy on weekday office hours, for the Heatmap. */
function dayHourResult<T extends typeof runResult>(base: T): T {
  const rows = [0, 1, 2, 3, 4, 5, 6].flatMap((d) =>
    Array.from({ length: 24 }, (_, h) => [
      d === 0 ? '00:00:00' : `${d}.00:00:00`,
      h,
      (d % 6 && h >= 8 && h < 17 ? 90 : 6) + ((d * 7 + h * 13) % 11),
    ]),
  );
  const columns = [
    { name: 'Day', type: 'timespan' },
    { name: 'Hour', type: 'int' },
    { name: 'count_', type: 'long' },
  ];
  return { ...base, columns, rows, total: rows.length };
}

/** A `secureScores` query's answer: four tenants with `by tenant`, else 90 daily Contoso rows, for the Gauge and its 24-row cap. */
function secureScoreResult<T extends typeof runResult>(base: T, byTenant: boolean): T {
  const columns = [
    { name: 'tenant', type: 'string' },
    { name: 'createdDateTime', type: 'datetime' },
    { name: 'currentScore', type: 'real' },
    { name: 'maxScore', type: 'real' },
    { name: 'Score', type: 'real' },
  ];
  const start = Date.parse('2026-08-14T00:00:00Z');
  const rows = byTenant
    ? [
        ['Contoso', 72],
        ['Fabrikam', 85],
        ['Woodgrove', 80],
        ['Tailspin', 41],
      ].map(([t, v]) => [t, new Date(start + 89 * 86400000).toISOString(), v, 100, v])
    : Array.from({ length: 90 }, (_, d) => ['Contoso', new Date(start + d * 86400000).toISOString(), 50 + (d % 40), 100, 50 + (d % 40)]);
  return { ...base, columns, rows, total: rows.length };
}

/** An `ExposureScore` query's answer: four tenants on a long column, for a Gauge with a lower-is-better target. */
function exposureScoreResult<T extends typeof runResult>(base: T): T {
  const rows = [
    ['Contoso', 38],
    ['Fabrikam', 22],
    ['Woodgrove', 30],
    ['Tailspin', 61],
  ];
  const columns = [
    { name: 'tenant', type: 'string' },
    { name: 'ExposureScore', type: 'long' },
  ];
  return { ...base, columns, rows, total: rows.length };
}

/** A `by Computer` query's answer: 60 computers by hour over a week, so the Heatmap has an `Other` row and scrolls sideways. */
function computerHourResult<T extends typeof runResult>(base: T): T {
  const start = Date.parse('2026-11-03T00:00:00Z');
  const rows = Array.from({ length: 60 }, (_, c) =>
    Array.from({ length: 168 }, (_, h) => [
      `PC-${String(c + 1).padStart(3, '0')}`,
      new Date(start + h * 3600000).toISOString(),
      ((c * 31 + h * 17) % 23) + (60 - c),
    ]),
  ).flat();
  const columns = [
    { name: 'Computer', type: 'string' },
    { name: 'TimeGenerated', type: 'datetime' },
    { name: 'count_', type: 'long' },
  ];
  return { ...base, columns, rows, total: rows.length };
}

let vulnRuns = 0;
/** A `DeviceTvmSoftwareVulnerabilities` query's answer: 4 rows that rotate each run (one key leaves, one arrives), for Row tracking. */
function vulnerabilityResult<T extends typeof runResult>(base: T): T {
  const n = vulnRuns++;
  const rows = [0, 1, 2, 3].map((i) => {
    const k = n + i;
    return [`dev-${k}`, `PC-${k}`, `CVE-2026-${1000 + k}`, k % 2 ? 'High' : 'Critical'];
  });
  const text = { type: 'string' };
  return { ...base, columns: ['DeviceId', 'DeviceName', 'CveId', 'Severity'].map((name) => ({ name, ...text })), rows, total: rows.length };
}

/** Built-in hunting and Resource Graph snippets, so the Snippets panel has some for each source. */
const builtInHuntingSnippet = {
  id: '5f0e6a6e-6d0a-4a55-9a53-0b7e3a1c0101',
  source: 'hunting',
  name: 'Sign-ins from TOR exits',
  description: 'Successful sign-ins from addresses in the list.',
  text: 'AADSignInEventsBeta\n| where Timestamp > ago({lookback}) and ErrorCode == 0\n| project Timestamp, AccountUpn, Application, IPAddress, Country',
  builtIn: true,
  group: 'Threat hunting',
  parameters: [{ name: 'lookback', type: 'timespan', value: '7d', required: false, choices: ['1d', '7d', '30d'] }],
};
const builtInArgSnippet = {
  id: '5f0e6a6e-6d0a-4a55-9a53-0b7e3a1c0201',
  source: 'arg',
  name: 'Public storage accounts',
  description: 'Storage accounts that allow public blob access.',
  text: 'Resources\n| where type =~ "microsoft.storage/storageaccounts"\n| where properties.allowBlobPublicAccess == true\n| project name, resourceGroup, subscriptionId, location',
  builtIn: true,
  group: 'Azure posture',
  parameters: [],
};

/** `raw.send`'s and `raw.next`'s answer, as the host builds it: never a `Set-Cookie` or `Authorization` header. */
function rawResponse(url: string, accountKey: string) {
  const body = JSON.stringify({
    '@odata.context': url,
    value: [{ id: '11111111-1111-1111-1111-111111111111', displayName: 'Contoso Portal' }],
  });
  return {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'request-id': 'mock-request' },
    body,
    durationMs: 120,
    nextLink: null,
    truncated: false,
    accountKey,
  };
}

/** One of the host's built-in snippets (`Snippets/builtin-snippets.json`); `snippets.list` answers the built-in ones first. */
const builtInSnippet = {
  id: '5f0e6a6e-6d0a-4a55-9a53-0b7e3a1c0001',
  source: 'graph',
  name: 'Expired app credentials',
  description: 'Application secrets and certificates that ended more than the grace period ago, one row per app.',
  text:
    'union\n    (applications | mv-expand cred = passwordCredentials | extend credKind = "secret"),\n' +
    '    (applications | mv-expand cred = keyCredentials | extend credKind = "certificate")\n' +
    '| where todatetime(cred.endDateTime) < now() - {graceDays}\n' +
    '| summarize expired = count(), kinds = make_set(credKind) by displayName, appId\n| order by expired desc',
  builtIn: true,
  group: 'Identity checks',
  parameters: [{ name: 'graceDays', type: 'timespan', value: '0d', required: false, choices: ['0d', '7d', '30d'] }],
};

const RUN_DELAY_MS = 400;

interface MockWorkbook {
  kind?: string;
  version?: number;
  id: string;
  name: string;
  folder?: string | null;
  widgets: unknown[];
  modifiedAt?: string;
}

interface MockRequest {
  id?: string;
  method?: string;
  params?: {
    tabId?: string;
    workspace?: string;
    runId?: string;
    reportId?: string;
    adminScopes?: string[];
    settings?: typeof defaultSettings;
    query?: SavedQueryInput;
    id?: string;
    session?: Record<string, unknown>;
    snippet?: { id?: string | null } & Record<string, unknown>;
    version?: string;
    path?: string;
    nextLink?: string;
    accountKey?: string;
    options?: QueryOptions | null;
    source?: string;
    kql?: string;
    column?: string;
    parameters?: unknown[];
    name?: string;
    columns?: string[];
    rows?: unknown[][];
    mapping?: Record<string, string>;
    tools?: (typeof mockTool)[];
    workbook?: MockWorkbook;
    values?: Record<string, string>;
    pins?: Pins;
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** How long a timespan is in milliseconds (a duration in days, weeks or hours, or an interval `start/end`), or null when the
 * mock can't read it. */
function timespanMs(timespan: string): number | null {
  const [start, end, ...rest] = timespan.split('/');
  if (end !== undefined && rest.length === 0) {
    const ms = Date.parse(end) - Date.parse(start ?? '');
    return Number.isNaN(ms) ? null : ms;
  }
  const match = /^P(?:(\d+)W|(\d+)D)?(?:T(\d+)H)?$/.exec(timespan);
  if (!match || timespan === 'P') {
    return null;
  }
  return (Number(match[1] ?? 0) * 7 + Number(match[2] ?? 0)) * DAY_MS + Number(match[3] ?? 0) * 3600000;
}

/** What the host would refuse in a run's options (`QueryOptions.Problem`, in its words), or null. */
function optionsProblem(options: QueryOptions | null | undefined): string | null {
  if (options?.timespan && options.timespan !== IN_QUERY) {
    const ms = timespanMs(options.timespan);
    if (ms === null || ms <= 0) {
      return 'The timespan must be an ISO 8601 duration such as P7D, or an interval start/end.';
    }
    if (ms > 30 * DAY_MS) {
      return 'The timespan can cover at most 30 days.';
    }
  }
  const scope = options?.scope;
  if (scope?.kind === 'subscriptions' && (scope.ids.length === 0 || scope.ids.length > 100)) {
    return 'Pick 1 to 100 subscriptions.';
  }
  if (scope?.kind === 'managementGroup' && scope.ids.length !== 1) {
    return 'Pick one management group.';
  }
  return null;
}

interface SavedQueryInput {
  id?: string | null;
  name: string;
  folder?: string | null;
  source?: string;
  text?: string;
  parameters?: unknown[];
  options?: QueryOptions | null;
  highlights?: HighlightRule[] | null;
}

interface SavedQuery extends SavedQueryInput {
  version: number;
  id: string;
  source: string;
  text: string;
  parameters: unknown[];
  createdAt: string;
  modifiedAt: string;
}

const graphId = '00000003-0000-0000-c000-000000000000';
const armId = '797f4846-ba00-4fd7-ba43-dac1f8f63013';
function plannedPermission(
  name: string,
  tables: string[],
  ticked: boolean,
  adminConsent = true,
  description = '',
  unlocks: string | null = null,
) {
  return { resource: 'Microsoft Graph', resourceAppId: graphId, name, adminConsent, description, tables, unlocks, ticked };
}

/** `entraApp.plan`'s answer: a small plan with the three groups, Mail unticked, and tables that overlap between permissions. */
const entraAppPlan = {
  canCreate: true,
  defaultName: 'Kustodian (kari@contoso.com)',
  tenantId: '9a1c0000-0000-0000-0000-00000000d03e',
  tenantName: 'Contoso Ltd',
  tablesWithData: 12,
  tablesWithoutData: 4,
  writeOnlyTables: 1,
  groups: [
    {
      id: 'graph',
      title: 'Graph',
      subgroups: [
        {
          title: 'Users, groups and directory',
          permissions: [
            plannedPermission('Directory.Read.All', ['users', 'groups', 'devices'], true, true, 'Read directory data'),
            plannedPermission('User.Read.All', ['users'], true, true, 'Read all users'),
            plannedPermission('Group.Read.All', ['groups'], true, true, ''),
          ],
        },
        {
          title: 'Mail, Teams and files',
          permissions: [plannedPermission('Mail.Read', ['messages', 'attachments'], false, false, 'Read your mail')],
        },
      ],
    },
    {
      id: 'security',
      title: 'Security',
      subgroups: [
        {
          title: 'Advanced hunting',
          permissions: [
            plannedPermission('ThreatHunting.Read.All', [], true, true, 'Run advanced hunting queries', 'Defender advanced hunting tabs'),
          ],
        },
      ],
    },
    {
      id: 'azure',
      title: 'Azure Resources',
      subgroups: [
        {
          title: 'Resource Graph',
          permissions: [
            {
              resource: 'Azure Service Management',
              resourceAppId: armId,
              name: 'user_impersonation',
              adminConsent: false,
              description: 'Access Azure Service Management as you',
              tables: [],
              unlocks: 'Resource Graph',
              ticked: true,
            },
          ],
        },
      ],
    },
  ],
};

const entraAppCreated = {
  appId: '11111111-2222-3333-4444-555555555555',
  objectId: '66666666-7777-8888-9999-000000000000',
  servicePrincipalId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
  tenantId: entraAppPlan.tenantId,
  ownerAdded: true,
  ownerMessage: null,
  dropped: [],
  servicePrincipalMessage: null,
  adminScopes: ['Directory.Read.All', 'User.Read.All', 'Group.Read.All', 'ThreatHunting.Read.All'],
};

/** The mock's one external tool. */
const mockSolution = {
  version: 1,
  id: 'entra-risky-users',
  name: 'Entra risky users',
  solutionVersion: '1.2.0',
  description: 'Weekly review of risky users and their sign-ins.',
  author: 'frodehus',
  support: 'kustodian',
  categories: ['Identity'],
  sources: ['graph', 'hunting'],
  minAppVersion: '0.0.0',
  requires: null,
  content: { queries: ['risky-users', 'risky-sign-ins'], workbooks: ['weekly-review'], tools: [] },
};
const mockCommunitySolution = {
  ...mockSolution,
  id: 'vm-power-hygiene',
  name: 'VM power hygiene',
  description: 'VMs left running out of hours.',
  author: 'someone',
  support: 'community',
  categories: ['Azure'],
  sources: ['arg'],
  minAppVersion: '9.0.0',
  content: { queries: ['running-vms', 'idle-vms', 'vm-costs'], workbooks: ['vm-power'], tools: [] },
};
const mockSolutions = [mockSolution, mockCommunitySolution];

const mockTool = { name: 'Echo the name', command: '/bin/echo', args: ['name={displayName}'], mode: 'each' };

export function createMockTransport(): Transport {
  let receive: (message: string) => void = () => undefined;
  const runs = new Map<string, { id: string; timer: ReturnType<typeof setTimeout> }>();
  let settings = defaultSettings;
  let tools = [mockTool];
  const toolList = () => ({ tools, problem: null, path: '/mock/tools.json', missing: [] });
  const settingsAnswer = () => ({
    settings,
    limitsAppliedAt: 'startup',
    restartNeeded: JSON.stringify(settings.limits) !== JSON.stringify(defaultSettings.limits),
    corrupt: false,
    unreadable: false,
  });

  const saved = new Map<string, SavedQuery>();
  const workbooks = new Map<string, MockWorkbook>();
  const workbookValues = new Map<string, Record<string, string>>();
  let pins: Pins = { queries: [], workbooks: [] };
  let savedCounter = 0;
  // History, in memory: one series per workbook, widget and call (query text and parameters), as the host keeps it.
  interface MockHistory {
    label: string;
    since: string;
    columns: { name: string; type: string }[];
    snapshots: HistorySnapshot[];
    tracked: TrackedRow[];
    keys: Set<string>;
  }
  const histories = new Map<string, Map<string, MockHistory>>();
  const historyKey = (p: HistoryRecordParams) => JSON.stringify([p.query.text, p.query.parameters, p.setting.mode, p.setting.keys]);
  const widgetHistory = (p: HistoryRecordParams) => {
    const widget = `${p.workbookId}/${p.widgetId}`;
    if (!histories.has(widget)) {
      histories.set(widget, new Map());
    }
    return histories.get(widget)!;
  };
  let session: Record<string, unknown> = { version: 1, activeId: null, tabs: [] };
  const recent: Record<string, unknown>[] = [];
  const userSnippets = new Map<string, Record<string, unknown>>();

  const reply = (id: string, result: unknown) => receive(JSON.stringify({ id, result: result ?? null }));
  const fail = (id: string, code: string, message: string) => receive(JSON.stringify({ id, error: { code, message } }));

  function cancelRun(tabId: string) {
    const run = runs.get(tabId);
    if (run) {
      clearTimeout(run.timer);
      runs.delete(tabId);
      fail(run.id, 'cancelled', 'The run was cancelled.');
    }
  }

  function handle(request: MockRequest) {
    const { id, method, params } = request;
    if (!id) {
      return;
    }
    switch (method) {
      case 'app.info':
        reply(id, { version: '0.0.0-mock', platform: 'macos' });
        break;
      case 'app.checkUpdate':
        reply(id, { current: '0.0.0-mock', latest: '0.0.0', available: false });
        break;
      // Nothing newer until Settings asks again, so the restart notice can be seen in the mock.
      case 'schema.graphStatus':
      case 'schema.checkGraph':
        reply(id, {
          generatedAt: '2026-11-08T09:14:21Z',
          source: 'msgraph-metadata@mock',
          downloaded: false,
          pending: method === 'schema.checkGraph' && (params as { force?: boolean } | undefined)?.force ? '2026-11-09T05:17:00Z' : null,
          checkedAt: method === 'schema.checkGraph' ? new Date().toISOString() : null,
        });
        break;
      case 'app.print':
        reply(id, false);
        break;
      case 'window.titleBar':
      case 'window.drag':
      case 'window.zoom':
        reply(id, null);
        break;
      case 'app.openRelease':
      case 'app.openLink':
        reply(id, null);
        break;
      case 'settings.get':
        reply(id, settingsAnswer());
        break;
      case 'app.openTelemetryDocs':
        reply(id, null);
        break;
      case 'settings.set':
        settings = { ...(params?.settings ?? settings), version: 1 };
        reply(id, settingsAnswer());
        break;
      case 'library.list': {
        const queries = [...saved.values()].sort((a, b) => a.name.localeCompare(b.name));
        const folders = [...new Set(queries.map((q) => q.folder).filter((f): f is string => !!f))].sort();
        reply(id, { queries, folders, skipped: 0 });
        break;
      }
      case 'library.save': {
        const input = params?.query;
        if (!input) {
          fail(id, 'bad_request', 'The request has no query.');
          break;
        }
        const now = new Date().toISOString();
        const key = input.id ?? `00000000-0000-0000-0000-${String(++savedCounter).padStart(12, '0')}`;
        const query: SavedQuery = {
          version: 1,
          id: key,
          name: input.name,
          folder: input.folder ?? null,
          source: input.source ?? 'graph',
          text: input.text ?? '',
          parameters: input.parameters ?? [],
          createdAt: saved.get(key)?.createdAt ?? now,
          modifiedAt: now,
          options: input.options ?? null,
          highlights: input.highlights?.length ? input.highlights : null,
        };
        saved.set(key, query);
        reply(id, query);
        break;
      }
      case 'library.delete':
        saved.delete(params?.id ?? '');
        reply(id, null);
        break;
      case 'workbook.list': {
        const all = [...workbooks.values()].sort((a, b) => a.name.localeCompare(b.name));
        const folders = [...new Set(all.map((w) => w.folder).filter((f): f is string => !!f))].sort();
        const summaries = all.map((w) => ({
          id: w.id,
          name: w.name,
          folder: w.folder ?? null,
          modifiedAt: w.modifiedAt,
          widgets: w.widgets.length,
        }));
        reply(id, { workbooks: summaries, folders, skipped: 0 });
        break;
      }
      case 'workbook.get':
        reply(id, { workbook: workbooks.get(params?.id ?? '') ?? null });
        break;
      case 'workbook.save': {
        const input = params?.workbook;
        if (!input) {
          fail(id, 'bad_request', 'The request has no workbook.');
          break;
        }
        const workbook = { ...input, modifiedAt: new Date().toISOString() };
        workbooks.set(workbook.id, workbook);
        reply(id, { workbook });
        break;
      }
      case 'workbook.check':
        if (!params?.workbook) {
          fail(id, 'bad_request', 'The request has no workbook.');
        } else if (params.workbook.kind !== 'kustodian.workbook') {
          fail(id, 'bad_request', "This isn't a Kustodian workbook.");
        } else if (params.workbook.version !== 1 && params.workbook.version !== 2) {
          fail(id, 'bad_request', 'This workbook needs a newer Kustodian.');
        } else {
          reply(id, null);
        }
        break;
      case 'history.record': {
        const hp = params as unknown as HistoryRecordParams;
        const series = widgetHistory(hp);
        const key = historyKey(hp);
        const now = new Date().toISOString();
        const rows: unknown[][] = hp.rows ?? [];
        const h = series.get(key) ?? { label: hp.label, since: now, columns: hp.columns, snapshots: [], tracked: [], keys: new Set() };
        if (hp.setting.mode === 'values') {
          if (rows.length > 500) {
            reply(id, { recorded: false, skipped: 'tooManyRows', reset: false });
            break;
          }
          // As the host: `run` appends; a day or week replaces the last snapshot when it is in the same local day or Monday-start week.
          const period = (iso: string) => {
            const d = new Date(iso);
            d.setHours(0, 0, 0, 0);
            if (hp.setting.interval === 'week') {
              d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
            }
            return d.getTime();
          };
          const last = h.snapshots.at(-1);
          const replace = hp.setting.interval !== 'run' && last && period(last.takenAt) === period(now);
          h.snapshots = [...(replace ? h.snapshots.slice(0, -1) : h.snapshots), { takenAt: now, columns: hp.columns, rows }];
        } else {
          const n = hp.setting.keys.length;
          const keyOf = (row: unknown[]) => JSON.stringify(row.slice(0, n));
          const current = new Map(rows.map((row) => [keyOf(row), row] as const));
          if (current.size < rows.length) {
            reply(id, { recorded: false, skipped: 'keysNotUnique', reset: false });
            break;
          }
          for (const row of h.tracked) {
            if (!row.gone && !current.has(keyOf(row.values))) {
              row.gone = now;
            }
          }
          for (const [k, row] of current) {
            if (!h.keys.has(k)) {
              h.tracked.push({ values: row, firstSeen: now, gone: null });
            }
          }
          h.keys = new Set(current.keys());
          h.snapshots.push({ takenAt: now, columns: hp.columns, rows: [] });
        }
        series.set(key, h);
        reply(id, { recorded: true, skipped: null, reset: false });
        break;
      }
      case 'history.values': {
        const hp = params as unknown as HistoryRecordParams;
        reply(id, { snapshots: widgetHistory(hp).get(historyKey(hp))?.snapshots ?? [], reset: false });
        break;
      }
      case 'history.changes': {
        const hp = params as unknown as HistoryRecordParams;
        const h = widgetHistory(hp).get(historyKey(hp));
        const added = h?.tracked.filter((r) => !r.gone && h.keys.size > 0 && r.firstSeen === h.snapshots.at(-1)?.takenAt) ?? [];
        const gone = h?.tracked.filter((r) => r.gone === h.snapshots.at(-1)?.takenAt) ?? [];
        const answer: HistoryChanges = {
          since: h && h.snapshots.length > 1 ? h.snapshots.at(-2)!.takenAt : null,
          columns: h?.columns ?? [],
          new: added,
          newCount: added.length,
          gone,
          goneCount: gone.length,
          open: h?.keys.size ?? 0,
          reset: false,
        };
        reply(id, answer);
        break;
      }
      case 'history.series': {
        const hp = params as unknown as HistoryRecordParams;
        const all: HistorySeries[] = [...(histories.get(`${hp.workbookId}/${hp.widgetId}`)?.values() ?? [])].map((h) => ({
          label: h.label,
          since: h.since,
          snapshots: h.snapshots.length,
          gaps: 0,
          stored: h.tracked.length || h.snapshots.length,
        }));
        reply(id, all);
        break;
      }
      case 'history.clear': {
        const hp = params as unknown as HistoryRecordParams;
        histories.delete(`${hp.workbookId}/${hp.widgetId}`);
        reply(id, null);
        break;
      }
      case 'workbook.delete':
        for (const widget of histories.keys()) {
          if (widget.startsWith(`${params?.id}/`)) {
            histories.delete(widget);
          }
        }
        workbooks.delete(params?.id ?? '');
        workbookValues.delete(params?.id ?? '');
        reply(id, null);
        break;
      case 'workbook.values.get':
        reply(id, { values: workbookValues.get(params?.id ?? '') ?? {} });
        break;
      case 'workbook.values.save':
        workbookValues.set(params?.id ?? '', params?.values ?? {});
        reply(id, null);
        break;
      case 'session.get':
        reply(id, { session, corrupt: false });
        break;
      case 'session.save':
        session = { ...(params?.session ?? session), version: 1 };
        reply(id, { dropped: 0 });
        break;
      case 'pins.get':
        reply(id, pins);
        break;
      case 'pins.set':
        pins = params?.pins ?? { queries: [], workbooks: [] };
        reply(id, pins);
        break;
      case 'snippets.list':
        reply(id, { snippets: [builtInSnippet, builtInHuntingSnippet, builtInArgSnippet, ...userSnippets.values()] });
        break;
      case 'snippets.save': {
        const input = params?.snippet;
        if (!input) {
          fail(id, 'bad_request', 'The request has no snippet.');
          break;
        }
        const key = input.id ?? `10000000-0000-0000-0000-${String(++savedCounter).padStart(12, '0')}`;
        const snippet = { description: '', group: null, parameters: [], ...input, id: key, builtIn: false };
        userSnippets.set(key, snippet);
        reply(id, snippet);
        break;
      }
      case 'snippets.delete':
        userSnippets.delete(params?.id ?? '');
        reply(id, null);
        break;
      case 'solution.list':
        reply(id, {
          solutions: mockSolutions.map((manifest) => ({
            manifest,
            compatible: manifest.minAppVersion === '0.0.0',
            installedVersion: null,
          })),
          fetchedAt: new Date().toISOString(),
          offline: false,
        });
        break;
      case 'solution.get': {
        const manifest = mockSolutions.find((s) => s.id === params?.id);
        if (!manifest) {
          fail(id, 'bad_request', "That solution isn't in the catalog.");
          break;
        }
        reply(id, { manifest, readme: `# ${manifest.name}\n\n${manifest.description}`, installed: null, modified: [] });
        break;
      }
      case 'tools.list':
        reply(id, toolList());
        break;
      case 'tools.save':
        tools = params?.tools ?? [];
        reply(id, toolList());
        break;
      case 'tools.pickCommand':
      case 'tools.edit':
      case 'tools.cancel':
        reply(id, null);
        break;
      case 'tools.run': {
        // As `/bin/echo name={displayName}` would answer, row by row.
        const at = params?.columns?.indexOf(params.mapping?.displayName || 'displayName') ?? -1;
        const outcomes = (params?.rows ?? []).map((row) => {
          const value = params?.values?.displayName ?? row[at];
          const args = [`name=${value === null || value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value)}`];
          return { args, exitCode: 0, output: `${args[0]}\n`, error: '' };
        });
        reply(id, { outcomes });
        break;
      }
      case 'file.open':
      case 'file.saveAs':
        // The mock has no native dialog: it answers as if the user cancelled.
        reply(id, null);
        break;
      case 'recent.list':
        reply(id, { runs: recent.slice(0, 100) });
        break;
      case 'recent.clear':
        recent.length = 0;
        reply(id, null);
        break;
      case 'cache.clear':
        reply(id, {});
        break;
      case 'schema.get':
        // As `SchemaHandler`: Graph's bundled schema, the tenant's hunting schema, the bundled Resource Graph tables.
        switch (params?.source) {
          case 'graph':
            reply(id, schema);
            break;
          case 'hunting':
            reply(id, huntingSchema);
            break;
          case 'arg':
            reply(id, argSchema);
            break;
          case 'logs':
            // As `SchemaHandler`: a workspace is needed, and it must be a GUID.
            if (!params?.workspace) {
              fail(id, 'bad_request', 'Pick a workspace to see its tables.');
            } else {
              reply(id, logsSchema(params.workspace.startsWith('5b0e') ? ['AppRequests', 'AppTraces'] : ['Heartbeat', 'SecurityEvent']));
            }
            break;
          default:
            fail(id, 'bad_request', `Unknown source ${params?.source ?? ''}.`);
        }
        break;
      case 'schema.licenses':
        // As `SchemaHandler`: Graph only.
        if (params?.source === 'graph') {
          reply(id, schemaLicenses);
        } else {
          fail(id, 'bad_request', `Unknown source ${params?.source ?? ''}.`);
        }
        break;
      case 'schema.listedByDefault':
        // As `SchemaHandler`: Graph only; the tables read so far, here users as Graph lists them without $select.
        if (params?.source === 'graph') {
          reply(id, { tables: { users: listedUserColumns } });
        } else {
          fail(id, 'bad_request', `Unknown source ${params?.source ?? ''}.`);
        }
        break;
      case 'account.list':
        reply(id, { accounts: [account], cache: 'persistent' });
        break;
      case 'account.signIn':
        reply(id, account);
        break;
      case 'account.use':
      case 'account.signOut':
        reply(id, null);
        break;
      case 'account.consent':
      case 'account.refresh':
        reply(id, {});
        break;
      case 'entraApp.plan':
        reply(id, entraAppPlan);
        break;
      case 'entraApp.create': {
        const steps = ['lookUp', 'createApp', 'addOwner', 'createServicePrincipal'];
        steps.forEach((step, i) => setTimeout(() => receive(JSON.stringify({ event: 'entraApp.step', data: { step } })), i * 40));
        setTimeout(() => reply(id, entraAppCreated), steps.length * 40);
        break;
      }
      case 'entraApp.retryServicePrincipal':
        reply(id, entraAppCreated);
        break;
      case 'entraApp.consentStatus':
        reply(id, { granted: [], missing: params?.adminScopes ?? [] });
        break;
      case 'entraApp.canGrant':
        reply(id, { canGrant: true });
        break;
      case 'entraApp.openConsent':
      case 'entraApp.openPortal':
        reply(id, {});
        break;
      case 'entraApp.consentLink':
        reply(id, {
          url: `https://login.microsoftonline.com/${entraAppPlan.tenantId}/v2.0/adminconsent?client_id=${entraAppCreated.appId}`,
        });
        break;
      case 'arm.subscriptions':
        reply(id, armSubscriptions);
        break;
      case 'arm.managementGroups':
        reply(id, armManagementGroups);
        break;
      case 'arm.workspaces':
        reply(id, armWorkspaces);
        break;
      case 'arm.resourceTypes':
        reply(id, armResourceTypes);
        break;
      case 'query.cancel':
        cancelRun(params?.tabId ?? '');
        reply(id, null);
        break;
      case 'query.complete':
        if (params?.source !== 'graph') {
          fail(id, 'bad_request', 'Completion comes from the editor for this source.');
          break;
        }
        reply(id, []);
        break;
      case 'query.explain':
        if (params?.source !== 'graph') {
          fail(id, 'bad_request', 'Explain is only available for Microsoft Graph.');
          break;
        }
        reply(id, explainView);
        break;
      case 'query.filterAt':
        // The mock places every filter at the end of the text, and quotes the name as the web's fallback does.
        reply(id, { offset: (params?.kql ?? '').length, name: columnName(params?.column ?? '') });
        break;
      case 'query.run': {
        // As `QueryOptions.Problem`: options that aren't valid are a bad_request, and nothing runs (ruling 1).
        // A Log Analytics timespan reaches back 730 days, so the 30-day cap doesn't apply to it.
        const problem = params?.source === 'logs' ? null : optionsProblem(params?.options);
        if (problem) {
          fail(id, 'bad_request', problem);
          break;
        }
        const tabId = params?.tabId ?? '';
        // As the host does: the UI's run id when it sends one, else one of the mock's own.
        const runId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params?.runId ?? '')
          ? (params?.runId ?? '')
          : runResult.runId;
        cancelRun(tabId);
        const timer = setTimeout(() => {
          runs.delete(tabId);
          const source = params?.source;
          // As the host does: a Log Analytics run on no workspace is a query error, nothing is sent.
          if (source === 'logs' && !params?.options?.workspaces?.length) {
            reply(id, {
              ...runResult,
              outcome: 'queryError',
              message: 'Pick a workspace before running.',
              columns: [],
              rows: [],
              total: 0,
              tables: [],
              runId,
            });
            return;
          }
          const base = source === 'hunting' || source === 'arg' || source === 'logs' ? serverRunResult(source) : runResult;
          const kql = params?.kql ?? '';
          // `cutoff` in the query text: more rows exist than came back, so a history run is skipped as cut off.
          const answer = kql.includes('DeviceTvmSoftwareVulnerabilities')
            ? vulnerabilityResult(base)
            : kql.includes('secureScores')
              ? secureScoreResult(base, kql.includes('by tenant'))
              : kql.includes('ExposureScore')
                ? exposureScoreResult(base)
                : kql.includes('hourofday')
                  ? dayHourResult(base)
                  : /\bby Computer\b/.test(kql)
                    ? computerHourResult(base)
                    : /\bcount\(\)/.test(kql)
                      ? countedResult(base)
                      : base;
          const result = { ...answer, ...(kql.includes('cutoff') ? { total: answer.rows.length + 1000 } : {}), runId };
          // As the host's Recent: newest first, with the run's options, so "open again" brings them back.
          recent.unshift({
            id: runId,
            source: source ?? 'graph',
            text: params?.kql ?? '',
            parameters: params?.parameters ?? [],
            startedAt: new Date().toISOString(),
            durationMs: result.durationMs,
            rows: result.total,
            outcome: result.outcome,
            options: params?.options ?? null,
          });
          reply(id, result);
        }, RUN_DELAY_MS);
        runs.set(tabId, { id, timer });
        receive(JSON.stringify({ event: 'query.progress', data: { tabId, runId, stage: 'fetch', detail: 'applications' } }));
        break;
      }
      case 'raw.send':
        if (!params?.version || !params.path) {
          fail(id, 'bad_request', 'A raw request needs a version and a path.');
          break;
        }
        reply(id, rawResponse(`https://graph.microsoft.com/${params.version}/${params.path}`, account.key));
        break;
      case 'raw.next':
        if (!params?.nextLink || !params.accountKey) {
          fail(id, 'bad_request', 'A next request needs a nextLink and the accountKey of its first page.');
          break;
        }
        reply(id, rawResponse(params.nextLink, params.accountKey));
        break;
      case 'errors.details':
        reply(id, {
          report: {
            reportId: (params?.reportId ?? '').replace('-', ''),
            kind: 'bridge.failed',
            sections: [
              { key: 'message', title: 'Message', text: 'The mock host made this up.', editable: false },
              { key: 'query', title: 'Query', text: 'applications | take 10', editable: true },
            ],
          },
          canSend: true,
        });
        break;
      case 'errors.send':
        reply(id, { sent: true });
        break;
      case 'errors.report':
        reply(id, { reportId: 'K7Q2M9XD' });
        break;
      default:
        fail(id, 'unknown_method', `Unknown method ${method ?? ''}.`);
    }
  }

  return {
    send: (message) => {
      // The real host answers asynchronously; so does the mock.
      queueMicrotask(() => handle(JSON.parse(message) as MockRequest));
    },
    onMessage: (callback) => {
      receive = callback;
    },
  };
}
