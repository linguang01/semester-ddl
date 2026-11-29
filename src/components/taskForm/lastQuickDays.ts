/** 上次用过的快捷天数：只在按钮上做标记，绝不改动默认的「今天 16:30」 */
const LAST_QUICK_DAYS_KEY = 'ddl-last-quick-days';

export function readLastQuickDays(): number | null {
  try {
    const value = Number(localStorage.getItem(LAST_QUICK_DAYS_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function writeLastQuickDays(days: number): void {
  try {
    localStorage.setItem(LAST_QUICK_DAYS_KEY, String(days));
  } catch {
    // 隐私模式写不进去，只是少了一个标记，不影响功能
  }
}
