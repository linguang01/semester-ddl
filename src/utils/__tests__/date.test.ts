import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { DATETIME_INPUT_FORMAT, deadlineForDate, deadlineOnDate, defaultDeadlineAt } from '../date';

const fmt = (d: dayjs.Dayjs) => d.format(DATETIME_INPUT_FORMAT);

describe('defaultDeadlineAt：新增任务默认 DDL', () => {
  it('今天 16:30 未过 → 今天 16:30', () => {
    const now = dayjs('2026-11-06T09:00:00');
    expect(fmt(defaultDeadlineAt(16, 30, now))).toBe('2026-11-06T16:30');
  });

  it('今天 16:30 已过 → 顺延到明天 16:30（避免默认值即过去时间）', () => {
    const now = dayjs('2026-11-06T17:00:00');
    expect(fmt(defaultDeadlineAt(16, 30, now))).toBe('2026-11-07T16:30');
  });

  it('恰好 16:30 整 → 视为已过，顺延到明天', () => {
    const now = dayjs('2026-11-06T16:30:00');
    expect(fmt(defaultDeadlineAt(16, 30, now))).toBe('2026-11-07T16:30');
  });

  it('跨月 / 跨年正确顺延', () => {
    expect(fmt(defaultDeadlineAt(16, 30, dayjs('2026-12-31T20:00:00')))).toBe('2027-01-01T16:30');
    expect(fmt(defaultDeadlineAt(16, 30, dayjs('2026-11-30T23:59:00')))).toBe('2026-12-01T16:30');
  });

  it('沿用上次点过的时刻：23:59 的偏好同样按「已过顺延」处理', () => {
    expect(fmt(defaultDeadlineAt(23, 59, dayjs('2026-11-06T09:00:00')))).toBe('2026-11-06T23:59');
    expect(fmt(defaultDeadlineAt(23, 59, dayjs('2026-11-06T23:59:30')))).toBe('2026-11-07T23:59');
  });
});

describe('deadlineForDate：日期条点选日期', () => {
  it('未来日期原样返回，并套用偏好的时刻', () => {
    const now = dayjs('2026-11-06T09:00:00');
    expect(fmt(deadlineForDate('2026-11-09', 16, 30, now))).toBe('2026-11-09T16:30');
  });

  it('今天 + 已过的时刻 → 退到当天 23:59', () => {
    const now = dayjs('2026-11-06T18:00:00');
    expect(fmt(deadlineForDate('2026-11-06', 16, 30, now))).toBe('2026-11-06T23:59');
  });

  it('今天 23:59 也过了 → 退到明天 16:30', () => {
    const now = dayjs('2026-11-06T23:59:30');
    expect(fmt(deadlineForDate('2026-11-06', 16, 30, now))).toBe('2026-11-07T16:30');
  });

  it('过去的日期原样返回，交给表单校验报错，而不是偷偷改日子', () => {
    const now = dayjs('2026-11-06T09:00:00');
    expect(fmt(deadlineForDate('2026-11-01', 16, 30, now))).toBe('2026-11-01T16:30');
  });
});

describe('deadlineOnDate：日期 + 时刻对齐', () => {
  it('清零秒与毫秒，避免脏值进入进度计算', () => {
    const value = deadlineOnDate('2026-12-18', 23, 59);
    expect(fmt(value)).toBe('2026-12-18T23:59');
    expect(value.second()).toBe(0);
    expect(value.millisecond()).toBe(0);
  });
});
