import dayjs, { type Dayjs } from 'dayjs';
import type { Task } from '../types';
import { isTaskDone } from './taskDisplay';

export interface DayLoad {
  /** 本地日期键 YYYY-MM-DD */
  key: string;
  /** 日号 1-31 */
  day: number;
  /** 未完成事项的预计耗时合计（小时，保留 1 位小数） */
  hours: number;
  /** 未完成事项件数 */
  count: number;
  /** 当天已完成件数：不计入负荷，只用于「这天还有几件已经做完」的说明 */
  doneCount: number;
}

/** 给定日期所在自然周的周一（本地时区，周一为一周第一天） */
export function startOfWeek(date: Dayjs): Dayjs {
  const daysSinceMonday = (date.day() + 6) % 7;
  return date.startOf('day').subtract(daysSinceMonday, 'day');
}

/**
 * 一周 7 天的负荷（周一 → 周日）。
 *
 * 口径：
 * - 只看未完成事项：已完成的 DDL 不再有压力，算进柱高会让「哪天真要爆」失真；
 * - 按 DDL 的本地日期落位，与日历、今日视图同一口径；
 * - 预计耗时 0 表示「未估算」，按 0 小时计，但件数照常统计，
 *   避免「这天有两件事、柱高却是 0」看起来像没任务。
 */
export function weekLoad(tasks: Task[], weekStart: Dayjs): DayLoad[] {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = weekStart.add(index, 'day');
    return {
      key: date.format('YYYY-MM-DD'),
      day: date.date(),
      hours: 0,
      count: 0,
      doneCount: 0,
    };
  });
  const indexByKey = new Map(days.map((day, index) => [day.key, index]));

  for (const task of tasks) {
    const deadline = dayjs(task.deadline);
    if (!deadline.isValid()) continue;

    const index = indexByKey.get(deadline.format('YYYY-MM-DD'));
    if (index === undefined) continue;

    const day = days[index];
    if (isTaskDone(task)) {
      day.doneCount += 1;
      continue;
    }

    day.count += 1;
    day.hours += task.estimatedHours > 0 ? task.estimatedHours : 0;
  }

  // 浮点累加会出现 1.2000000000000002，统一保留 1 位
  for (const day of days) {
    day.hours = Math.round(day.hours * 10) / 10;
  }

  return days;
}

/** 一周内的最大负荷（小时）；全为 0 时返回 0，供柱高归一化使用 */
export function maxLoadHours(days: DayLoad[]): number {
  return days.reduce((max, day) => (day.hours > max ? day.hours : max), 0);
}
