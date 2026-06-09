/**
 * Auto-generated React hooks for KanBots Board
 * Generated at: 2026-06-05T20:38:28.851Z
 * Plugin version: 1.0.0
 *
 * Hook Dependency Strategy:
 * - Query hooks use schema-driven primitive dependency extraction
 * - Primitive fields (string, number, boolean) are tracked individually via Object.is()
 * - Complex fields (objects, arrays) are serialized only when necessary
 * - This enables inline object literals without memoization while maintaining performance
 *
 * See generation.log for dependency analysis and schema optimization warnings.
 */

import { useState, useEffect, useCallback } from 'react';
import { client as kanbotsBoardClient } from './client';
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

export interface UseQueryResult<T> {
  data: T | undefined;
  error: Error | undefined;
  loading: boolean;
  refetch: () => void;
}

export interface UseMutationResult<TInput, TOutput> {
  mutate: (input: TInput) => Promise<TOutput>;
  data: TOutput | undefined;
  error: Error | undefined;
  loading: boolean;
}

/**
 * React hook for Check whether KanBots is running and return its URL, plus the active MAJK AI provider info
 *
 * Dependencies (0 primitive, 0 serialized):
 *   - Using full object serialization (no schema properties defined)
 */
export function useGetStatus(
  input: GetStatusInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetStatusOutput> {
  const [data, setData] = useState<GetStatusOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getStatus(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(input), options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Return the URL where KanBots is being served (cached from last getStatus call, or auto-detected)
 *
 * Dependencies (0 primitive, 0 serialized):
 *   - Using full object serialization (no schema properties defined)
 */
export function useGetKanbotsUrl(
  input: GetKanbotsUrlInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetKanbotsUrlOutput> {
  const [data, setData] = useState<GetKanbotsUrlOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getKanbotsUrl(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(input), options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Return the MAJK AI bridge server details (port, token, config path)
 *
 * Dependencies (0 primitive, 0 serialized):
 *   - Using full object serialization (no schema properties defined)
 */
export function useGetBridgeInfo(
  input: GetBridgeInfoInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetBridgeInfoOutput> {
  const [data, setData] = useState<GetBridgeInfoOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getBridgeInfo(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(input), options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Log messages from the React UI for debugging
 */
export function useUiLog(): UseMutationResult<UiLogInput, UiLogOutput> {
  const [data, setData] = useState<UiLogOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: UiLogInput): Promise<UiLogOutput> => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.uiLog(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for Set the KanBots workspace path to read issues from
 */
export function useSetWorkspace(): UseMutationResult<SetWorkspaceInput, SetWorkspaceOutput> {
  const [data, setData] = useState<SetWorkspaceOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: SetWorkspaceInput): Promise<SetWorkspaceOutput> => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.setWorkspace(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for List git worktrees for the workspace, with branch name, path, and git status
 *
 * Dependencies (1 primitive, 0 serialized):
 *   - input?.workspacePath (string - O(1) comparison)
 */
export function useGetWorktrees(
  input: GetWorktreesInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetWorktreesOutput> {
  const [data, setData] = useState<GetWorktreesOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getWorktrees(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [input?.workspacePath, options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Return recent activity events from the KanBots database
 *
 * Dependencies (2 primitive, 0 serialized):
 *   - input?.workspacePath (string - O(1) comparison)
 *   - input?.limit (number - O(1) comparison)
 */
export function useGetActivity(
  input: GetActivityInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetActivityOutput> {
  const [data, setData] = useState<GetActivityOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getActivity(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [input?.workspacePath, input?.limit, options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Return git branch, remote URL, and repo name for a workspace path
 *
 * Dependencies (1 primitive, 0 serialized):
 *   - input?.workspacePath (string - O(1) comparison)
 */
export function useGetWorkspaceInfo(
  input: GetWorkspaceInfoInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetWorkspaceInfoOutput> {
  const [data, setData] = useState<GetWorkspaceInfoOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getWorkspaceInfo(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [input?.workspacePath, options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Create a new issue in the KanBots workspace database
 */
export function useCreateIssue(): UseMutationResult<CreateIssueInput, CreateIssueOutput> {
  const [data, setData] = useState<CreateIssueOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: CreateIssueInput): Promise<CreateIssueOutput> => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.createIssue(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for Update an existing issue (title, body, status, priority, state)
 */
export function useUpdateIssue(): UseMutationResult<UpdateIssueInput, UpdateIssueOutput> {
  const [data, setData] = useState<UpdateIssueOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: UpdateIssueInput): Promise<UpdateIssueOutput> => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.updateIssue(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for Delete (close) an issue from the KanBots workspace database
 */
export function useDeleteIssue(): UseMutationResult<DeleteIssueInput, DeleteIssueOutput> {
  const [data, setData] = useState<DeleteIssueOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: DeleteIssueInput): Promise<DeleteIssueOutput> => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.deleteIssue(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for Read all open issues from the KanBots workspace database
 *
 * Dependencies (1 primitive, 0 serialized):
 *   - input?.workspacePath (string - O(1) comparison)
 */
export function useGetIssues(
  input: GetIssuesInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetIssuesOutput> {
  const [data, setData] = useState<GetIssuesOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getIssues(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [input?.workspacePath, options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Return cost and run statistics for the Stats & cost modal
 *
 * Dependencies (1 primitive, 0 serialized):
 *   - input?.workspacePath (string - O(1) comparison)
 */
export function useGetStats(
  input: GetStatsInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetStatsOutput> {
  const [data, setData] = useState<GetStatsOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getStats(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [input?.workspacePath, options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for List all MAJK AI providers registered via ctx.majk.ai providers API, with active provider/model info
 *
 * Dependencies (0 primitive, 0 serialized):
 *   - Using full object serialization (no schema properties defined)
 */
export function useGetProviders(
  input: GetProvidersInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetProvidersOutput> {
  const [data, setData] = useState<GetProvidersOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getProviders(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(input), options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Read dev/setup/cleanup scripts from .kanbots/config.json for a workspace
 *
 * Dependencies (1 primitive, 0 serialized):
 *   - input?.workspacePath (string - O(1) comparison)
 */
export function useGetRepoScripts(
  input: GetRepoScriptsInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetRepoScriptsOutput> {
  const [data, setData] = useState<GetRepoScriptsOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getRepoScripts(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [input?.workspacePath, options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Save dev/setup/cleanup scripts to .kanbots/config.json
 */
export function useSaveRepoScripts(): UseMutationResult<SaveRepoScriptsInput, SaveRepoScriptsOutput> {
  const [data, setData] = useState<SaveRepoScriptsOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: SaveRepoScriptsInput): Promise<SaveRepoScriptsOutput> => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.saveRepoScripts(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for Read the house rules from .kanbots/config.json for a workspace
 *
 * Dependencies (1 primitive, 0 serialized):
 *   - input?.workspacePath (string - O(1) comparison)
 */
export function useGetHouseRules(
  input: GetHouseRulesInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetHouseRulesOutput> {
  const [data, setData] = useState<GetHouseRulesOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getHouseRules(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [input?.workspacePath, options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Save house rules to .kanbots/config.json for a workspace
 */
export function useSaveHouseRules(): UseMutationResult<SaveHouseRulesInput, SaveHouseRulesOutput> {
  const [data, setData] = useState<SaveHouseRulesOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: SaveHouseRulesInput): Promise<SaveHouseRulesOutput> => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.saveHouseRules(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for List subdirectories in a path (used for folder-picker autocomplete)
 *
 * Dependencies (1 primitive, 0 serialized):
 *   - input?.dirPath (string - O(1) comparison)
 */
export function useListDirectory(
  input: ListDirectoryInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<ListDirectoryOutput> {
  const [data, setData] = useState<ListDirectoryOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.listDirectory(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [input?.dirPath, options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Return the last-used workspace path and recent workspaces, persisted on disk (survives plugin restarts)
 *
 * Dependencies (0 primitive, 0 serialized):
 *   - Using full object serialization (no schema properties defined)
 */
export function useGetSavedWorkspace(
  input: GetSavedWorkspaceInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetSavedWorkspaceOutput> {
  const [data, setData] = useState<GetSavedWorkspaceOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getSavedWorkspace(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(input), options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Persist the selected workspace path to disk so it survives plugin restarts and iframe reloads
 */
export function useSaveWorkspace(): UseMutationResult<SaveWorkspaceInput, SaveWorkspaceOutput> {
  const [data, setData] = useState<SaveWorkspaceOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: SaveWorkspaceInput): Promise<SaveWorkspaceOutput> => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.saveWorkspace(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for Open the native macOS folder picker dialog and return the selected path
 */
export function useOpenFolderDialog(): UseMutationResult<OpenFolderDialogInput, OpenFolderDialogOutput> {
  const [data, setData] = useState<OpenFolderDialogOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: OpenFolderDialogInput): Promise<OpenFolderDialogOutput> => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.openFolderDialog(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for Read Tweaks panel settings from .kanbots/config.json for a workspace
 *
 * Dependencies (1 primitive, 0 serialized):
 *   - input?.workspacePath (string - O(1) comparison)
 */
export function useGetTweaks(
  input: GetTweaksInput = {},
  options?: { enabled?: boolean; refetchInterval?: number }
): UseQueryResult<GetTweaksOutput> {
  const [data, setData] = useState<GetTweaksOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (options?.enabled === false) return;

    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.getTweaks(input);
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [input?.workspacePath, options?.enabled]);

  useEffect(() => {
    fetch();

    if (options?.refetchInterval) {
      const interval = setInterval(fetch, options.refetchInterval);
      return () => clearInterval(interval);
    }
  }, [fetch, options?.refetchInterval]);

  return { data, error, loading, refetch: fetch };
}

/**
 * React hook for Save Tweaks panel settings to .kanbots/config.json for a workspace
 */
export function useSaveTweaks(): UseMutationResult<SaveTweaksInput, SaveTweaksOutput> {
  const [data, setData] = useState<SaveTweaksOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: SaveTweaksInput): Promise<SaveTweaksOutput> => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.saveTweaks(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for Dispatch an AI agent to work on an issue (non-blocking)
 */
export function useDispatchAgent(): UseMutationResult<DispatchAgentInput, DispatchAgentOutput> {
  const [data, setData] = useState<DispatchAgentOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: DispatchAgentInput): Promise<DispatchAgentOutput> => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.dispatchAgent(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for Poll a running agent run for new output lines
 */
export function usePollAgentRun(): UseMutationResult<PollAgentRunInput, PollAgentRunOutput> {
  const [data, setData] = useState<PollAgentRunOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: PollAgentRunInput): Promise<PollAgentRunOutput> => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await kanbotsBoardClient.pollAgentRun(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for archiving an issue (removes from board, stores archived_at)
 */
export function useArchiveIssue(): UseMutationResult<ArchiveIssueInput, ArchiveIssueOutput> {
  const [data, setData] = useState<ArchiveIssueOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: ArchiveIssueInput): Promise<ArchiveIssueOutput> => {
    setLoading(true);
    setError(undefined);
    try {
      const result = await kanbotsBoardClient.archiveIssue(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for listing archived issues
 */
export function useListArchivedIssues(
  input: ListArchivedIssuesInput,
  options: { refetchInterval?: number } = {}
): UseQueryResult<ListArchivedIssuesOutput> {
  const [data, setData] = useState<ListArchivedIssuesOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(true);
  const workspacePath = input.workspacePath;

  const doFetch = useCallback(async () => {
    if (!workspacePath) return;
    setLoading(true);
    setError(undefined);
    try {
      const result = await kanbotsBoardClient.listArchivedIssues({ workspacePath });
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [workspacePath]);

  useEffect(() => {
    doFetch();
    if (options.refetchInterval) {
      const id = setInterval(doFetch, options.refetchInterval);
      return () => clearInterval(id);
    }
  }, [doFetch, options.refetchInterval]);

  return { data, error, loading, refetch: doFetch };
}

/**
 * React hook for unarchiving an issue (moves back to TODO)
 */
export function useUnarchiveIssue(): UseMutationResult<UnarchiveIssueInput, UnarchiveIssueOutput> {
  const [data, setData] = useState<UnarchiveIssueOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: UnarchiveIssueInput): Promise<UnarchiveIssueOutput> => {
    setLoading(true);
    setError(undefined);
    try {
      const result = await kanbotsBoardClient.unarchiveIssue(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for fetching repos (query)
 */
export function useGetRepos(
  input: GetReposInput,
  options: { refetchInterval?: number } = {}
): UseQueryResult<GetReposOutput> {
  const { workspacePath } = input;
  const [data, setData] = useState<GetReposOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const doFetch = useCallback(async () => {
    if (!workspacePath) return;
    setLoading(true);
    setError(undefined);
    try {
      const result = await kanbotsBoardClient.getRepos({ workspacePath });
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [workspacePath]);

  useEffect(() => {
    doFetch();
    if (options.refetchInterval) {
      const id = setInterval(doFetch, options.refetchInterval);
      return () => clearInterval(id);
    }
  }, [doFetch, options.refetchInterval]);

  return { data, error, loading, refetch: doFetch };
}

/**
 * React hook for saving repos (mutation)
 */
export function useSaveRepos(): UseMutationResult<SaveReposInput, SaveReposOutput> {
  const [data, setData] = useState<SaveReposOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: SaveReposInput): Promise<SaveReposOutput> => {
    setLoading(true);
    setError(undefined);
    try {
      const result = await kanbotsBoardClient.saveRepos(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for fetching card templates (query)
 */
export function useGetCardTemplates(
  input: GetCardTemplatesInput,
  options: { refetchInterval?: number } = {}
): UseQueryResult<GetCardTemplatesOutput> {
  const { workspacePath } = input;
  const [data, setData] = useState<GetCardTemplatesOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const doFetch = useCallback(async () => {
    if (!workspacePath) return;
    setLoading(true);
    setError(undefined);
    try {
      const result = await kanbotsBoardClient.getCardTemplates({ workspacePath });
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [workspacePath]);

  useEffect(() => {
    doFetch();
    if (options.refetchInterval) {
      const id = setInterval(doFetch, options.refetchInterval);
      return () => clearInterval(id);
    }
  }, [doFetch, options.refetchInterval]);

  return { data, error, loading, refetch: doFetch };
}

/**
 * React hook for saving card templates (mutation)
 */
export function useSaveCardTemplates(): UseMutationResult<SaveCardTemplatesInput, SaveCardTemplatesOutput> {
  const [data, setData] = useState<SaveCardTemplatesOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: SaveCardTemplatesInput): Promise<SaveCardTemplatesOutput> => {
    setLoading(true);
    setError(undefined);
    try {
      const result = await kanbotsBoardClient.saveCardTemplates(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}

/**
 * React hook for fetching Sentry integration settings (query)
 */
export function useGetSentrySettings(
  input: GetSentrySettingsInput
): UseQueryResult<GetSentrySettingsOutput> {
  const { workspacePath } = input;
  const [data, setData] = useState<GetSentrySettingsOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const doFetch = useCallback(async () => {
    if (!workspacePath) return;
    setLoading(true);
    setError(undefined);
    try {
      const result = await kanbotsBoardClient.getSentrySettings({ workspacePath });
      setData(result);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [workspacePath]);

  useEffect(() => { doFetch(); }, [doFetch]);

  return { data, error, loading, refetch: doFetch };
}

/**
 * React hook for saving Sentry integration settings (mutation)
 */
export function useSaveSentrySettings(): UseMutationResult<SaveSentrySettingsInput, SaveSentrySettingsOutput> {
  const [data, setData] = useState<SaveSentrySettingsOutput | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [loading, setLoading] = useState(false);

  const mutate = useCallback(async (input: SaveSentrySettingsInput): Promise<SaveSentrySettingsOutput> => {
    setLoading(true);
    setError(undefined);
    try {
      const result = await kanbotsBoardClient.saveSentrySettings(input);
      setData(result);
      return result;
    } catch (err: any) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { mutate, data, error, loading };
}
