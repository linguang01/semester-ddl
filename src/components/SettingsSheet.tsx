import { useDialog } from '../hooks/useDialog';
import type { UseAuthResult } from '../hooks/useAuth';
import type { InstallPromptApi } from '../hooks/useInstallPrompt';
import type { UseThemeResult } from '../hooks/useTheme';
import type { SyncStatus } from '../lib/sync';
import { ConfirmDialog } from './ConfirmDialog';
import { InstallPrompt } from './InstallPrompt';
import { SheetShell } from './SheetShell';
import type { Notify } from './Toast';
import { useSettingsSheet } from './settings/useSettingsSheet';
import { AccountSection } from './settings/AccountSection';
import { AppearanceSection } from './settings/AppearanceSection';
import { BackupSection } from './settings/BackupSection';
import { GistBackupSection } from './settings/GistBackupSection';
import { NotificationSection } from './settings/NotificationSection';
import { UpdateSection } from './settings/UpdateSection';
import { SECTION_TITLE_CLASS } from './settings/constants';

interface SettingsSheetProps {
  install: InstallPromptApi;
  theme: UseThemeResult;
  auth: UseAuthResult;
  sync: SyncStatus;
  onOpenAuth: () => void;
  onManualSync: () => void;
  onSignOut: () => void;
  notify: Notify;
  onClose: () => void;
}

/**
 * 设置面板：只负责「弹窗外壳 + 区块编排 + 导入确认框」。
 * 数据类操作（备份 / Gist / 检查更新）在 settings/useSettingsSheet，
 * 各区块在 settings/ 下的展示组件。
 */
export function SettingsSheet({
  install,
  theme,
  auth,
  sync,
  onOpenAuth,
  onManualSync,
  onSignOut,
  notify,
  onClose,
}: SettingsSheetProps) {
  const settings = useSettingsSheet({ notify });

  // 数据类操作进行中：禁止点遮罩 / 按 Esc 关闭。
  // 否则导入还在写库、面板已被卸载，用户既看不到导入结果，也不知道数据是否落下。
  const dialogRef = useDialog(settings.busy ? undefined : onClose);

  return (
    <>
      <SheetShell
        title="设置"
        titleId="settings-title"
        onClose={onClose}
        overlayLocked={settings.busy}
        closeLabel="关闭设置"
        dialogRef={dialogRef}
        maxHeightClass="max-h-[92dvh]"
        bottomSafeArea
      >
        <AccountSection
          auth={auth}
          sync={sync}
          onOpenAuth={onOpenAuth}
          onManualSync={onManualSync}
          onSignOut={onSignOut}
        />

        <AppearanceSection theme={theme} />

        <section className="mt-5">
          <h3 className={SECTION_TITLE_CLASS}>安装到主屏幕</h3>
          <div className="mt-1.5">
            <InstallPrompt install={install} />
          </div>
        </section>

        <NotificationSection notify={notify} />

        <BackupSection settings={settings} />

        <GistBackupSection settings={settings} />

        <UpdateSection settings={settings} />

        <section className="mt-5 rounded-xl bg-slate-50 px-3 py-3 dark:bg-slate-800/60">
          <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">关于离线使用</h3>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            在 HTTPS 或 localhost
            下，首次打开后应用会自动缓存，之后可以离线打开；发布新版本后，应用会在打开或切回前台时自动更新。
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            PWA 安装和 Service Worker 需要 HTTPS 或 localhost。通过局域网 IP（192.168.x.x）的 HTTP
            地址访问时，安装提示不会出现，离线缓存也不会生效。正式使用时请部署到 HTTPS 地址。
          </p>
        </section>
      </SheetShell>

      {settings.pendingBackup && (
        <ConfirmDialog
          title="确认导入"
          message={`将合并导入 ${settings.pendingBackup.tasks.length} 条任务和 ${settings.pendingBackup.dailySelections.length} 条今日选择。同 ID 任务以备份为准，备份中不存在的本地任务不会删除。继续？`}
          confirmText="继续导入"
          cancelText="取消"
          onConfirm={() => void settings.handleConfirmImport()}
          onCancel={settings.handleCancelImport}
        />
      )}

      {settings.pendingGistBackup && (
        <ConfirmDialog
          title="覆盖本地数据"
          message={`将用云端备份覆盖本地可见任务（${settings.pendingGistBackup.tasks.length} 条任务、${settings.pendingGistBackup.dailySelections.length} 条今日选择）。备份中不存在的本地任务会被删除并同步到云端，操作前会自动下载当前数据备份。继续？`}
          confirmText="覆盖"
          cancelText="取消"
          tone="danger"
          onConfirm={() => void settings.handleConfirmGistOverwrite()}
          onCancel={settings.handleCancelGistOverwrite}
        />
      )}
    </>
  );
}
