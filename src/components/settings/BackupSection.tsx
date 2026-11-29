import { useRef } from 'react';
import { describeImportReport } from '../../utils/backup';
import { ACTION_BUTTON_CLASS, SECTION_HINT_CLASS, SECTION_TITLE_CLASS } from './constants';
import type { SettingsController } from './useSettingsSheet';

interface BackupSectionProps {
  settings: SettingsController;
}

/** 数据备份：本地 JSON 导出 / 合并导入 / 导出到系统日历 */
export function BackupSection({ settings }: BackupSectionProps) {
  const { exporting, importing, calendarExporting, report } = settings;
  const busy = exporting || importing || calendarExporting;
  // 文件选择框的 ref 留在本组件：跨组件传递 ref 会让 React 误判「渲染期访问 ref」
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <section className="mt-5">
      <h3 className={SECTION_TITLE_CLASS}>数据备份</h3>
      <p className={SECTION_HINT_CLASS}>
        导出当前可见任务和今日选择。导入采用合并方式，不会删除备份中不存在的任务；同 ID
        任务以备份版本为准，写入前会自动下载当前数据备份。
      </p>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void settings.handleExport()}
          disabled={busy}
          className={ACTION_BUTTON_CLASS}
        >
          {exporting ? '导出中…' : '导出备份'}
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy}
          className={ACTION_BUTTON_CLASS}
        >
          {importing ? '导入中…' : '导入备份'}
        </button>
      </div>

      <button
        type="button"
        onClick={() => void settings.handleExportCalendar()}
        disabled={busy}
        className={`${ACTION_BUTTON_CLASS} mt-2 w-full`}
      >
        {calendarExporting ? '生成中…' : '导出到系统日历'}
      </button>
      <p className={SECTION_HINT_CLASS}>导入系统日历后，手机日历会自动提醒你</p>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const input = event.currentTarget;
          // 清空 value，允许连续选择同一个文件
          const file = input.files?.[0];
          input.value = '';
          void settings.importFile(file);
        }}
      />

      <p className={SECTION_HINT_CLASS}>单个文件不超过 10 MB · 全部在本机处理，不会上传文件</p>

      {report && (
        <p
          role="status"
          className={`mt-2 rounded-lg px-3 py-2 text-[11px] leading-relaxed ${
            report.skippedTasks + report.skippedSelections > 0
              ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
          }`}
        >
          {describeImportReport(report)}
        </p>
      )}
    </section>
  );
}
