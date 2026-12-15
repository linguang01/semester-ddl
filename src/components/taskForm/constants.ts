/** 表单输入框统一样式 */
export const INPUT_CLASS =
  'mt-1.5 h-12 w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:bg-slate-800 dark:focus:ring-indigo-500/20';

// 子任务输入框：不带顶部间距（供列表行内联使用），字号略小
export const SUB_INPUT_CLASS =
  'h-12 w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:bg-slate-800 dark:focus:ring-indigo-500/20';

export const CHIP_CLASS =
  'inline-flex items-center rounded-md bg-white px-2 py-1 text-slate-600 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700';

/** 日期条展示的天数：今天起 14 天，可横向滑动；更远的日期走「精确时间」输入框 */
export const DATE_RAIL_DAYS = 14;

/**
 * 截止时刻快捷芯片：16:30 上课前 / 23:59 当晚 / 08:00 次日上课前。
 * 时刻必须和日期分开选 —— 原来的「+N 天」把两者焊死在 16:30，
 * 想要「3 天后 23:59」反而比手输还慢。
 */
export const QUICK_TIME_OPTIONS = [
  { hour: 16, minute: 30 },
  { hour: 23, minute: 59 },
  { hour: 8, minute: 0 },
] as const;

/** 表单字段校验报错 */
export interface FormErrors {
  title?: string;
  deadline?: string;
  startAt?: string;
  hours?: string;
  actualHours?: string;
}
