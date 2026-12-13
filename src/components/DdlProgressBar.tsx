import type { DdlProgress } from '../utils/ddlProgress';
import { formatPublishDate, getRemainPercentText, getRemainText } from '../utils/ddlProgress';

interface DdlProgressBarProps {
  /**
   * 父组件算好的进度。
   * 传进来而不是在组件内部算：同一张卡片还要用 overdue 渲染徽标，
   * 各算一次等于对同一任务做两遍 dayjs 解析。
   */
  progress: DdlProgress;
  /** 是否在文案左侧显示「发布 X」（全部任务视图需要，今日视图不需要） */
  showPublish?: boolean;
  /** 传了才把「发布 X」做成可点：直接调整开始时间 */
  onAdjustStart?: () => void;
}

/**
 * DDL 进度条 + 剩余文案（共享组件）。
 * 「今日三件事」「待办候选」「全部任务」三处统一使用，保证显示完全一致。
 *
 * 已完成任务：整块不渲染——倒计时、进度条、红色逾期同时消失。
 * 完成状态由卡片上的灰色「已完成」徽标 + 灰化样式表达，避免重复信息。
 * 未完成任务颜色四态：逾期深红 / 紧急红 / 未开始灰 / 正常蓝。
 */
export function DdlProgressBar({
  progress: p,
  showPublish = false,
  onAdjustStart,
}: DdlProgressBarProps) {
  // 逻辑拦截：已完成 → 直接不渲染倒计时与进度条
  if (p.done) return null;

  // 文案颜色：逾期深红、紧急红、正常灰
  const textClass = p.overdue
    ? 'font-semibold text-rose-700 dark:text-rose-400'
    : p.urgent
      ? 'font-semibold text-rose-600 dark:text-rose-400'
      : 'text-slate-400 dark:text-slate-500';

  // 进度条颜色：逾期深红、紧急红、未开始灰、正常蓝
  const fillClass = p.overdue
    ? 'bg-rose-700'
    : p.urgent
      ? 'bg-rose-500'
      : p.notStarted
        ? 'bg-slate-300 dark:bg-slate-600'
        : 'bg-indigo-500';

  // 文案只算一次：既要渲染，也要给读屏软件当进度条的 accessible name
  const remainText = getRemainText(p);
  // 剩余百分比（剩 40%）：逾期/已完成/未开始时为空串，整块不渲染
  const remainPercentText = getRemainPercentText(p);

  const publishLabel = `发布 ${formatPublishDate(p.createdAt)}`;

  return (
    <span className="mt-1.5 block">
      <span className="flex items-center justify-between gap-2 text-[11px] leading-4">
        {showPublish &&
          (onAdjustStart ? (
            /* 补记场景的实际操作就是改开始时间，所以这里直接可点，而不是让用户去编辑表单里翻 */
            <button
              type="button"
              onClick={onAdjustStart}
              aria-label={`${publishLabel}，点击调整开始时间`}
              title="调整开始时间"
              className="shrink-0 rounded text-slate-400 underline decoration-dotted underline-offset-2 transition hover:text-indigo-500 dark:text-slate-500 dark:hover:text-indigo-400"
            >
              {publishLabel}
            </button>
          ) : (
            <span className="shrink-0 text-slate-400 dark:text-slate-500">{publishLabel}</span>
          ))}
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
