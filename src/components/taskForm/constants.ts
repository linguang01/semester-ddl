/** 表单输入框统一样式 */
export const INPUT_CLASS =
  'mt-1.5 h-12 w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:bg-slate-800 dark:focus:ring-indigo-500/20';

// 子任务输入框：不带顶部间距（供列表行内联使用），字号略小
export const SUB_INPUT_CLASS =
  'h-12 w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:bg-slate-800 dark:focus:ring-indigo-500/20';

export const CHIP_CLASS =
  'inline-flex items-center rounded-md bg-white px-2 py-1 text-slate-600 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700';

/** 快捷天数按钮：今天 +N 天的 16:30 */
export const QUICK_DAY_OPTIONS = [1, 3, 7] as const;

/** 自定义天数允许范围（下限 1 天，避免落到「今天 16:30 已过」的过去时间） */
export const CUSTOM_DAYS_MIN = 1;
export const CUSTOM_DAYS_MAX = 365;

/** 快捷按钮 / 天数输入框的统一样式 */
export const QUICK_BTN_CLASS =
  'h-10 rounded-xl text-xs font-medium transition active:scale-[0.98] disabled:opacity-40';

export const DAYS_INPUT_CLASS =
  'h-10 w-full min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:bg-slate-800 dark:focus:ring-indigo-500/20';

/** 表单字段校验报错 */
export interface FormErrors {
  title?: string;
  deadline?: string;
  startAt?: string;
  hours?: string;
  actualHours?: string;
}
