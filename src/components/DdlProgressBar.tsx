import type { Task } from '../types';
import {
  calcDdlProgress,
  formatPublishDate,
  getRemainPercentText,
  getRemainText,
} from '../utils/ddlProgress';

interface DdlProgressBarProps {
  task: Task;
  /** 驱动倒计时刷新的「当前时间」 */
  now: Date;
  /** 是否在文案左侧显示「发布 X」（全部任务视图需要，今日视图不需要） */
  showPublish?: boolean;
}

/**
 * DDL 进度条 + 剩余文案（共享组件）。
 * 「今日三件事」「待办候选」「全部任务」三处统一使用，保证显示完全一致。
 *
 * 已完成任务：整块不渲染——倒计时、进度条、红色逾期同时消失。
 * 完成状态由卡片上的灰色「已完成」徽标 + 灰化样式表达，避免重复信息。
 * 未完成任务颜色三态：逾期深红 / 紧急红 / 正常蓝。
 */
export function DdlProgressBar({ task, now, showPublish = false }: DdlProgressBarProps) {
  const p = calcDdlProgress(task, now);

  // 逻辑拦截：已完成 → 直接不渲染倒计时与进度条
  if (p.done) return null;

  // 文案颜色：逾期深红、紧急红、正常灰
  const textClass = p.overdue
    ? 'font-semibold text-rose-700 dark:text-rose-400'
    : p.urgent
      ? 'font-semibold text-rose-600 dark:text-rose-400'
      : 'text-slate-400 dark:text-slate-500';

  // 进度条颜色：逾期深红、紧急红、正常蓝
  const fillClass = p.overdue ? 'bg-rose-700' : p.urgent ? 'bg-rose-500' : 'bg-indigo-500';

  // 文案只算一次：既要渲染，也要给读屏软件当进度条的 accessible name
  const remainText = getRemainText(p);
  // 剩余百分比（剩 40%）：逾期/已完成时为空串，整块不渲染
  const remainPercentText = getRemainPercentText(p);

  return (
    <span className="mt-1.5 block">
      <span className="flex items-center justify-between gap-2 text-[11px] leading-4">
        {showPublish && (
          <span className="shrink-0 text-slate-400 dark:text-slate-500">
            发布 {formatPublishDate(p.createdAt)}
          </span>
        )}
        <span className={`ml-auto shrink-0 tabular-nums ${textClass}`}>{remainText}</span>
        {remainPercentText && (
          <span className={`shrink-0 tabular-nums opacity-75 ${textClass}`}>
            {remainPercentText}
          </span>
        )}
      </span>
      <span
        role="progressbar"
        aria-label={`DDL 进度：${remainText}${remainPercentText ? `，${remainPercentText}` : ''}`}
        aria-valuenow={Math.round(p.percent)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-0.5 block h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
      >
        <span
          className={`block h-full rounded-full transition-[width] duration-500 ease-out ${fillClass}`}
          style={{ width: `${p.percent}%` }}
        />
      </span>
    </span>
  );
}
