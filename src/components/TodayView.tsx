import { memo, useMemo } from 'react';
import dayjs from 'dayjs';
import { MAX_DAILY_TASKS } from '../hooks/useDailySelection';
import { useNow } from '../hooks/useNow';
import type { Task } from '../types';
import {
  PRIORITY_DOT,
  PRIORITY_LABEL,
  TYPE_LABEL,
  TYPE_STYLE,
  formatDeadline,
  isTaskDone,
  subTaskProgress,
} from '../utils/taskDisplay';
import { CheckIcon, PlayIcon, StarIcon, WandIcon, XIcon } from './icons';
import { calcDdlProgress } from '../utils/ddlProgress';
import { DdlProgressBar } from './DdlProgressBar';
import { SubTaskRing } from './SubTaskRing';

interface TodayViewProps {
  date: string;
  /** 已按 deadline 升序 */
  tasks: Task[];
  taskIds: string[];
  onAdd: (task: Task) => void;
  onRemove: (task: Task) => void;
  /** 勾选完成 / 取消完成：最常用的动作，不该逼用户切到「全部」页去做 */
  onToggle: (task: Task) => void;
  /** 一键生成今日三件事 */
  onAutoSelect: () => void;
  /** 开始专注某个任务 */
  onStartFocus: (task: Task) => void;
  /** 打开子任务勾选弹窗 */
  onOpenSubtasks: (task: Task) => void;
}

/**
 * 判断某任务是否为「今天内必须完成」的 DDL。
 * 基准必须用传入的 date（App 跨天会更新），不能直接取 dayjs()，
 * 否则页面跨过午夜后星标会与「今天」标题对不上。
 */
function isSameDay(deadline: string, dateKey: string): boolean {
  return dayjs(deadline).isSame(dayjs(dateKey), 'day');
}

