import { THEME_OPTIONS, type UseThemeResult } from '../../hooks/useTheme';
import { SECTION_HINT_CLASS, SECTION_TITLE_CLASS } from './constants';

const THEME_OPTION_CLASS = 'h-11 rounded-xl text-xs font-medium transition';

interface AppearanceSectionProps {
  theme: UseThemeResult;
}

/** 外观：浅色 / 深色 / 自动（按本地早晚时间切换） */
export function AppearanceSection({ theme }: AppearanceSectionProps) {
  return (
    <section className="mt-5">
      <h3 className={SECTION_TITLE_CLASS}>外观</h3>
      <div className="mt-1.5 grid grid-cols-3 gap-2">
        {THEME_OPTIONS.map((option) => {
          const active = theme.preference === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => theme.setPreference(option.value)}
              aria-pressed={active}
              className={`${THEME_OPTION_CLASS} ${
                active
                  ? 'bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-900'
                  : 'border border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <p className={SECTION_HINT_CLASS}>
        「自动」按本地时间切换：早上 6 点起浅色，晚上 6 点起深色。
      </p>
    </section>
  );
}
