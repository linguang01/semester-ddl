/**
 * 本机数据归属：一个浏览器工作区只绑定一个云账号，换账号必须显式确认。
 * 纯归属判定逻辑，不涉及任务数据的读写编排（复制工作区在 lib/sync.ts）。
 */

const SYNC_OWNER_KEY = 'ddl-sync-owner';
let memoryOwner: string | null = null;

/** 读取当前工作区已绑定的账号；兼容 localStorage 不可用的隐私模式。 */
export function getBoundSyncUserId(): string | null {
  try {
    return localStorage.getItem(SYNC_OWNER_KEY) ?? memoryOwner;
  } catch {
    return memoryOwner;
  }
}

export function bindSyncOwner(userId: string): void {
  memoryOwner = userId;
  try {
    localStorage.setItem(SYNC_OWNER_KEY, userId);
  } catch {
    // 隐私模式下仅本次会话有效；跨账号保护仍依赖内存值。
  }
}

/** 本机数据已属于其他账号时抛出，UI 据此要求用户明确选择是否复制并切换。 */
export class SyncAccountConflictError extends Error {
  readonly boundUserId: string | null;

  constructor(boundUserId: string | null) {
    super('本机数据已绑定其他账号，为避免串号已停止同步');
    this.name = 'SyncAccountConflictError';
    this.boundUserId = boundUserId;
  }
}

export function assertSyncOwnership(userId: string): void {
  const boundUserId = getBoundSyncUserId();
  if (boundUserId !== null && boundUserId !== userId) {
    throw new SyncAccountConflictError(boundUserId);
  }
  if (boundUserId === null) bindSyncOwner(userId);
}
