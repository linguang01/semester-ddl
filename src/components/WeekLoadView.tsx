import { memo, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import type { Task } from '../types';
import { useNow } from '../hooks/useNow';
import { DATE_KEY_FORMAT } from '../utils/date';
import { maxLoadHours, startOfWeek, weekLoad } from '../utils/weekLoad';
import {
  PRIORITY_DOT,
  PRIORITY_LABEL,
  TYPE_LABEL,
  TYPE_STYLE,
  isOverdue,
  isTaskDone,
  subTaskProgress,
} from '../utils/taskDisplay';
import { CalendarIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon } from './icons';

/** 周标题：周一为一周第一天 */
const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

interface WeekLoadViewProps {
  tasks: Task[];
  /** 今天，格式 YYYY-MM-DD；跨午夜时由 App 更新 */
  today: string;
  onEdit: (task: Task) => void;
  onToggle: (task: Task) => void;
  onOpenSubtasks: (task: Task) => void;
  /** 点某天的「在这天新增」：带着这个日期打开新增表单 */
  onCreateOnDate: (dateKey: string) => void;
  /** 逾期事项的顺延入口 */
  onPostpone: (task: Task) => void;
}

/** 整数小时不带小数，避免「4.0 小时」这种冗余 */
function formatHours(hours: number): string {
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
}

/** 把 YYYY-MM-DD 解析成「M月D日 周X」 */
function formatDateLabel(key: string): string {
  const date = dayjs(key);
  return `${date.format('M月D日')} 周${WEEKDAY_LABELS[(date.day() + 6) % 7]}`;
}

/** 仅展示时刻 HH:mm */
function formatTime(iso: string): string {
  return dayjs(iso).format('HH:mm');
}

/**
 * 本周负荷：7 天柱状 + 选中日的事项列表。
 *
 * 为什么换掉月历：学期 DDL 的跨度基本在 1~14 天，月历的颗粒度太粗
 * （格子里只有一个圆点），而且只能看不能建。周视图同时回答三个问题：
 * 这周哪天有空、哪天最重、往某天加一件。
 */
export const WeekLoadView = memo(function WeekLoadView({
  tasks,
  today,
  onEdit,
  onToggle,
  onOpenSubtasks,
  onCreateOnDate,
  onPostpone,
}: WeekLoadViewProps) {
  const now = useNow();
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedKey, setSelectedKey] = useState(today);

  const weekStart = useMemo(
    () => startOfWeek(dayjs(today)).add(weekOffset, 'week'),
    [today, weekOffset],
  );
  const days = useMemo(() => weekLoad(tasks, weekStart), [tasks, weekStart]);
  const peak = useMemo(() => maxLoadHours(days), [days]);

  const weekCount = days.reduce((sum, day) => sum + day.count, 0);
  const weekHours = Math.round(days.reduce((sum, day) => sum + day.hours, 0) * 10) / 10;

  // 任务已按 deadline 升序，筛选后顺序自然保持
  const selectedTasks = useMemo(
    () => tasks.filter((task) => dayjs(task.deadline).format(DATE_KEY_FORMAT) === selectedKey),
    [tasks, selectedKey],
  );

  /** 翻周时把选中日落到新一周里「第一件有事的哪天」，没有事就落在周一 */
  const moveWeek = (delta: number) => {
    const nextOffset = weekOffset + delta;
    const nextDays = weekLoad(tasks, startOfWeek(dayjs(today)).add(nextOffset, 'week'));
    const withTasks = nextDays.find((day) => day.count + day.doneCount > 0);

    setWeekOffset(nextOffset);
    setSelectedKey(withTasks?.key ?? nextDays[0].key);
  };

  const goCurrentWeek = () => {
    setWeekOffset(0);
    setSelectedKey(today);
  };

  const rangeLabel = `${weekStart.format('M月D日')} - ${weekStart.add(6, 'day').format('M月D日')}`;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {/* 周导航 */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => moveWeek(-1)}
            aria-label="上一周"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 active:scale-95 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <ChevronLeftIcon className="h-5 w-5" />
          </button>

          <div className="text-center">
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {rangeLabel}
            </p>
            <button
              type="button"
              onClick={goCurrentWeek}
              className="mt-0.5 text-[11px] text-indigo-500 transition hover:text-indigo-600 dark:text-indigo-400"
            >
              回到本周
            </button>
          </div>

          <button
            type="button"
            onClick={() => moveWeek(1)}
            aria-label="下一周"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 active:scale-95 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <ChevronRightIcon className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1 text-center text-[11px] text-slate-400 dark:text-slate-500">
          {weekCount > 0
            ? `未完成 ${weekCount} 件 · 预计 ${formatHours(weekHours)} 小时`
            : '这周还没有待办'}
        </p>

        {/* 7 天负荷柱：高度 = 未完成事项预计耗时合计 */}
        <div className="mt-3 grid grid-cols-7 gap-1.5">
          {days.map((day) => {
            const selected = day.key === selectedKey;
            const isToday = day.key === today;
            // 未估算耗时的日子也要留一截柱子，否则「有 2 件但柱高为 0」像没任务
            const ratio = peak > 0 ? (day.hours / peak) * 100 : 0;
            const barHeight = day.count === 0 ? '3px' : `${Math.max(ratio, 10)}%`;
            const isPeak = peak > 0 && day.hours === peak;

            return (
              <button
                key={day.key}
                type="button"
                onClick={() => setSelectedKey(day.key)}
                aria-pressed={selected}
                aria-label={`${formatDateLabel(day.key)}，${day.count} 件事，预计 ${formatHours(day.hours)} 小时，点击查看当天事项`}
                className="flex flex-col items-center gap-1 rounded-xl py-1 transition hover:bg-slate-50 active:scale-[0.98] dark:hover:bg-slate-800/60"
              >
                <span
                  className={`text-[10px] leading-none tabular-nums ${
                    isPeak
                      ? 'font-semibold text-amber-600 dark:text-amber-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {day.count > 0 ? `${formatHours(day.hours)}h` : ''}
                </span>

                <span className="flex h-20 w-full items-end justify-center">
                  <span
                    className={`w-full max-w-[26px] rounded-md transition-[height] duration-300 ${
                      selected
                        ? 'bg-indigo-500'
                        : isToday
                          ? 'bg-indigo-300 dark:bg-indigo-400/70'
                          : day.count > 0
                            ? 'bg-indigo-200 dark:bg-indigo-500/30'
                            : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                    style={{ height: barHeight }}
                  />
                </span>

                <span className="text-[11px] leading-none text-slate-500 dark:text-slate-400">
                  周{WEEKDAY_LABELS[(dayjs(day.key).day() + 6) % 7]}
                </span>
                <span
                  className={`text-[10px] leading-none tabular-nums ${
                    selected
                      ? 'font-semibold text-indigo-600 dark:text-indigo-400'
                      : isToday
                        ? 'font-semibold text-slate-900 dark:text-slate-100'
                        : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {day.day}
                </span>
              </button>
            );
          })}
        </div>

        <p className="mt-3 border-t border-slate-100 pt-2 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
          柱高按未完成事项的预计耗时合计；已完成的不算压力。
        </p>
      </section>

      {/* 选中日的事项 */}
      <section>
        <div className="mb-2 flex items-end justify-between px-1">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            {formatDateLabel(selectedKey)}
            {selectedKey === today && (
              <span className="ml-1.5 text-[11px] font-normal text-indigo-500 dark:text-indigo-400">
                今天
              </span>
            )}
          </h3>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {selectedTasks.length} 件事
          </span>
        </div>

        {/* 点某天新建：月历只能看不能建，这里把入口直接放在选中日上。
            过去的日期不提供入口 —— 新增只接受未来 DDL，否则点进去必定被校验拦下。 */}
        {selectedKey >= today && (
          <button
            type="button"
            onClick={() => onCreateOnDate(selectedKey)}
            className="mb-2 flex h-11 w-full items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 text-xs font-medium text-slate-500 transition hover:border-indigo-400 hover:text-indigo-600 active:scale-[0.99] dark:border-slate-700 dark:text-slate-400 dark:hover:border-indigo-500 dark:hover:text-indigo-400"
          >
            <PlusIcon className="h-4 w-4" />
            在这天新增事项
          </button>
        )}

        {selectedTasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <CalendarIcon className="mx-auto h-6 w-6 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">当天没有 DDL</p>
          </div>
        ) : (
          <ul aria-label="当天任务" className="space-y-2">
            {selectedTasks.map((task) => {
              const done = isTaskDone(task);
              const overdue = isOverdue(task, now);
              const hasSubTasks = subTaskProgress(task).total > 0;

              return (
                <li
                  key={task.id}
                  className={`rounded-xl border p-3 shadow-sm transition-opacity ${
                    done
                      ? 'border-slate-200 bg-slate-50 opacity-50 hover:opacity-90 dark:border-slate-800 dark:bg-slate-900/60'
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
                          {done ? (
                            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                              已完成
                            </span>
                          ) : (
                            overdue && (
                              <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 text-[11px] font-medium text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
                                已逾期
                              </span>
                            )
                          )}
                        </span>

                        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${TYPE_STYLE[task.type]}`}
                          >
                            {TYPE_LABEL[task.type]}
                          </span>
                          <span className="tabular-nums">{formatTime(task.deadline)}</span>
                          <span className="flex items-center gap-1">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT[task.priority]}`}
                            />
                            {PRIORITY_LABEL[task.priority]}优先级
                          </span>
                          {task.course && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="max-w-[8rem] truncate">{task.course}</span>
                            </>
                          )}
                        </span>
                      </button>

                      {/* 逾期不是靠红色吓人，而是给一个动作 */}
                      {overdue && (
                        <button
                          type="button"
                          onClick={() => onPostpone(task)}
                          aria-label={`顺延「${task.title}」的截止时间`}
                          className="mt-1.5 inline-flex h-8 items-center rounded-lg bg-rose-100 px-2.5 text-[11px] font-medium text-rose-700 transition hover:bg-rose-200 active:scale-[0.98] dark:bg-rose-500/20 dark:text-rose-300 dark:hover:bg-rose-500/30"
                        >
                          顺延到…
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
});
