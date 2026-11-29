import { ACTION_BUTTON_CLASS, SECTION_HINT_CLASS, SECTION_TITLE_CLASS } from './constants';
import type { SettingsController } from './useSettingsSheet';

interface GistBackupSectionProps {
  settings: SettingsController;
}

/** 云备份（GitHub Gist）：Token 上传 / 按 Gist ID 拉回覆盖 */
export function GistBackupSection({ settings }: GistBackupSectionProps) {
  const { gistToken, gistId, gistBusy, gistInfo } = settings;

  return (
    <section className="mt-5">
      <h3 className={SECTION_TITLE_CLASS}>云备份（GitHub Gist）</h3>
      <p className={SECTION_HINT_CLASS}>
        用 GitHub Personal Access Token 把可见任务备份到私有 Gist；换设备时按 Gist ID
        拉回并覆盖本地。备份中不存在的本地任务会被标记删除，并同步到已登录账号。
      </p>

      <label className="mt-2 block">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Personal Access Token
        </span>
        <input
          type="password"
          value={gistToken}
          onChange={(event) => settings.setGistToken(event.target.value)}
          placeholder="ghp_… 或 github_pat_…"
          autoComplete="off"
          spellCheck={false}
          className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-indigo-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        />
      </label>
      <p className={SECTION_HINT_CLASS}>
        建议用「细粒度 Token」只授权 Gist 读写；Token 明文存本机，请勿共用账号。
      </p>

      <button
        type="button"
        onClick={() => void settings.handleGistUpload()}
        disabled={gistBusy !== null}
        className={`${ACTION_BUTTON_CLASS} mt-2 w-full`}
      >
        {gistBusy === 'upload' ? '上传中…' : '上传到私有 Gist'}
      </button>

      <div className="mt-2 flex gap-2">
        <input
          type="text"
          value={gistId}
          onChange={(event) => settings.setGistId(event.target.value)}
          placeholder="Gist ID"
          spellCheck={false}
          className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-indigo-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        />
        <button
          type="button"
          onClick={() => void settings.handleGistDownload()}
          disabled={gistBusy !== null}
          className="flex h-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
        >
          {gistBusy === 'download' ? '下载中…' : '从 Gist 下载'}
        </button>
      </div>

      {gistInfo && (
        <p className="mt-1.5 text-[11px] leading-relaxed break-all text-slate-400 dark:text-slate-500">
          已备份 Gist ID：{gistInfo.gistId}（
          <a
            href={gistInfo.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-500 underline"
          >
            查看
          </a>
          ）
        </p>
      )}
    </section>
  );
}
