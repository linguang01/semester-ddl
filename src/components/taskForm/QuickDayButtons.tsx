import { QUICK_DAY_OPTIONS, QUICK_BTN_CLASS } from './constants';

interface QuickDayButtonsProps {
  /** 当前 deadline 正好等于「今天 +N 天 16:30」的那个 N，用于高亮 */
  activeQuickDay: number | undefined;
  /** 上次用过的快捷天数（小圆点标记） */
  lastQuickDays: number | null;
  onPick: (days: number) => void;
}

/** 快捷截止时间按钮组：今天 +N 天的 16:30。新增页顶部与高级字段区共用。 */
export function QuickDayButtons({ activeQuickDay, lastQuickDays, onPick }: QuickDayButtonsProps) {
  return (
    <div className="mt-2 grid grid-cols-3 gap-2">
      {QUICK_DAY_OPTIONS.map((days) => {
        const active = activeQuickDay === days;
        return (
          <button
            key={days}
            type="button"
            onClick={() => onPick(days)}
            aria-pressed={active}
            aria-label={`截止时间设为今天加 ${days} 天的 16:30`}
            className={`${QUICK_BTN_CLASS} border ${
              active
                ? 'border-slate-900 bg-slate-900 text-white shadow-sm dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600'
            }`}
          >
            +{days}天
            {lastQuickDays === days && !active && (
              <span className="ml-1 text-[10px] text-indigo-500 dark:text-indigo-400">·</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
