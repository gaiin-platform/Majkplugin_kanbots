/**
 * Auto-generated TypeScript types for KanBots Board
 * Generated at: 2026-06-05T20:38:28.850Z
 * Plugin version: 1.0.0
 */


export interface GetStatusInput {  [key: string]: any;}

export interface GetStatusOutput {
  running: boolean;
  url: string;
  source: string;
  mcpBinary: string;
  bridgePort: number;
  bridgeActive: boolean;
  provider: string;
  model: string;
  providerCount: number;}

export interface GetKanbotsUrlInput {  [key: string]: any;}

export interface GetKanbotsUrlOutput {
  url: string;
  running: boolean;}

export interface GetBridgeInfoInput {  [key: string]: any;}

export interface GetBridgeInfoOutput {
  active: boolean;
  port: number;
  token: string;
  configPath: string;
  pid: number;}

export interface UiLogInput {
  level: 'debug' | 'info' | 'warn' | 'error';
  component: string;
  message: string;
  data?: {    [key: string]: any;  };}

export interface UiLogOutput {
  success: boolean;}

export interface SetWorkspaceInput {
  path: string;}

export interface SetWorkspaceOutput {
  ok: boolean;
  dbFound: boolean;
  issueCount: number;}

export interface GetWorktreesInput {
  workspacePath?: string;}

export interface GetWorktreesOutput {
  worktrees: any[];
  error?: string;}

export interface GetActivityInput {
  workspacePath?: string;
  limit?: number;}

export interface GetActivityOutput {
  events: any[];
  error?: string;}

export interface GetWorkspaceInfoInput {
  workspacePath?: string;}

export interface GetWorkspaceInfoOutput {
  workspaceName: string;
  branch: string;
  remote: string;
  repoName: string;
  isGitRepo: boolean;}

export interface CreateIssueInput {
  workspacePath: string;
  title: string;
  body?: string;
  status?: string;
  priority?: string;
  type?: string;
  authorLogin?: string;}

export interface CreateIssueOutput {
  ok: boolean;
  issue?: {    [key: string]: any;  };
  error?: string;}

export interface UpdateIssueInput {
  workspacePath: string;
  number: number;
  title?: string;
  body?: string;
  status?: string;
  priority?: string;
  type?: string;
  state?: string;}

export interface UpdateIssueOutput {
  ok: boolean;
  error?: string;}

export interface DeleteIssueInput {
  workspacePath: string;
  number: number;}

export interface DeleteIssueOutput {
  ok: boolean;
  error?: string;}

export interface GetIssuesInput {
  workspacePath?: string;}

export interface GetIssuesOutput {
  issues: any[];
  workspacePath: string;
  dbFound: boolean;
  error?: string;}

export interface GetStatsInput {
  workspacePath?: string;}

export interface GetStatsOutput {
  today: number;
  last7Days: number;
  last14Days: number;
  allTime: number;
  runsToday: number;
  runs7Days: number;
  runs14Days: number;
  runsAllTime: number;
  dailyBuckets: any[];
  byProvider: any[];
  dbPath: string;
  error?: string;}

export interface GetProvidersInput {  [key: string]: any;}

export interface GetProvidersOutput {
  providers: any[];
  defaultProvider: string;
  defaultModel: string;
  count: number;
  error?: string;}

export interface GetRepoScriptsInput {
  workspacePath?: string;}

export interface GetRepoScriptsOutput {
  devServer: string;
  setup: string;
  cleanup: string;
  configPath: string;
  exists: boolean;
  error?: string;}

export interface SaveRepoScriptsInput {
  workspacePath: string;
  devServer?: string;
  setup?: string;
  cleanup?: string;}

export interface SaveRepoScriptsOutput {
  ok: boolean;
  configPath: string;
  error?: string;}

export interface GetHouseRulesInput {
  workspacePath?: string;}

export interface GetHouseRulesOutput {
  rules: string;
  configPath: string;
  exists: boolean;
  error?: string;}

export interface SaveHouseRulesInput {
  workspacePath: string;
  rules: string;}

export interface SaveHouseRulesOutput {
  ok: boolean;
  configPath: string;
  error?: string;}

export interface ListDirectoryInput {
  dirPath?: string;}

export interface ListDirectoryOutput {
  dirs: any[];
  fullPath: string;
  exists: boolean;
  home: string;}

export interface GetSavedWorkspaceInput {  [key: string]: any;}

