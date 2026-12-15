import { useEffect, useMemo, useRef } from 'react';
import dayjs from 'dayjs';
import { DATE_KEY_FORMAT } from '../../utils/date';
import { DATE_RAIL_DAYS, QUICK_TIME_OPTIONS } from './constants';

/** 周几的中文单字（dayjs day(): 0 = 周日） */
const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

interface DeadlinePickerProps {
  /** 当前截止时间，格式 YYYY-MM-DDTHH:mm */
  value: string;
  onPickDate: (dateKey: string) => void;
  onPickTime: (hour: number, minute: number) => void;
}

/**
 * 日期条 + 时刻芯片：把「今天 +N 天」换成「点哪一天」。
 *
 * 原来的快捷按钮只给 1/3/7 三个值，想要 5 天后得展开「更多选项」再输入再确认，
 * 而且按钮把日期和 16:30 焊死。现在日期和时刻是两个独立选择，点一下即生效：
 * - 日期条从今天起 14 天，横向滑动；选中项在打开时自动滚到中间；
 * - 选中日期在窗口外（编辑远处的任务）时，窗口整体挪到它附近，避免一个都不亮。
 */
export function DeadlinePicker({ value, onPickDate, onPickTime }: DeadlinePickerProps) {
  const selectedRef = useRef<HTMLButtonElement>(null);

  const { days, hour, minute } = useMemo(() => {
    const current = dayjs(value);
    const today = dayjs().startOf('day');
    const selectedDay = current.isValid() ? current.startOf('day') : today;
    const offset = selectedDay.diff(today, 'day');

    let start = today;
    if (offset >= DATE_RAIL_DAYS) start = selectedDay.subtract(DATE_RAIL_DAYS - 1, 'day');
    else if (offset < 0) start = selectedDay;

    const list = Array.from({ length: DATE_RAIL_DAYS }, (_, index) => {
      const date = start.add(index, 'day');
      const diff = date.diff(today, 'day');
      return {
        key: date.format(DATE_KEY_FORMAT),
        dayNumber: date.date(),
        label: diff === 0 ? '今天' : diff === 1 ? '明天' : `周${WEEKDAY_LABELS[date.day()]}`,
        selected: current.isValid() && date.isSame(current, 'day'),
      };
    });

    return {
      days: list,
      hour: current.isValid() ? current.hour() : -1,
      minute: current.isValid() ? current.minute() : -1,
    };
  }, [value]);

  // 打开表单时把选中日期滚到可见位置：默认的「今天 16:30」在第一格，无需滚动
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, []);

  return (
    <>
      {/* 日期条：横向滑动，刻意不加滚动箭头，移动端靠拇指滑 */}
      <div
        className="-mx-1 mt-2 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-1 pb-1"
        role="group"
        aria-label="快捷截止日期"
      >
        {days.map((day) => (
          <button
            key={day.key}
            ref={day.selected ? selectedRef : undefined}
            type="button"
            onClick={() => onPickDate(day.key)}
            aria-pressed={day.selected}
            aria-label={`截止日期设为 ${day.label} ${day.dayNumber} 日`}
            className={`flex h-14 w-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border transition active:scale-[0.97] ${
              day.selected
                ? 'border-slate-900 bg-slate-900 text-white shadow-sm dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <span
              className={`text-[10px] leading-none ${
                day.selected ? 'text-white/70 dark:text-slate-900/60' : 'text-slate-400'
              }`}
            >
              {day.label}
            </span>
            <span className="text-sm leading-none font-semibold tabular-nums">{day.dayNumber}</span>
          </button>
        ))}
      </div>

      {/* 时刻芯片：和日期解耦，点一下就换，不再被固定成 16:30 */}
      <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="快捷截止时刻">
        {QUICK_TIME_OPTIONS.map((option) => {
          const active = hour === option.hour && minute === option.minute;
          const label = `${String(option.hour).padStart(2, '0')}:${String(option.minute).padStart(2, '0')}`;
          return (
            <button
              key={label}
              type="button"
              onClick={() => onPickTime(option.hour, option.minute)}
              aria-pressed={active}
              aria-label={`截止时刻设为 ${label}`}
              className={`h-10 rounded-xl text-xs font-medium tabular-nums transition active:scale-[0.98] ${
                active
                  ? 'bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-900'
                  : 'border border-slate-200 bg-white text-slate-500 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-600'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </>
  );
}
