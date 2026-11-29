/**
 * 同步状态：模块级 store + useSyncExternalStore 订阅。
 * 独立成模块是为了让同步引擎各层（推送队列 / 全量同步 / Realtime）都能写状态，
 * 而 UI 只依赖这一个稳定的订阅入口。
 */

export interface SyncStatus {
  syncing: boolean;
  lastSyncAt: string | null;
  lastError: string | null;
}

let syncStatus: SyncStatus = { syncing: false, lastSyncAt: null, lastError: null };
const statusListeners = new Set<() => void>();

export function setSyncStatus(patch: Partial<SyncStatus>): void {
  syncStatus = { ...syncStatus, ...patch };
  for (const listener of statusListeners) listener();
}

/** 整体替换（切账号/登出时重置），与 setSyncStatus 的增量合并区分 */
export function resetSyncStatus(): void {
  syncStatus = { syncing: false, lastSyncAt: null, lastError: null };
  for (const listener of statusListeners) listener();
}

export function subscribeSyncStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

export function getSyncStatus(): SyncStatus {
  return syncStatus;
}
