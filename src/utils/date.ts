import dayjs from 'dayjs';

export const DATE_KEY_FORMAT = 'YYYY-MM-DD';

/** datetime-local 输入框使用的格式 */
export const DATETIME_INPUT_FORMAT = 'YYYY-MM-DDTHH:mm';

/** 默认截止时刻：16:30（新增任务、快速解析的统一兜底时间） */
export const DEFAULT_DEADLINE_HOUR = 16;
export const DEFAULT_DEADLINE_MINUTE = 30;

/** 把某一天统一对齐到默认截止时刻 16:30:00.000 */
export function atDefaultDeadline(base: dayjs.Dayjs = dayjs()): dayjs.Dayjs {
  return base.hour(DEFAULT_DEADLINE_HOUR).minute(DEFAULT_DEADLINE_MINUTE).second(0).millisecond(0);
}

/** 把某一天（YYYY-MM-DD）对齐到指定时刻 */
export function deadlineOnDate(dateKey: string, hour: number, minute: number): dayjs.Dayjs {
  return dayjs(dateKey).hour(hour).minute(minute).second(0).millisecond(0);
}

/**
 * 指定日期 + 偏好时刻得到截止时间。
 *
 * 唯一要特殊处理的是「今天」：18:00 打开表单点「今天」时，默认的 16:30 已经过去，
 * 直接落库会被「DDL 必须是未来时间」拦住。这里先退到当天 23:59，仍不够就退到明天 16:30。
 * 其它日期（尤其是过去的日期）原样返回，交给表单校验明确报错，而不是偷偷改日子。
 */
export function deadlineForDate(
  dateKey: string,
  hour: number,
  minute: number,
  now: dayjs.Dayjs = dayjs(),
): dayjs.Dayjs {
  const target = deadlineOnDate(dateKey, hour, minute);
  if (target.isAfter(now)) return target;
  if (!dayjs(dateKey).isSame(now, 'day')) return target;

  const lateToday = deadlineOnDate(dateKey, 23, 59);
  return lateToday.isAfter(now) ? lateToday : atDefaultDeadline(now.add(1, 'day'));
}

/**
 * 新增任务的默认截止时间：今天 hour:minute；已过则顺延到明天同一时刻。
 * 时刻由「上次用过的截止时刻」传入：23:59 交作业的人不必每次重新改。
 */
export function defaultDeadlineAt(
  hour: number = DEFAULT_DEADLINE_HOUR,
  minute: number = DEFAULT_DEADLINE_MINUTE,
  now: dayjs.Dayjs = dayjs(),
): dayjs.Dayjs {
  const today = deadlineOnDate(now.format(DATE_KEY_FORMAT), hour, minute);
  return today.isAfter(now) ? today : today.add(1, 'day');
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** 本地时区的今天，格式 YYYY-MM-DD */
export function todayKey(): string {
  return dayjs().format(DATE_KEY_FORMAT);
}

/**
 * 校验是否为真实存在的 YYYY-MM-DD 日期。
 * 既检查格式，也检查 dayjs 解析后是否被「归一化」（排除 2026-02-30 之类的非法日期）。
 */
export function isDateKey(value: string): boolean {
  return DATE_KEY_PATTERN.test(value) && dayjs(value).format(DATE_KEY_FORMAT) === value;
}
