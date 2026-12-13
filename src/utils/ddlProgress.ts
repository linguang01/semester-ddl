import dayjs from 'dayjs';
import type { Task } from '../types';
import { isTaskDone } from './taskDisplay';

/** 旧数据缺 createdAt 时，兜底为「DDL 前 7 天」 */
export const FALLBACK_LEAD_DAYS = 7;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** 紧急阈值：剩余百分比 <= 18% 触发变红 */
const URGENT_PERCENT = 18;
/** 紧急阈值：剩余毫秒差 <= 24 小时触发变红（同时是「切小时」精准模式的切换点） */
const URGENT_REMAIN_MS = 24 * HOUR_MS;

export interface DdlProgress {
  /** 开始时间（发布 / 可得时间，ISO 字符串）；缺失时按兜底规则推算 */
  createdAt: string;
  /** 剩余自然日：DDL 当天 = 0，逾期为负数（日期相减口径） */
  remainDays: number;
  /** 总自然日：开始到 DDL 的自然日数（日期相减口径） */
  totalDays: number;
  /** 距开始还有几个自然日；仅在 notStarted 时有意义 */
  daysToStart: number;
  /** 剩余毫秒差，可为负（逾期） */
  remainMs: number;
  /** 总毫秒差 */
  totalMs: number;
  /** 剩余百分比 [0, 100]，用于紧急判断 */
  remainPercent: number;
  /** 已消耗百分比（进度条宽度）[0, 100]；已完成恒为 100 */
  percent: number;
  /** 是否已完成（已完成时不再计算逾期/紧急，文案改为「已完成」） */
  done: boolean;
  /** 是否已过 DDL 时刻（未完成的任务才可能为 true） */
  overdue: boolean;
  /** 是否尚未到开始时间（提前登记的未来任务）：此时窗口一天都还没开始计 */
  notStarted: boolean;
  /** 是否紧急（红）：未完成、未逾期、已开始且（剩余 ≤18% 或 ≤24h） */
  urgent: boolean;
}

/** 把数值夹在 [min, max] 区间，防止越界 */
function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** 兜底开始时间：DDL 前 7 天。旧数据与脏数据（开始晚于 DDL）统一走这一口径。 */
export function fallbackStartAt(deadline: string): string {
  return dayjs(deadline).subtract(FALLBACK_LEAD_DAYS, 'day').toISOString();
}

/** 解析开始时间：缺失/非法时用 DDL - 7 天兜底，兼容旧数据 */
export function resolveCreatedAt(task: Task): string {
  if (task.createdAt && dayjs(task.createdAt).isValid()) {
    return task.createdAt;
  }
  return fallbackStartAt(task.deadline);
}

/** 发布：MM月DD日 */
export function formatPublishDate(iso: string): string {
  return dayjs(iso).format('M月D日');
}

/**
 * 剩余文案（智能切换，按优先级）：
 * 0. 已完成 →「已完成」（拦截掉所有倒计时/逾期文案）
 * 1. 未到开始时间 →「N 天后开始 / 共 Y 天」（提前登记的未来任务，窗口还没开始）
 * 2. 逾期（remainMs < 0）：
 *    - 逾期 < 24h  →「已逾期 Z 小时」（毫秒差 ceil）
 *    - 逾期 >= 24h →「已逾期 X 天」（自然日口径）
 * 3. 精准模式（未逾期且毫秒差 <= 24h）→「还剩 Z 小时」（毫秒差 ceil）
 * 4. 默认 →「还剩 X 天 / 共 Y 天」（自然日口径）
 *
 * 注意：天/小时切换一律以「毫秒差」判断，但天数数值用「自然日」口径，
 * 避免 Math.ceil(毫秒差/天) 把「剩 1 天零 1 小时」向上取整成 2 天。
 */
export function getRemainText(p: DdlProgress): string {
  if (p.done) return '已完成';

  if (p.notStarted) {
    const totalDays = Math.max(1, p.totalDays); // 兜底避免「共 0 天」
    return p.daysToStart <= 0
      ? `今天开始 / 共 ${totalDays} 天`
      : `${p.daysToStart} 天后开始 / 共 ${totalDays} 天`;
  }

  if (p.overdue) {
    const over = -p.remainMs;
    if (over < DAY_MS) {
      return `已逾期 ${Math.ceil(over / HOUR_MS)} 小时`;
    }
    return `已逾期 ${Math.abs(p.remainDays)} 天`;
  }

  if (p.remainMs <= URGENT_REMAIN_MS) {
    return `还剩 ${Math.ceil(p.remainMs / HOUR_MS)} 小时`;
  }

  const totalDays = Math.max(1, p.totalDays); // 兜底避免「共 0 天」
  return `还剩 ${p.remainDays} 天 / 共 ${totalDays} 天`;
}

