import { useState } from 'react';
import { checkForUpdate, type UpdateCheckResult } from '../../pwa';
import {
  BackupError,
  describeImportReport,
  downloadPreImportBackup,
  exportBackup,
  mergeBackup,
  overwriteBackup,
  readBackupFile,
  type ImportReport,
  type ParsedBackup,
} from '../../utils/backup';
import { exportTasksToCalendar } from '../../utils/calendar';
import { describeError } from '../../utils/error';
import {
  backupToGist,
  downloadFromGist,
  getStoredGistId,
  getStoredToken,
  type GistUploadResult,
} from '../../utils/gistBackup';
import type { Notify, ToastTone } from '../Toast';

const UPDATE_RESULT_TOAST: Record<UpdateCheckResult, { message: string; tone: ToastTone }> = {
  updated: { message: '发现新版本，将在关闭面板并切到后台后自动刷新', tone: 'info' },
  latest: { message: '已是最新版本', tone: 'success' },
  offline: { message: '当前处于离线状态，联网后会自动检查更新', tone: 'info' },
  unsupported: { message: '当前环境不支持自动更新（需 HTTPS 或 localhost 部署）', tone: 'error' },
  error: { message: '检查更新失败，请稍后重试', tone: 'error' },
};

/**
 * 设置面板的数据类操作（备份导入导出 / 日历导出 / Gist 云备份 / 检查更新）。
 *
 * 从 SettingsSheet 拆出：这些 handler 与 UI 区块布局无关，堆在组件里
 * 让 600 行的文件一半是逻辑一半是 JSX。busy 汇总也在这里算好，
 * 弹层用它决定「写入进行中禁止关面板」。
 */
export function useSettingsSheet({ notify }: { notify: Notify }) {
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [calendarExporting, setCalendarExporting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [pendingBackup, setPendingBackup] = useState<ParsedBackup | null>(null);

  // Gist 云备份：Token / Gist ID 预填自 localStorage
  const [gistToken, setGistToken] = useState(() => getStoredToken());
  const [gistId, setGistId] = useState(() => getStoredGistId());
  const [gistBusy, setGistBusy] = useState<'upload' | 'download' | null>(null);
  const [gistInfo, setGistInfo] = useState<GistUploadResult | null>(null);
  const [pendingGistBackup, setPendingGistBackup] = useState<ParsedBackup | null>(null);

  // 数据类操作进行中：禁止点遮罩 / 按 Esc 关闭。
  // 否则导入还在写库、面板已被卸载，用户既看不到导入结果，也不知道数据是否落下。
  const busy = exporting || importing || calendarExporting || gistBusy !== null;

  const handleExport = async () => {
    if (exporting || importing) return;

    setExporting(true);
    try {
      const count = await exportBackup();
      notify(`已导出 ${count} 条任务`, 'success');
    } catch (error) {
      notify(describeError(error, '导出失败，请稍后重试'), 'error');
    } finally {
      setExporting(false);
    }
  };

  /** 解析选中的备份文件；成功后先弹确认框，确认后才真正写入 */
  const importFile = async (file: File | undefined) => {
    if (!file || importing) return;

    setImporting(true);
    setReport(null);

    try {
      const parsed = await readBackupFile(file);
      // 解析成功后先弹确认框，确认后再真正写入
      setPendingBackup(parsed);
    } catch (error) {
      notify(error instanceof BackupError ? error.message : '导入失败，现有数据未受影响', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingBackup) return;
    const parsed = pendingBackup;
    setPendingBackup(null);
    setImporting(true);

    try {
      // 真正写入前，先下载一份当前数据，便于回退
      await downloadPreImportBackup();

      const result = await mergeBackup(parsed);
      setReport(result);

      const hasSkipped = result.skippedTasks + result.skippedSelections > 0;
      notify(describeImportReport(result), hasSkipped ? 'info' : 'success');
    } catch (error) {
      notify(error instanceof BackupError ? error.message : '导入失败，现有数据未受影响', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleCancelImport = () => {
    setPendingBackup(null);
    notify('已取消导入', 'info');
  };

  const handleExportCalendar = async () => {
    if (exporting || importing || calendarExporting) return;

    setCalendarExporting(true);
    try {
      const count = await exportTasksToCalendar();
      notify(`已生成 ${count} 条日历提醒，请在弹出面板中确认添加`, 'success');
    } catch (error) {
      notify(describeError(error, '导出失败，请稍后重试'), 'error');
    } finally {
      setCalendarExporting(false);
    }
  };

  const handleCheckUpdate = async () => {
    if (checking) return;
    setChecking(true);

    try {
      const result = await checkForUpdate();
      const { message, tone } = UPDATE_RESULT_TOAST[result];
      notify(message, tone);
    } finally {
      setChecking(false);
    }
  };

  // 上传当前数据到私有 Gist
  const handleGistUpload = async () => {
    if (gistBusy) return;
    setGistBusy('upload');
    try {
      const result = await backupToGist(gistToken);
      setGistId(result.gistId);
      setGistInfo(result);
      notify(result.created ? '已上传到私有 Gist' : '已更新私有 Gist 备份', 'success');
    } catch (error) {
      notify(describeError(error, '上传失败'), 'error');
    } finally {
      setGistBusy(null);
    }
  };

  // 按 Gist ID 拉取备份，解析成功后弹确认框，确认后覆盖本地
  const handleGistDownload = async () => {
    if (gistBusy) return;
    if (!gistId.trim()) {
      notify('请先填写 Gist ID', 'error');
      return;
    }
    setGistBusy('download');
    try {
      const parsed = await downloadFromGist(gistId, gistToken);
      setPendingGistBackup(parsed);
    } catch (error) {
      notify(describeError(error, '下载失败'), 'error');
    } finally {
      setGistBusy(null);
    }
  };

  const handleConfirmGistOverwrite = async () => {
    if (!pendingGistBackup) return;
    const parsed = pendingGistBackup;
    setPendingGistBackup(null);
    setGistBusy('download');

    try {
      // 覆盖前先下载一份本地数据，便于回退
      await downloadPreImportBackup();
      const result = await overwriteBackup(parsed);
      const hasSkipped = result.skippedTasks + result.skippedSelections > 0;
      notify(describeImportReport(result), hasSkipped ? 'info' : 'success');
    } catch (error) {
      notify(describeError(error, '覆盖失败，现有数据未受影响'), 'error');
    } finally {
      setGistBusy(null);
    }
  };

  const handleCancelGistOverwrite = () => {
    setPendingGistBackup(null);
    notify('已取消覆盖', 'info');
  };

  return {
    busy,
    // 本地备份
    exporting,
    importing,
    calendarExporting,
    report,
    pendingBackup,
    handleExport,
    importFile,
    handleConfirmImport,
    handleCancelImport,
    handleExportCalendar,
    // 检查更新
    checking,
    handleCheckUpdate,
    // Gist 云备份
    gistToken,
    gistId,
    gistBusy,
    gistInfo,
    pendingGistBackup,
    setGistToken,
    setGistId,
    handleGistUpload,
    handleGistDownload,
    handleConfirmGistOverwrite,
    handleCancelGistOverwrite,
  };
}

/** useSettingsSheet 的返回值类型：区块组件按需取字段 */
export type SettingsController = ReturnType<typeof useSettingsSheet>;
