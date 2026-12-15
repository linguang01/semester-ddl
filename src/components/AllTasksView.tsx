import { memo, useMemo, useState } from 'react';
import type { Task, TaskStatus, TaskType } from '../types';
import { useNow } from '../hooks/useNow';
import {
  PRIORITY_DOT,
  PRIORITY_LABEL,
  TASK_TYPES,
  TYPE_LABEL,
  TYPE_STYLE,
  formatDeadline,
  isTaskDone,
  subTaskProgress,
} from '../utils/taskDisplay';
import { calcDdlProgress } from '../utils/ddlProgress';
import { CheckIcon } from './icons';
import { DdlProgressBar } from './DdlProgressBar';
import { SubTaskRing } from './SubTaskRing';

type StatusFilter = 'all' | TaskStatus;
type TypeFilter = 'all' | TaskType;

const STATUS_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'todo', label: '未完成' },
  { value: 'done', label: '已完成' },
];

interface AllTasksViewProps {
  /** 已按 deadline 升序 */
  tasks: Task[];
  /** 今日三件事中的 taskId，用于显示「今日」标记 */
  todayIds: string[];
  onEdit: (task: Task) => void;
  onToggle: (task: Task) => void;
  /** 打开子任务勾选弹窗 */
  onOpenSubtasks: (task: Task) => void;
  /** 点卡片上的「发布 X」：快速调整开始时间 */
  onAdjustStart: (task: Task) => void;
  /** 逾期事项的顺延入口：给一个动作，而不是只标红 */
  onPostpone: (task: Task) => void;
}