/**
 * 剩余百分比文案（进度条右侧小字）：`剩 40%`
 *
 * 口径：
 * - 已完成 / 已逾期 / 未到开始时间 → 返回空串。此时文案已经在说「已完成」「已逾期 X 天」
 *   或「N 天后开始」，再挂一个「剩 0%」「剩 100%」纯属噪音，也容易被误读成进度异常。
 * - 向上取整：剩 0.4% 显示「剩 1%」。宁可显示「还有一点」，
 *   也不要出现「明明没到点却显示 0%」的误导。
 */
export function getRemainPercentText(p: DdlProgress): string {
  if (p.done || p.overdue || p.notStarted) return '';
  return `剩 ${Math.ceil(p.remainPercent)}%`;
}

/**
 * 计算开始时间 + 剩余天数 + 进度百分比。
 *
 * 口径统一（关键）：
 * - 计时起点是任务自己的开始时间（createdAt），不是「此刻」。补记几天前发布的任务、
 *   或提前登记未来才发布的任务时，改开始时间即可让总时长与剩余百分比回到真实值。
 * - 已完成优先拦截：done 的任务不判逾期/紧急，percent 恒为 100。
 * - 未到开始时间（now < 开始时间）：窗口一天都还没开始，percent = 0、remainPercent = 100，
 *   并且不算紧急。
 * - 「天」用自然日口径：两个时刻各自对齐到本地当天 00:00 后求整日差，
 *   消除时分秒、夏令时、浮点误差造成的 ±1 天偏差。
 * - 「切小时 / 紧急」用毫秒差口径：remainMs <= 24h 时强制切到小时精度。
 * - 进度条宽度 = 已消耗占比 = (now - 开始) / (DDL - 开始)，
 *   连续量直接相除，clamp 到 [0, 100]；totalMs <= 0 时按 0 处理（除零防护）。
 */
export function calcDdlProgress(task: Task, now: Date = new Date()): DdlProgress {
  const createdAt = resolveCreatedAt(task);
  const createdAtMs = dayjs(createdAt).valueOf();
  const deadlineMs = dayjs(task.deadline).valueOf();
  const nowMs = now.getTime();

  // 自然日：各自对齐到本地 00:00 后求整日差
  const remainDays = dayjs(deadlineMs).startOf('day').diff(dayjs(nowMs).startOf('day'), 'day');
  const totalDays = dayjs(deadlineMs).startOf('day').diff(dayjs(createdAtMs).startOf('day'), 'day');
  const daysToStart = dayjs(createdAtMs).startOf('day').diff(dayjs(nowMs).startOf('day'), 'day');

  // 毫秒差：剩余可为负（逾期）
  const totalMs = deadlineMs - createdAtMs;
  const remainMs = deadlineMs - nowMs;

  // 逻辑拦截（关键）：已完成的任务不再计算倒计时/逾期/紧急，直接返回完成态，进度条 100%
  if (isTaskDone(task)) {
    return {
      createdAt,
      remainDays,
      totalDays,
      daysToStart,
      remainMs,
      totalMs,
      remainPercent: 100,
      percent: 100,
      done: true,
      overdue: false,
      notStarted: false,
      urgent: false,
    };
  }

  // 还没到开始时间：窗口尚未开始，已消耗恒为 0；remainMs 会大于 totalMs，clamp 会自动归位。
  // 仅当「开始 < DDL」时才算数：脏数据（开始晚于 DDL）不能显示成「N 天后开始」。
  const notStarted = totalMs > 0 && nowMs < createdAtMs;

  // 剩余百分比（连续量），clamp 到 [0, 100]
  let remainPercent = 100;
  if (totalMs > 0) {
    remainPercent = clamp((remainMs / totalMs) * 100, 0, 100);
  }

  // 进度条宽度 = 已消耗占比；totalMs <= 0（异常数据）按 0 处理，避免除零与「一上来拉满」
  let percent = 0;
  if (totalMs > 0) {
    percent = clamp(((totalMs - remainMs) / totalMs) * 100, 0, 100);
  }

  const overdue = remainMs < 0;
  // 紧急 = 已开始、未逾期 且（剩余百分比 ≤18% 或 剩余 ≤24h）
  const urgent =
    !overdue && !notStarted && (remainPercent <= URGENT_PERCENT || remainMs <= URGENT_REMAIN_MS);

  return {
    createdAt,
    remainDays,
    totalDays,
    daysToStart,
    remainMs,
    totalMs,
    remainPercent,
    percent,
    done: false,
    overdue,
    notStarted,
    urgent,
  };
}

/**
 * 任务是否还没开始（提前登记的未来任务）。
 * 「今日三件事」的自动挑选用它排除还没发布的任务：这类任务现在做不了，
 * 占用今天的三个名额只会把真正紧急的事挤出去。
 */
export function isTaskNotStarted(task: Task, now: Date = new Date()): boolean {
  return calcDdlProgress(task, now).notStarted;
}