export const TodayView = memo(function TodayView({
  date,
  tasks,
  taskIds,
  onAdd,
  onRemove,
  onToggle,
  onAutoSelect,
  onStartFocus,
  onOpenSubtasks,
}: TodayViewProps) {
  // 每 60s 刷新「当前时间」，驱动进度条与剩余文案随时间更新
  const now = useNow();

  const taskById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);
  const validTaskIds = useMemo(
    () => Array.from(new Set(taskIds.filter((id) => taskById.has(id)))),
    [taskById, taskIds],
  );
  const selectedTasks = useMemo(
    () => validTaskIds.flatMap((id) => taskById.get(id) ?? []),
    [taskById, validTaskIds],
  );

  const { candidates: sortedCandidates, todayDdlCount } = useMemo(() => {
    const selected = new Set(validTaskIds);
    const nextCandidates: Task[] = [];
    let ddlCount = 0;

    for (const task of tasks) {
      if (isTaskDone(task)) continue;
      if (isSameDay(task.deadline, date)) ddlCount += 1;
      if (!selected.has(task.id)) nextCandidates.push(task);
    }

    nextCandidates.sort((a, b) => dayjs(a.deadline).valueOf() - dayjs(b.deadline).valueOf());
    return { candidates: nextCandidates, todayDdlCount: ddlCount };
  }, [date, tasks, validTaskIds]);

  // 特殊日：今天内必须完成的待办达到阈值（>= 3 件）时，给候选里的“今日 DDL”加星标
  const isSpecialDay = todayDdlCount >= 3;
  const full = validTaskIds.length >= MAX_DAILY_TASKS;
  // 今日三件事全部勾完：给一个收尾反馈，而不是继续显示「名额已满」的催促文案
  const allDone =
    selectedTasks.length > 0 &&
    selectedTasks.length === MAX_DAILY_TASKS &&
    selectedTasks.every(isTaskDone);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                今日三件事
              </h2>
              <button
                type="button"
                onClick={onAutoSelect}
                aria-label="一键生成今日三件事"
                title="一键生成今日三件事"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-indigo-500 transition hover:bg-indigo-50 active:scale-95 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
              >
                <WandIcon className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {dayjs(date).format('M月D日 ddd')} · 只挑最重要的 {MAX_DAILY_TASKS} 件
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
              full
                ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300'
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            {validTaskIds.length}/{MAX_DAILY_TASKS}
          </span>
        </div>

        <ol aria-label="今日三件事" className="mt-3 space-y-2">
          {Array.from({ length: MAX_DAILY_TASKS }).map((_, index) => {
            const task = selectedTasks[index];
            // 进度在这里算好再传下去：同一张卡片后续若还要用（徽标/文案），不必重复解析
            const progress = task ? calcDdlProgress(task, now) : null;

            return (
              <li
                key={index}
                className={`flex min-h-[56px] items-center gap-2 rounded-xl border px-3 py-2 transition-opacity ${
                  task
                    ? isTaskDone(task)
                      ? 'border-slate-200 bg-slate-50 opacity-50 hover:opacity-90 dark:border-slate-800 dark:bg-slate-900/60'
                      : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/60'
                    : 'border-dashed border-slate-200 bg-white dark:border-slate-800 dark:bg-transparent'
                }`}
              >
                {task ? (
                  /* 有任务时，序号位置让给勾选框：完成是这里最高频的动作 */
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isTaskDone(task)}
                    aria-label={`${isTaskDone(task) ? '恢复待办' : '标记完成'}：${task.title}`}
                    onClick={() => onToggle(task)}
                    className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition active:scale-95"
                  >
                    <span
                      className={`flex h-[22px] w-[22px] items-center justify-center rounded-md border-2 transition ${
                        isTaskDone(task)
                          ? 'border-emerald-500 bg-emerald-500'
                          : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                      }`}
                    >
                      {isTaskDone(task) && <CheckIcon className="h-3.5 w-3.5 text-white" />}
                    </span>
                  </button>
                ) : (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-slate-400 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-500 dark:ring-slate-700">
                    {index + 1}
                  </span>
                )}

                {task ? (
                  <>
                    {/* 透明度统一由外层卡片 li 控制，这里不再叠加，避免过淡看不清 */}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-medium ${
                          isTaskDone(task)
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            isTaskDone(task)
                              ? 'bg-slate-300 dark:bg-slate-600'
                              : PRIORITY_DOT[task.priority]
                          }`}
                        />
                        <span>{formatDeadline(task.deadline)}</span>
                        {isTaskDone(task) && (
                          /* 已完成：统一灰色，不再与红色逾期文案抢注意力 */
                          <span className="text-slate-500 dark:text-slate-400">已完成</span>
                        )}
                      </p>
                      {progress && <DdlProgressBar progress={progress} />}
                      {subTaskProgress(task).total > 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenSubtasks(task)}
                          className="mt-1 -ml-1 rounded-md px-1 py-0.5 text-left transition hover:bg-white dark:hover:bg-slate-900"
                        >
                          <SubTaskRing task={task} />
                        </button>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      {/* 仅未完成的任务可进入专注 */}
                      {!isTaskDone(task) && (
                        <button
                          type="button"
                          onClick={() => onStartFocus(task)}
                          aria-label={`开始专注：${task.title}`}
                          title="开始专注"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-indigo-500 transition hover:bg-indigo-50 active:scale-95 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
                        >
                          <PlayIcon className="h-5 w-5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemove(task)}
                        aria-label={`从今日移出：${task.title}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-900 dark:hover:text-slate-200"
                      >
                        <XIcon className="h-5 w-5" />
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="min-w-0 flex-1 text-xs text-slate-500 dark:text-slate-400">
                    还没选，从下面挑一件
                  </p>
                )}
              </li>
            );
          })}
        </ol>

        {validTaskIds.length === 0 && (
          <div className="mt-3 rounded-xl bg-indigo-50/70 px-3 py-3 text-center text-xs font-medium text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
            从待办里挑三件最重要的事
          </div>
        )}

        {allDone && (
          <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-3 text-center dark:bg-emerald-500/10">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              今天的 {MAX_DAILY_TASKS} 件都做完了
            </p>
            <p className="mt-0.5 text-xs text-emerald-600/80 dark:text-emerald-400/80">
              剩下的时间留给自己，别再往里塞新的了
            </p>
          </div>
        )}

        {full && !allDone && (
          <p className="mt-3 text-center text-xs text-amber-600 dark:text-amber-400">
            今日三件事最多选 3 个，做完再加
          </p>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-end justify-between px-1">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">待办候选</h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {sortedCandidates.length} 件
          </span>
        </div>

        {isSpecialDay && (
          <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            今天有 {todayDdlCount} 件 DDL 需在今天内完成，已用星标置顶。
          </p>
        )}

        {full && !allDone && sortedCandidates.length > 0 && (
          <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            名额已满：做完一件再选下一件。
          </p>
        )}

        {sortedCandidates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500">
            {tasks.length === 0
              ? '还没有事项，点下方 + 添加第一条 DDL'
              : '没有可添加的待办，先休息一下或新增事项'}
          </div>
        ) : (
          <ul aria-label="待办候选" className="space-y-2">
            {sortedCandidates.map((task) => {
              const showStar = isSpecialDay && isSameDay(task.deadline, date);
              const progress = calcDdlProgress(task, now);

              return (
                <li
                  key={task.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                      {showStar && (
                        <span
                          role="img"
                          aria-label="今天内必须完成"
                          title="今天内必须完成"
                          className="flex shrink-0 items-center"
                        >
                          <StarIcon className="h-4 w-4 text-amber-500" />
                        </span>
                      )}
                      <span className="truncate">{task.title}</span>
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs font-medium ${TYPE_STYLE[task.type]}`}
                      >
                        {TYPE_LABEL[task.type]}
                      </span>
                      <span className="flex items-center gap-1">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT[task.priority]}`}
                        />
                        {PRIORITY_LABEL[task.priority]}
                      </span>
                      <span className="tabular-nums">{formatDeadline(task.deadline)}</span>
                    </div>
                    <DdlProgressBar progress={progress} />
                    {subTaskProgress(task).total > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenSubtasks(task)}
                        className="mt-1 -ml-1 rounded-md px-1 py-0.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <SubTaskRing task={task} />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onAdd(task)}
                    className={`h-11 shrink-0 rounded-lg px-3 text-xs font-medium transition active:scale-[0.98] ${
                      full
                        ? 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                        : 'bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-900'
                    }`}
                  >
                    加入今日
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
});
