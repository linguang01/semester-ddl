import dayjs from 'dayjs';
import type { UseAuthResult } from '../../hooks/useAuth';
import type { SyncStatus } from '../../lib/sync';
import { ACTION_BUTTON_CLASS, SECTION_HINT_CLASS, SECTION_TITLE_CLASS } from './constants';

interface AccountSectionProps {
  auth: UseAuthResult;
  sync: SyncStatus;
  onOpenAuth: () => void;
  onManualSync: () => void;
  onSignOut: () => void;
}

/** 账号与同步：登录状态、同步状态、立即同步 / 退出登录 */
export function AccountSection({
  auth,
  sync,
  onOpenAuth,
  onManualSync,
  onSignOut,
}: AccountSectionProps) {
  return (
    <section className="mt-4">
      <h3 className={SECTION_TITLE_CLASS}>账号与同步</h3>

      {auth.loading ? (
        <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">正在检查登录状态…</p>
      ) : auth.error ? (
        <p className="mt-1.5 rounded-lg bg-rose-50 px-3 py-2 text-[11px] leading-relaxed text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
          登录状态恢复失败：{auth.error.message}。本机离线功能仍可正常使用。
        </p>
      ) : auth.userId ? (
        <>
          <p className="mt-1.5 truncate text-sm font-medium text-slate-700 dark:text-slate-200">
            {auth.email}
          </p>
          <p
            className={`mt-1 text-[11px] leading-relaxed ${
              sync.lastError
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {sync.syncing
              ? '正在同步…'
              : sync.lastError
                ? `同步异常：${sync.lastError}`
                : sync.lastSyncAt
                  ? `已同步 · 上次 ${dayjs(sync.lastSyncAt).format('HH:mm')}`
                  : '尚未同步，稍后自动尝试'}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onManualSync}
              disabled={sync.syncing}
              className={ACTION_BUTTON_CLASS}
            >
              {sync.syncing ? '同步中…' : '立即同步'}
            </button>
            <button type="button" onClick={onSignOut} className={ACTION_BUTTON_CLASS}>
              退出登录
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={SECTION_HINT_CLASS}>
            登录后，本机任务会自动同步到云端，换设备登录同一账号即可共用一份数据；不登录也能继续离线使用。
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className={`${ACTION_BUTTON_CLASS} mt-2 w-full`}
          >
            登录 / 注册
          </button>
        </>
      )}
    </section>
  );
}
