/**
 * Auto-generated client for KanBots Board
 * Generated at: 2026-06-01T17:44:15.111Z
 * Plugin version: 1.0.0
 */

import type {
  GetStatusInput,
  GetStatusOutput,
  GetKanbotsUrlInput,
  GetKanbotsUrlOutput,
  GetBridgeInfoInput,
  GetBridgeInfoOutput,
  UiLogInput,
  UiLogOutput,
  SetWorkspaceInput,
  SetWorkspaceOutput,
  GetWorktreesInput,
  GetWorktreesOutput,
  GetActivityInput,
  GetActivityOutput,
  GetWorkspaceInfoInput,
  GetWorkspaceInfoOutput,
  CreateIssueInput,
  CreateIssueOutput,
  UpdateIssueInput,
  UpdateIssueOutput,
  DeleteIssueInput,
  DeleteIssueOutput,
  GetIssuesInput,
  GetIssuesOutput,
  GetStatsInput,
  GetStatsOutput,
  ListDirectoryInput,
  ListDirectoryOutput,
  OpenFolderDialogInput,
  OpenFolderDialogOutput
} from './types';

export class KanbotsBoardClient {
  private getApiUrl(functionName: string): string {
    const path = window.location.pathname;
    const match = path.match(/(\/plugins\/[^\/]+\/[^\/]+)\//);
    if (match) {
      return `${match[1]}/api/${functionName}`;
    }
    return `../api/${functionName}`;
  }

  private async request<TInput, TOutput>(
    functionName: string,
    input: TInput
  ): Promise<TOutput> {
    try {
      const response = await fetch(this.getApiUrl(functionName), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(input),
      });

      const result = await response.json();

      if (result.success === false) {
        throw new Error(result.error || `Function ${functionName} failed`);
      }

      return result.data;
    } catch (error: any) {
      console.error(`Error calling ${functionName}:`, error);
      throw error;
    }
  }

  /**
   * Check whether KanBots is running and return its URL
   */
  async getStatus(input: GetStatusInput = {}): Promise<GetStatusOutput> {
    return this.request<GetStatusInput, GetStatusOutput>('getStatus', input);
  }

  /**
   * Return the URL where KanBots is being served (cached from last getStatus call, or auto-detected)
   */
  async getKanbotsUrl(input: GetKanbotsUrlInput = {}): Promise<GetKanbotsUrlOutput> {
    return this.request<GetKanbotsUrlInput, GetKanbotsUrlOutput>('getKanbotsUrl', input);
  }

  /**
   * Return the MAJK AI bridge server details (port, token, config path)
   */
  async getBridgeInfo(input: GetBridgeInfoInput = {}): Promise<GetBridgeInfoOutput> {
    return this.request<GetBridgeInfoInput, GetBridgeInfoOutput>('getBridgeInfo', input);
  }

  /**
   * Log messages from the React UI for debugging
   */
  async uiLog(input: UiLogInput = {}): Promise<UiLogOutput> {
    return this.request<UiLogInput, UiLogOutput>('uiLog', input);
  }

  /**
   * Set the KanBots workspace path to read issues from
   */
  async setWorkspace(input: SetWorkspaceInput = {}): Promise<SetWorkspaceOutput> {
    return this.request<SetWorkspaceInput, SetWorkspaceOutput>('setWorkspace', input);
  }

  /**
   * List git worktrees for the workspace, with branch name, path, and git status
   */
  async getWorktrees(input: GetWorktreesInput = {}): Promise<GetWorktreesOutput> {
    return this.request<GetWorktreesInput, GetWorktreesOutput>('getWorktrees', input);
  }

  /**
   * Return recent activity events from the KanBots database
   */
  async getActivity(input: GetActivityInput = {}): Promise<GetActivityOutput> {
    return this.request<GetActivityInput, GetActivityOutput>('getActivity', input);
  }

  /**
   * Return git branch, remote URL, and repo name for a workspace path
   */
  async getWorkspaceInfo(input: GetWorkspaceInfoInput = {}): Promise<GetWorkspaceInfoOutput> {
    return this.request<GetWorkspaceInfoInput, GetWorkspaceInfoOutput>('getWorkspaceInfo', input);
  }

  /**
   * Create a new issue in the KanBots workspace database
   */
  async createIssue(input: CreateIssueInput = {}): Promise<CreateIssueOutput> {
    return this.request<CreateIssueInput, CreateIssueOutput>('createIssue', input);
  }

  /**
   * Update an existing issue (title, body, status, priority, state)
   */
  async updateIssue(input: UpdateIssueInput = {}): Promise<UpdateIssueOutput> {
    return this.request<UpdateIssueInput, UpdateIssueOutput>('updateIssue', input);
  }

  /**
   * Delete (close) an issue from the KanBots workspace database
   */
  async deleteIssue(input: DeleteIssueInput = {}): Promise<DeleteIssueOutput> {
    return this.request<DeleteIssueInput, DeleteIssueOutput>('deleteIssue', input);
  }

  /**
   * Read all open issues from the KanBots workspace database
   */
  async getIssues(input: GetIssuesInput = {}): Promise<GetIssuesOutput> {
    return this.request<GetIssuesInput, GetIssuesOutput>('getIssues', input);
  }

  /**
   * Return cost and run statistics for the Stats & cost modal
   */
  async getStats(input: GetStatsInput = {}): Promise<GetStatsOutput> {
    return this.request<GetStatsInput, GetStatsOutput>('getStats', input);
  }

  /**
   * List subdirectories in a path (used for folder-picker autocomplete)
   */
  async listDirectory(input: ListDirectoryInput = {}): Promise<ListDirectoryOutput> {
    return this.request<ListDirectoryInput, ListDirectoryOutput>('listDirectory', input);
  }

  /**
   * Open the native macOS folder picker dialog and return the selected path
   */
  async openFolderDialog(input: OpenFolderDialogInput = {}): Promise<OpenFolderDialogOutput> {
    return this.request<OpenFolderDialogInput, OpenFolderDialogOutput>('openFolderDialog', input);
  }
}

export const client = new KanbotsBoardClient();