export interface GetSavedWorkspaceOutput {
  lastWorkspace: string;
  recents: string[];}

export interface SaveWorkspaceInput {
  path: string;
  recents?: string[];}

export interface SaveWorkspaceOutput {
  ok: boolean;
  statePath: string;}

export interface OpenFolderDialogInput {  [key: string]: any;}

export interface OpenFolderDialogOutput {
  path: string;
  cancelled: boolean;
  error?: string;}

export interface GetTweaksInput {
  workspacePath?: string;}

export interface GetTweaksOutput {
  theme: string;
  accentHue: number;
  sidebarVisible: boolean;
  decisionTrayVisible: boolean;
  perRun: string;
  perSession: string;
  notifyAgentFinish: boolean;
  configPath: string;}

export interface SaveTweaksInput {
  workspacePath: string;
  theme?: string;
  accentHue?: number;
  sidebarVisible?: boolean;
  decisionTrayVisible?: boolean;
  perRun?: string;
  perSession?: string;
  notifyAgentFinish?: boolean;}

export interface SaveTweaksOutput {
  ok: boolean;
  configPath: string;
  error?: string;}

export interface AgentLine {
  type: 'text' | 'tool_use' | 'tool_result' | 'error' | 'status';
  content: string;
  timestamp: number;
}

export interface DispatchAgentInput {
  workspacePath: string;
  issueNumber: number;
  title: string;
  body?: string;
}

export interface DispatchAgentOutput {
  runId: string;
  started: boolean;
  error?: string;
}

export interface PollAgentRunInput {
  runId: string;
  cursor?: number;
}

export interface PollAgentRunOutput {
  lines: AgentLine[];
  cursor: number;
  done: boolean;
  error: boolean;
  errorMsg?: string;
  elapsedMs: number;
  costUsd: number;
}

export interface ArchivedIssue {
  id: string;
  title: string;
  body: string | null;
  status: string;
  priority: string | null;
  issueType: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string;
}

export interface ArchiveIssueInput {
  workspacePath: string;
  number: number;
}

export interface ArchiveIssueOutput {
  ok: boolean;
  error?: string;
}

export interface ListArchivedIssuesInput {
  workspacePath: string;
}

export interface ListArchivedIssuesOutput {
  issues: ArchivedIssue[];
  ok: boolean;
  error?: string;
}

export interface UnarchiveIssueInput {
  workspacePath: string;
  number: number;
}

export interface UnarchiveIssueOutput {
  ok: boolean;
  error?: string;
}

export interface SentrySettings {
  enabled: boolean;
  orgSlug: string;
  projectSlug: string;
  authToken: string;
  environmentFilter: string;
  pollInterval: string;
  lastSync: string;
}

export interface GetSentrySettingsInput { workspacePath: string; }
export interface GetSentrySettingsOutput extends SentrySettings { ok: boolean; error?: string; }

export interface SaveSentrySettingsInput {
  workspacePath: string;
  enabled?: boolean;
  orgSlug?: string;
  projectSlug?: string;
  authToken?: string;
  environmentFilter?: string;
  pollInterval?: string;
  lastSync?: string;
}
export interface SaveSentrySettingsOutput { ok: boolean; error?: string; }

export interface CardTemplate {
  id: string;
  name: string;
  title: string;
  body: string;
  labels: string;
  defaultProvider: string;
}

export interface GetCardTemplatesInput {
  workspacePath: string;
}

export interface GetCardTemplatesOutput {
  templates: CardTemplate[];
  ok: boolean;
  error?: string;
}

export interface SaveCardTemplatesInput {
  workspacePath: string;
  templates: CardTemplate[];
}

export interface SaveCardTemplatesOutput {
  ok: boolean;
  error?: string;
}

export interface RepoEntry {
  name: string;
  path: string;
  isPrimary: boolean;
  targetBranch: string;
}

export interface GetReposInput {
  workspacePath: string;
}

export interface GetReposOutput {
  repos: RepoEntry[];
  ok: boolean;
  error?: string;
}

export interface SaveReposInput {
  workspacePath: string;
  repos: RepoEntry[];
}

export interface SaveReposOutput {
  ok: boolean;
  configPath: string;
  error?: string;
}

export interface SuccessResponse<T> {
  success: true;
  data: T;
}

export interface ErrorResponse {
  success: false;
  error: string;
  details?: any[];
}

export type ApiResponse<T> = SuccessResponse<T> | ErrorResponse;