export const AllTasksView = memo(function AllTasksView({
  tasks,
  todayIds,
  onEdit,
  onToggle,
  onOpenSubtasks,
  onAdjustStart,
  onPostpone,
}: AllTasksViewProps) {
  const [status, setStatus] = useState<StatusFilter>('all');
  const [type, setType] = useState<TypeFilter>('all');

  // 每 60s 刷新一次「当前时间」，驱动进度条与「还剩 X 天」随时间/跨天更新
  const now = useNow();

  // 不按完成状态重排：已完成事项留在原位（保持 deadline 升序），
  // 只靠「灰化 + 中划线」降低视觉权重，保留「我完成了」的成就感
  // 筛选口径统一走 isTaskDone：兼容旧备份里只有 isCompleted 字段的数据
  const filtered = useMemo(
    () =>
      tasks.filter((task) => {
        if (status !== 'all' && isTaskDone(task) !== (status === 'done')) return false;
        if (type !== 'all' && task.type !== type) return false;
        return true;
      }),
    [status, tasks, type],
  );
  const todayIdSet = useMemo(() => new Set(todayIds), [todayIds]);

  const resetFilters = () => {
    setStatus('all');
    setType('all');
  };

  return (
    <div className="space-y-4">
      <section className="space-y-2" aria-label="筛选">
        <div className="flex gap-2">
          {STATUS_OPTIONS.map((option) => {
            const active = status === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setStatus(option.value)}
                aria-pressed={active}
                className={`h-11 flex-1 rounded-xl text-xs font-medium transition ${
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

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setType('all')}
            aria-pressed={type === 'all'}
            className={`h-11 rounded-xl px-3 text-xs font-medium transition ${
              type === 'all'
                ? 'border border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-300'
                : 'border border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
            }`}
          >
            全部类型
          </button>
          {TASK_TYPES.map((item) => {
            const active = type === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setType(item)}
                aria-pressed={active}
                className={`h-11 rounded-xl px-3 text-xs font-medium transition ${
                  active
                    ? 'border border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'border border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                {TYPE_LABEL[item]}
              </button>
            );
          })}
        </div>

        <p className="px-1 pt-1 text-xs text-slate-500 dark:text-slate-400">
          点事项可编辑或删除；含子任务的事项点开可勾选进度
        </p>
      </section>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-500 dark:text-slate-400">没有符合筛选条件的事项</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-3 h-11 rounded-xl border border-slate-200 px-4 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60"
          >
            清除筛选
          </button>
        </div>
      ) : (
        <ul aria-label="事项列表" className="space-y-2">
          {filtered.map((task) => {
            const done = isTaskDone(task);
            // 进度只算一次：逾期徽标与进度条共用同一份结果，避免对同一任务解析两遍时间
            const progress = calcDdlProgress(task, now);
            const overdue = progress.overdue;
            const isToday = todayIdSet.has(task.id);
            const hasSubTasks = subTaskProgress(task).total > 0;

            return (
              <li
                key={task.id}
                className={`rounded-xl border p-3 shadow-sm transition-opacity duration-300 ${
                  done
                    ? /* 已完成：极淡灰底 + 整体 0.5 透明；hover 回 0.9，方便点回来取消勾选 */
                      'border-slate-200 bg-slate-50 opacity-50 hover:opacity-90 dark:border-slate-800 dark:bg-slate-900/60'
                    : overdue
                      ? 'border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex items-start gap-2">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={done}
                    aria-label={`${done ? '恢复待办' : '标记完成'}：${task.title}`}
                    onClick={() => onToggle(task)}
                    className="-mt-1.5 -ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  >
                    <span
                      className={`flex h-[22px] w-[22px] items-center justify-center rounded-md border-2 transition ${
                        done
                          ? 'border-emerald-500 bg-emerald-500'
                          : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                      }`}
                    >
                      {done && <CheckIcon className="h-3.5 w-3.5 text-white" />}
                    </span>
                  </button>

                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => (hasSubTasks ? onOpenSubtasks(task) : onEdit(task))}
                      className="w-full rounded-lg text-left"
                    >
                      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                        <span
                          className={`text-sm leading-5 font-medium break-words ${
                            done
                              ? 'text-slate-400 line-through dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </span>
                        {isToday && !done && (
                          <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                            今日
                          </span>
                        )}
                        {/* 状态徽标：已完成 → 灰色；未完成且过期 → 红色逾期 */}
                        {done ? (
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                            已完成
                          </span>
                        ) : (
                          overdue && (
                            <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 text-xs font-medium text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
                              已逾期
                            </span>
                          )
                        )}
                      </span>

                      <span
                        className={`mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${
                          done
                            ? 'text-slate-400/70 dark:text-slate-600'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <span
                          className={`rounded px-1.5 py-0.5 text-xs font-medium ${
                            done
                              ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                              : TYPE_STYLE[task.type]
                          }`}
                        >
                          {TYPE_LABEL[task.type]}
                        </span>
                        <span className="tabular-nums">{formatDeadline(task.deadline)}</span>
                      </span>

                      <span
                        className={`mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs ${
                          done
                            ? 'text-slate-300 dark:text-slate-600'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            done ? 'bg-slate-300 dark:bg-slate-600' : PRIORITY_DOT[task.priority]
                          }`}
                        />
                        <span>{PRIORITY_LABEL[task.priority]}优先级</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.estimatedHours}h</span>
                        {task.course && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="max-w-[8rem] truncate">{task.course}</span>
                          </>
                        )}
                      </span>
                    </button>

                    <DdlProgressBar
                      progress={progress}
                      showPublish
                      onAdjustStart={() => onAdjustStart(task)}
                    />

                    {/* 逾期：给下一步动作，而不是只靠红色催人 */}
                    {overdue && (
                      <button
                        type="button"
                        onClick={() => onPostpone(task)}
                        aria-label={`顺延「${task.title}」的截止时间`}
                        className="mt-1.5 inline-flex h-8 items-center rounded-lg bg-rose-100 px-2.5 text-xs font-medium text-rose-700 transition hover:bg-rose-200 active:scale-[0.98] dark:bg-rose-500/20 dark:text-rose-300 dark:hover:bg-rose-500/30"
                      >
                        顺延到…
                      </button>
                    )}

                    {hasSubTasks && (
                      <button
                        type="button"
                        onClick={() => onOpenSubtasks(task)}
                        className="mt-1.5 block rounded-md text-left transition hover:opacity-80"
                      >
                        <SubTaskRing task={task} />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});
