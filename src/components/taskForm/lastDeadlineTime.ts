import { DEFAULT_DEADLINE_HOUR, DEFAULT_DEADLINE_MINUTE } from '../../utils/date';

/** 上次点过的截止时刻：只影响下一次新增的默认值，绝不改动任何已有任务 */
const LAST_DEADLINE_TIME_KEY = 'ddl-last-deadline-time';

export interface DeadlineTime {
  hour: number;
  minute: number;
}

export const DEFAULT_DEADLINE_TIME: DeadlineTime = {
  hour: DEFAULT_DEADLINE_HOUR,
  minute: DEFAULT_DEADLINE_MINUTE,
};

/** 读取上次选择的时刻；隐私模式 / 脏值一律退回 16:30 */
export function readLastDeadlineTime(): DeadlineTime {
  try {
    const raw = localStorage.getItem(LAST_DEADLINE_TIME_KEY);
    if (!raw) return DEFAULT_DEADLINE_TIME;

    const match = /^(\d{1,2}):(\d{1,2})$/.exec(raw);
    if (!match) return DEFAULT_DEADLINE_TIME;

    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (hour > 23 || minute > 59) return DEFAULT_DEADLINE_TIME;

    return { hour, minute };
  } catch {
    return DEFAULT_DEADLINE_TIME;
  }
}

export function writeLastDeadlineTime(hour: number, minute: number): void {
  try {
    localStorage.setItem(
      LAST_DEADLINE_TIME_KEY,
      `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    );
  } catch {
    // 隐私模式写不进去，只是少了一次记忆，不影响功能
  }
}
