/**
 * Auto-generated TypeScript types for KanBots Board
 * Generated at: 2026-06-01T17:44:15.111Z
 * Plugin version: 1.0.0
 */


export interface GetStatusInput {  [key: string]: any;}

export interface GetStatusOutput {
  running: boolean;
  url: string;
  source: string;
  mcpBinary: string;
  bridgePort: number;
  bridgeActive: boolean;}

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

export interface ListDirectoryInput {
  dirPath?: string;}

export interface ListDirectoryOutput {
  dirs: any[];
  fullPath: string;
  exists: boolean;
  home: string;}

export interface OpenFolderDialogInput {  [key: string]: any;}

export interface OpenFolderDialogOutput {
  path: string;
  cancelled: boolean;
  error?: string;}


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
