import { describe, expect, it } from 'vitest';
import { calcDdlProgress, getRemainPercentText, getRemainText } from '../ddlProgress';
import type { Task } from '../../types';

const NOW = new Date('2026-11-04T12:00:00+08:00');

function makeTask(overrides: Partial<Task> & Pick<Task, 'id' | 'title'>): Task {
  return {
    type: 'homework',
    course: '',
    deadline: '2026-11-10T23:59:00+08:00',
    estimatedHours: 2,
    priority: 'medium',
    status: 'todo',
    createdAt: '2026-11-01T00:00:00+08:00',
    updatedAt: '2026-11-01T00:00:00+08:00',
    ...overrides,
  };
}

describe('calcDdlProgress', () => {
  it('已完成任务不再判逾期/紧急，进度恒为 100%', () => {
    const task = makeTask({
      id: 'done',
      title: '已交的作业',
      status: 'done',
      deadline: '2026-11-01T00:00:00+08:00',
      completedAt: '2026-10-31T20:00:00+08:00',
    });

    const p = calcDdlProgress(task, NOW);
    expect(p.done).toBe(true);
    expect(p.overdue).toBe(false);
    expect(p.urgent).toBe(false);
    expect(p.percent).toBe(100);
    expect(getRemainText(p)).toBe('已完成');
  });

  it('逾期不足 24 小时按小时展示', () => {
    const task = makeTask({ id: 'late', title: '晚交', deadline: '2026-11-04T09:00:00+08:00' });
    const p = calcDdlProgress(task, NOW);

    expect(p.overdue).toBe(true);
    expect(getRemainText(p)).toBe('已逾期 3 小时');
  });

  it('剩余不足 24 小时切到小时精度', () => {
    const task = makeTask({ id: 'soon', title: '快到了', deadline: '2026-11-04T17:00:00+08:00' });
    const p = calcDdlProgress(task, NOW);

    expect(p.urgent).toBe(true);
    expect(getRemainText(p)).toBe('还剩 5 小时');
  });

  it('剩余超过一天时用自然日口径，避免向上取整多算一天', () => {
    // 距 11-06 23:59 还有 2 天 11 小时 59 分，自然日应为 2 天
    const task = makeTask({ id: 'days', title: '还有几天', deadline: '2026-11-06T23:59:00+08:00' });
    const p = calcDdlProgress(task, NOW);

    expect(p.remainDays).toBe(2);
    // 11-01 到 11-06 共 5 个自然日
    expect(getRemainText(p)).toBe('还剩 2 天 / 共 5 天');
  });

  it('DDL 早于创建时间（异常数据）不会出现负数进度或除零', () => {
    const task = makeTask({
      id: 'weird',
      title: '时间反了',
      createdAt: '2026-11-10T00:00:00+08:00',
      deadline: '2026-11-05T00:00:00+08:00',
    });

    const p = calcDdlProgress(task, NOW);
    expect(p.percent).toBe(0);
    expect(p.notStarted).toBe(false);
    expect(Number.isFinite(p.remainPercent)).toBe(true);
  });

  it('补记几天前发布的任务：总时长按真实开始时间计算', () => {
    // 10-30 就已发布，今天才记下来：总窗口 11 天，而不是 6 天
    const task = makeTask({
      id: 'backfill',
      title: '补记的作业',
      createdAt: '2026-10-30T00:00:00+08:00',
    });

    const p = calcDdlProgress(task, NOW);
    expect(p.totalDays).toBe(11);
    expect(getRemainText(p)).toBe('还剩 6 天 / 共 11 天');
    // 已消耗 5/11 左右 → 剩余约 54%
    expect(p.remainPercent).toBeGreaterThan(50);
    expect(p.remainPercent).toBeLessThan(60);
  });

  it('开始时间还没到：显示未开始，进度为 0 且不算紧急', () => {
    const task = makeTask({
      id: 'future',
      title: '下周才发布',
      createdAt: '2026-11-08T09:00:00+08:00',
      deadline: '2026-11-10T23:59:00+08:00',
    });

    const p = calcDdlProgress(task, NOW);
    expect(p.notStarted).toBe(true);
    expect(p.percent).toBe(0);
    expect(p.remainPercent).toBe(100);
    expect(p.urgent).toBe(false);
    expect(p.overdue).toBe(false);
    expect(getRemainText(p)).toBe('4 天后开始 / 共 2 天');
    expect(getRemainPercentText(p)).toBe('');
  });
});

describe('getRemainPercentText', () => {
  it('正常任务显示剩余百分比并向上取整', () => {
    // 剩余 561540000ms / 总 863940000ms ≈ 64.9975% → 剩 65%
    const task = makeTask({ id: 'pct', title: '百分比' });
    const p = calcDdlProgress(task, NOW);

    expect(getRemainPercentText(p)).toBe('剩 65%');
  });

  it('已完成 / 已逾期不显示百分比（避免与文案重复）', () => {
    const doneTask = makeTask({ id: 'd', title: '已完成', status: 'done' });
    expect(getRemainPercentText(calcDdlProgress(doneTask, NOW))).toBe('');

    const lateTask = makeTask({ id: 'l', title: '逾期', deadline: '2026-11-04T09:00:00+08:00' });
    expect(getRemainPercentText(calcDdlProgress(lateTask, NOW))).toBe('');
  });
});
