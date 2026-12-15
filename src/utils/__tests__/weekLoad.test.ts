import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { maxLoadHours, startOfWeek, weekLoad } from '../weekLoad';
import type { Task } from '../../types';

function makeTask(overrides: Partial<Task> & Pick<Task, 'id' | 'title'>): Task {
  return {
    type: 'homework',
    course: '',
    deadline: '2026-11-05T23:59:00+08:00',
    estimatedHours: 2,
    priority: 'medium',
    status: 'todo',
    createdAt: '2026-11-01T00:00:00+08:00',
    updatedAt: '2026-11-01T00:00:00+08:00',
    ...overrides,
  };
}

/** 2026-11-02 是周一 */
const WEEK_START = dayjs('2026-11-02T00:00:00+08:00');

describe('startOfWeek', () => {
  it('周五归到本周一', () => {
    expect(startOfWeek(dayjs('2026-11-06T09:00:00+08:00')).format('YYYY-MM-DD')).toBe('2026-11-02');
  });

  it('周日归到上一个周一，而不是下一周', () => {
    expect(startOfWeek(dayjs('2026-11-08T23:00:00+08:00')).format('YYYY-MM-DD')).toBe('2026-11-02');
  });

  it('周一自己不动', () => {
    expect(startOfWeek(dayjs('2026-11-02T00:00:00+08:00')).format('YYYY-MM-DD')).toBe('2026-11-02');
  });
});

describe('weekLoad', () => {
  it('按 DDL 的本地日期落位，累加未完成事项的预计耗时', () => {
    const days = weekLoad(
      [
        makeTask({
          id: 'a',
          title: '周一作业',
          deadline: '2026-11-02T16:30:00+08:00',
          estimatedHours: 1.5,
        }),
        makeTask({
          id: 'b',
          title: '周一报告',
          deadline: '2026-11-02T23:59:00+08:00',
          estimatedHours: 2,
        }),
        makeTask({
          id: 'c',
          title: '周四实验',
          deadline: '2026-11-05T16:30:00+08:00',
          estimatedHours: 6.5,
        }),
      ],
      WEEK_START,
    );

    expect(days.map((day) => day.hours)).toEqual([3.5, 0, 0, 6.5, 0, 0, 0]);
    expect(days[0].count).toBe(2);
    expect(days[3].count).toBe(1);
  });

  it('已完成事项不计入负荷，只记 doneCount', () => {
    const days = weekLoad(
      [
        makeTask({
          id: 'done',
          title: '做完了',
          status: 'done',
          deadline: '2026-11-03T16:30:00+08:00',
        }),
      ],
      WEEK_START,
    );

    expect(days[1].hours).toBe(0);
    expect(days[1].count).toBe(0);
    expect(days[1].doneCount).toBe(1);
  });

  it('本周之外的事项不参与统计', () => {
    const days = weekLoad(
      [
        makeTask({ id: 'next', title: '下周一', deadline: '2026-11-09T16:30:00+08:00' }),
        makeTask({ id: 'last', title: '上周日', deadline: '2026-11-01T16:30:00+08:00' }),
      ],
      WEEK_START,
    );

    expect(days.every((day) => day.count === 0)).toBe(true);
  });

  it('未估算耗时（0）仍计件数，避免看起来像没任务', () => {
    const days = weekLoad(
      [
        makeTask({
          id: 'x',
          title: '没估时',
          deadline: '2026-11-04T09:00:00+08:00',
          estimatedHours: 0,
        }),
      ],
      WEEK_START,
    );

    expect(days[2].count).toBe(1);
    expect(days[2].hours).toBe(0);
  });

  it('累加后保留 1 位小数，避免浮点噪声', () => {
    const days = weekLoad(
      [
        makeTask({
          id: 'a',
          title: 'a',
          deadline: '2026-11-04T09:00:00+08:00',
          estimatedHours: 1.1,
        }),
        makeTask({
          id: 'b',
          title: 'b',
          deadline: '2026-11-04T10:00:00+08:00',
          estimatedHours: 0.2,
        }),
      ],
      WEEK_START,
    );

    expect(days[2].hours).toBe(1.3);
  });

  it('非法 DDL 直接跳过，不写坏某一天', () => {
    const days = weekLoad(
      [makeTask({ id: 'bad', title: '坏时间', deadline: 'not-a-date' })],
      WEEK_START,
    );
    expect(days.every((day) => day.count === 0)).toBe(true);
  });
});

describe('maxLoadHours', () => {
  it('返回一周最大负荷；没有数据时为 0', () => {
    const days = weekLoad(
      [
        makeTask({
          id: 'a',
          title: 'a',
          deadline: '2026-11-02T09:00:00+08:00',
          estimatedHours: 1,
        }),
        makeTask({
          id: 'b',
          title: 'b',
          deadline: '2026-11-05T09:00:00+08:00',
          estimatedHours: 4,
        }),
      ],
      WEEK_START,
    );

    expect(maxLoadHours(days)).toBe(4);
    expect(maxLoadHours(weekLoad([], WEEK_START))).toBe(0);
  });
});
