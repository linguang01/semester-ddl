import dayjs, { type Dayjs } from 'dayjs';
import type { Task, TaskType } from '../types';
import { resolveCreatedAt } from './ddlProgress';
import { TASK_TYPES, isTaskDone } from './taskDisplay';

/** 保留 1 位小数，避免 0.1 + 0.2 之类的浮点噪声 */
function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * 完成任务的时间戳（毫秒）；未完成、缺 completedAt、时间非法时返回 null。
 * 三张统计图共用这一道入口，避免各写一遍「status === 'done' && completedAt」。
 */
function completedAtMs(task: Task): number | null {
  // 统一口径：旧备份里可能只有 isCompleted 字段，直接用 status 判断会漏统计
  if (!isTaskDone(task) || !task.completedAt) return null;
  const parsed = dayjs(task.completedAt);
  return parsed.isValid() ? parsed.valueOf() : null;
}

export interface DayCount {
  /** 形如 10/28 */
  label: string;
  count: number;
}

/**
 * 近 7 天（含今天）每天完成的任务数量。
 * 按 completedAt 落到本地自然日统计；未完成或缺 completedAt 的任务不计入。
 */
export function completedLast7Days(tasks: Task[], now: Dayjs = dayjs()): DayCount[] {
  const start = now.startOf('day').subtract(6, 'day');

  const days: DayCount[] = [];
  for (let i = 0; i < 7; i++) {
    days.push({ label: start.add(i, 'day').format('M/D'), count: 0 });
  }

  for (const task of tasks) {
    const ms = completedAtMs(task);
    if (ms === null) continue;
    const index = dayjs(ms).startOf('day').diff(start, 'day');
    if (index >= 0 && index < 7) {
      days[index].count += 1;
    }
  }

  return days;
}

export interface TypeCount {
  type: TaskType;
  count: number;
}

/** 各类任务占比：统计全部任务（含待办与已完成） */
export function typeDistribution(tasks: Task[]): TypeCount[] {
  const counts: Record<TaskType, number> = { homework: 0, exam: 0, club: 0, other: 0 };
  for (const task of tasks) {
    // 类型可来自云端旧行或手改的备份，可能不是合法枚举值；
    // 直接 counts[task.type] += 1 会凭空造出一个 undefined 计数，饼图拿到 NaN 后直接不渲染。
    const type = (TASK_TYPES as readonly string[]).includes(task.type) ? task.type : 'other';
    counts[type] += 1;
  }
  return (Object.keys(counts) as TaskType[]).map((type) => ({ type, count: counts[type] }));
}

export interface WeekHours {
  /** 周一到周日 */
  labels: string[];
  estimated: number[];
  actual: number[];
  totalEstimated: number;
  totalActual: number;
  /** 本周已完成任务数（耗时统计的对象） */
  doneCount: number;
}

const WEEKDAY_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

/**
 * 本周（周一到周日）已完成任务的「预计耗时 vs 实际耗时」。
 * 按 completedAt 分日汇总；actualHours 未填按 0 计。
 */
export function hoursThisWeek(tasks: Task[], now: Dayjs = dayjs()): WeekHours {
  // dayjs 的 day()：周日 = 0，周一 = 1；换算出本周一
  const weekStart = now.startOf('day').subtract((now.day() + 6) % 7, 'day');

  const estimated = Array.from({ length: 7 }, () => 0);
  const actual = Array.from({ length: 7 }, () => 0);
  let doneCount = 0;

  for (const task of tasks) {
    const ms = completedAtMs(task);
    if (ms === null) continue;
    const index = dayjs(ms).startOf('day').diff(weekStart, 'day');
    if (index < 0 || index > 6) continue;
    estimated[index] += task.estimatedHours;
    actual[index] += task.actualHours ?? 0;
    doneCount += 1;
  }

  return {
    labels: WEEKDAY_LABELS,
    estimated: estimated.map(round1),
    actual: actual.map(round1),
    totalEstimated: round1(estimated.reduce((sum, v) => sum + v, 0)),
    totalActual: round1(actual.reduce((sum, v) => sum + v, 0)),
    doneCount,
  };
}

export interface CycleStats {
  /** 计入统计的已完成任务数（本周完成，且开始时间可用） */
  count: number;
  /** 平均处理周期（天，保留 1 位小数）；无数据时为 0 */
  avgDays: number;
}

const HOURS_PER_DAY = 24;

/**
 * 本周已完成任务的「处理周期」：开始时间 → 勾选完成 的天数。
 *
 * 口径要点：起点用任务自己的开始时间（可在卡片 / 表单里修正），
 * 所以补记几天前发布的任务同样会被算成「挂了 10 天才做完」，
 * 而不是「记录它的那天」。开始时间缺失的旧数据按 DDL 前 7 天兜底，与进度条同源。
 * 开始晚于完成（时钟漂移 / 脏数据）按 0 天计，避免负数把平均值拉低。
 */
export function completionCycleThisWeek(tasks: Task[], now: Dayjs = dayjs()): CycleStats {
  const weekStart = now.startOf('day').subtract((now.day() + 6) % 7, 'day');
  let count = 0;
  let totalHours = 0;

  for (const task of tasks) {
    const ms = completedAtMs(task);
    if (ms === null) continue;
    const index = dayjs(ms).startOf('day').diff(weekStart, 'day');
    if (index < 0 || index > 6) continue;

    const startMs = dayjs(resolveCreatedAt(task)).valueOf();
    if (!Number.isFinite(startMs)) continue;

    totalHours += Math.max(0, (ms - startMs) / (60 * 60 * 1000));
    count += 1;
  }

  return {
    count,
    avgDays: count > 0 ? round1(totalHours / HOURS_PER_DAY / count) : 0,
  };
}
