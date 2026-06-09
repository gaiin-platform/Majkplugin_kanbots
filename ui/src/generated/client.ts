/**
 * Auto-generated client for KanBots Board
 * Generated at: 2026-06-05T20:38:28.850Z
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
  GetProvidersInput,
  GetProvidersOutput,
  GetRepoScriptsInput,
  GetRepoScriptsOutput,
  SaveRepoScriptsInput,
  SaveRepoScriptsOutput,
  GetHouseRulesInput,
  GetHouseRulesOutput,
  SaveHouseRulesInput,
  SaveHouseRulesOutput,
  ListDirectoryInput,
  ListDirectoryOutput,
  GetSavedWorkspaceInput,
  GetSavedWorkspaceOutput,
  SaveWorkspaceInput,
  SaveWorkspaceOutput,
  OpenFolderDialogInput,
  OpenFolderDialogOutput,
  GetTweaksInput,
  GetTweaksOutput,
  SaveTweaksInput,
  SaveTweaksOutput,
  DispatchAgentInput,
  DispatchAgentOutput,
  PollAgentRunInput,
  PollAgentRunOutput,
  ArchiveIssueInput,
  ArchiveIssueOutput,
  ListArchivedIssuesInput,
  ListArchivedIssuesOutput,
  UnarchiveIssueInput,
  UnarchiveIssueOutput,
  GetReposInput,
  GetReposOutput,
  SaveReposInput,
  SaveReposOutput,
  GetCardTemplatesInput,
  GetCardTemplatesOutput,
  SaveCardTemplatesInput,
  SaveCardTemplatesOutput,
  GetSentrySettingsInput,
  GetSentrySettingsOutput,
  SaveSentrySettingsInput,
  SaveSentrySettingsOutput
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
   * Check whether KanBots is running and return its URL, plus the active MAJK AI provider info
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
   * List all MAJK AI providers registered via ctx.majk.ai providers API, with active provider/model info
   */
  async getProviders(input: GetProvidersInput = {}): Promise<GetProvidersOutput> {
    return this.request<GetProvidersInput, GetProvidersOutput>('getProviders', input);
  }

  /**
   * Read dev/setup/cleanup scripts from .kanbots/config.json for a workspace
   */
  async getRepoScripts(input: GetRepoScriptsInput = {}): Promise<GetRepoScriptsOutput> {
    return this.request<GetRepoScriptsInput, GetRepoScriptsOutput>('getRepoScripts', input);
  }

  /**
   * Save dev/setup/cleanup scripts to .kanbots/config.json
   */
  async saveRepoScripts(input: SaveRepoScriptsInput = {}): Promise<SaveRepoScriptsOutput> {
    return this.request<SaveRepoScriptsInput, SaveRepoScriptsOutput>('saveRepoScripts', input);
  }

  /**
   * Read the house rules from .kanbots/config.json for a workspace
   */
  async getHouseRules(input: GetHouseRulesInput = {}): Promise<GetHouseRulesOutput> {
    return this.request<GetHouseRulesInput, GetHouseRulesOutput>('getHouseRules', input);
  }

  /**
   * Save house rules to .kanbots/config.json for a workspace
   */
  async saveHouseRules(input: SaveHouseRulesInput = {}): Promise<SaveHouseRulesOutput> {
    return this.request<SaveHouseRulesInput, SaveHouseRulesOutput>('saveHouseRules', input);
  }

  /**
   * List subdirectories in a path (used for folder-picker autocomplete)
   */
  async listDirectory(input: ListDirectoryInput = {}): Promise<ListDirectoryOutput> {
    return this.request<ListDirectoryInput, ListDirectoryOutput>('listDirectory', input);
  }

  /**
   * Return the last-used workspace path and recent workspaces, persisted on disk (survives plugin restarts)
   */
  async getSavedWorkspace(input: GetSavedWorkspaceInput = {}): Promise<GetSavedWorkspaceOutput> {
    return this.request<GetSavedWorkspaceInput, GetSavedWorkspaceOutput>('getSavedWorkspace', input);
  }

  /**
   * Persist the selected workspace path to disk so it survives plugin restarts and iframe reloads
   */
  async saveWorkspace(input: SaveWorkspaceInput = {}): Promise<SaveWorkspaceOutput> {
    return this.request<SaveWorkspaceInput, SaveWorkspaceOutput>('saveWorkspace', input);
  }

  /**
   * Open the native macOS folder picker dialog and return the selected path
   */
  async openFolderDialog(input: OpenFolderDialogInput = {}): Promise<OpenFolderDialogOutput> {
    return this.request<OpenFolderDialogInput, OpenFolderDialogOutput>('openFolderDialog', input);
  }

  /**
   * Read Tweaks panel settings from .kanbots/config.json for a workspace
   */
  async getTweaks(input: GetTweaksInput = {}): Promise<GetTweaksOutput> {
    return this.request<GetTweaksInput, GetTweaksOutput>('getTweaks', input);
  }

  /**
   * Save Tweaks panel settings to .kanbots/config.json for a workspace
   */
  async saveTweaks(input: SaveTweaksInput): Promise<SaveTweaksOutput> {
    return this.request<SaveTweaksInput, SaveTweaksOutput>('saveTweaks', input);
  }

  /**
   * Dispatch an AI agent to work on an issue (non-blocking). Returns a runId immediately.
   */
  async dispatchAgent(input: DispatchAgentInput): Promise<DispatchAgentOutput> {
    return this.request<DispatchAgentInput, DispatchAgentOutput>('dispatchAgent', input);
  }

  /**
   * Poll a running agent run for new output lines since a cursor offset.
   */
  async pollAgentRun(input: PollAgentRunInput): Promise<PollAgentRunOutput> {
    return this.request<PollAgentRunInput, PollAgentRunOutput>('pollAgentRun', input);
  }

  /**
   * Archive an issue — hides it from the board, stores archived_at timestamp
   */
  async archiveIssue(input: ArchiveIssueInput): Promise<ArchiveIssueOutput> {
    return this.request<ArchiveIssueInput, ArchiveIssueOutput>('archiveIssue', input);
  }

  /**
   * Return all archived issues for the Archive modal
   */
  async listArchivedIssues(input: ListArchivedIssuesInput): Promise<ListArchivedIssuesOutput> {
    return this.request<ListArchivedIssuesInput, ListArchivedIssuesOutput>('listArchivedIssues', input);
  }

  /**
   * Unarchive an issue — moves it back to TODO column on the board
   */
  async unarchiveIssue(input: UnarchiveIssueInput): Promise<UnarchiveIssueOutput> {
    return this.request<UnarchiveIssueInput, UnarchiveIssueOutput>('unarchiveIssue', input);
  }

  /**
   * Get repos list from .kanbots/config.json (auto-seeded from workspace + recents)
   */
  async getRepos(input: GetReposInput): Promise<GetReposOutput> {
    return this.request<GetReposInput, GetReposOutput>('getRepos', input);
  }

  /**
   * Save repos list to .kanbots/config.json
   */
  async saveRepos(input: SaveReposInput): Promise<SaveReposOutput> {
    return this.request<SaveReposInput, SaveReposOutput>('saveRepos', input);
  }

  async getCardTemplates(input: GetCardTemplatesInput): Promise<GetCardTemplatesOutput> {
    return this.request<GetCardTemplatesInput, GetCardTemplatesOutput>('getCardTemplates', input);
  }

  async saveCardTemplates(input: SaveCardTemplatesInput): Promise<SaveCardTemplatesOutput> {
    return this.request<SaveCardTemplatesInput, SaveCardTemplatesOutput>('saveCardTemplates', input);
  }

  async getSentrySettings(input: GetSentrySettingsInput): Promise<GetSentrySettingsOutput> {
    return this.request<GetSentrySettingsInput, GetSentrySettingsOutput>('getSentrySettings', input);
  }

  async saveSentrySettings(input: SaveSentrySettingsInput): Promise<SaveSentrySettingsOutput> {
    return this.request<SaveSentrySettingsInput, SaveSentrySettingsOutput>('saveSentrySettings', input);
  }
}

export const client = new KanbotsBoardClient();
