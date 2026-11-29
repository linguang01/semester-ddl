import dayjs from 'dayjs';
import { ACTION_BUTTON_CLASS, SECTION_HINT_CLASS, SECTION_TITLE_CLASS } from './constants';
import type { SettingsController } from './useSettingsSheet';

// 已知的「不可靠地址」：EdgeOne 24 小时预览链接（过期 401）、Vercel 默认域名（大陆无法直连）
const SITE_ORIGIN = window.location.origin;
const TEMP_HOSTNAME_PATTERN = /(^|\.)edgeone\.dev$|(^|\.)vercel\.app$/i;
const IS_TEMP_ORIGIN = TEMP_HOSTNAME_PATTERN.test(new URL(SITE_ORIGIN).hostname);

interface UpdateSectionProps {
  settings: SettingsController;
}

/** 版本与更新：版本信息、自动更新说明、手动检查更新 */
export function UpdateSection({ settings }: UpdateSectionProps) {
  return (
    <section className="mt-5">
      <h3 className={SECTION_TITLE_CLASS}>版本与更新</h3>
      <p className={SECTION_HINT_CLASS}>
        当前版本 v{__APP_VERSION__} · {__BUILD_GIT_HASH__}，构建于{' '}
        {dayjs(__BUILD_TIME__).format('YYYY年M月D日 HH:mm')}。
      </p>
      <p className={SECTION_HINT_CLASS}>
        应用会在打开、切回前台、网络恢复时自动检查更新，页面开着时每小时也会检查一次；发现新版本后会在没有未保存内容时自动刷新。
      </p>
      <p className="mt-1.5 text-[11px] leading-relaxed break-all text-slate-400 dark:text-slate-500">
        当前访问地址：{SITE_ORIGIN}
      </p>
      {IS_TEMP_ORIGIN && (
        <p className="mt-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
          当前是临时预览地址（24
          小时后失效）或国内无法稳定直连的地址，装在主屏幕的应用会随之失效。请改用部署平台的固定生产域名打开，并重新「添加到主屏幕」一次。
        </p>
      )}

      <button
        type="button"
        onClick={() => void settings.handleCheckUpdate()}
        disabled={settings.checking}
        className={`${ACTION_BUTTON_CLASS} mt-2 w-full`}
      >
        {settings.checking ? '检查中…' : '检查更新'}
      </button>
    </section>
  );
}
