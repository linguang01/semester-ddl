import { useState, type FormEvent } from 'react';
import dayjs from 'dayjs';
import type { Task } from '../types';
import { useDialog } from '../hooks/useDialog';
import {
  DATETIME_INPUT_FORMAT,
  DATE_KEY_FORMAT,
  deadlineForDate,
  deadlineOnDate,
} from '../utils/date';
import { describeError } from '../utils/error';
import { formatDeadline } from '../utils/taskDisplay';
import { SheetShell } from './SheetShell';
import { DeadlinePicker } from './taskForm/DeadlinePicker';

interface PostponeSheetProps {
  task: Task;
  onClose: () => void;
  /** 保存新的截止时间（ISO）；失败时抛出，弹层就地展示错误而不是静默关掉 */
  onSave: (deadlineIso: string) => Promise<void>;
}

/**
 * 逾期顺延：默认落在「明天同一时刻」，打开后直接点保存即可；想改到别的日子就点日期条。
 *
 * 逾期卡片原来是纯红色警示：既不能表达「老师延期了」，也没有下一步动作。
 * 单独做一个弹层而不是进编辑表单，理由和 StartTimeSheet 一样——
 * 这是每天都会遇到的高频纠错，不该让人滚过整张表。
 */
export function PostponeSheet({ task, onClose, onSave }: PostponeSheetProps) {
  const [value, setValue] = useState(() => {
    const current = dayjs(task.deadline);
    const base = current.isValid() ? current : dayjs();
    const tomorrow = dayjs().add(1, 'day').format(DATE_KEY_FORMAT);
    // 沿用原任务的时刻：23:59 交作业的人，顺延后仍然是 23:59
    return deadlineForDate(tomorrow, base.hour(), base.minute()).format(DATETIME_INPUT_FORMAT);
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dialogRef = useDialog(() => {
    if (!saving) onClose();
  });

  const applyDate = (dateKey: string) => {
    const current = dayjs(value);
    const base = current.isValid() ? current : dayjs();
    setValue(deadlineOnDate(dateKey, base.hour(), base.minute()).format(DATETIME_INPUT_FORMAT));
    setError(null);
  };

  const applyTime = (hour: number, minute: number) => {
    const current = dayjs(value);
    const base = current.isValid() ? current : dayjs();
    setValue(base.hour(hour).minute(minute).second(0).format(DATETIME_INPUT_FORMAT));
    setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const next = dayjs(value);
    if (!value.trim() || !next.isValid()) {
      setError('请选择新的截止时间');
      return;
    }
    if (!next.isAfter(dayjs())) {
      setError('新的截止时间必须是未来时间');
      return;
    }

    setSaving(true);
    try {
      await onSave(next.toISOString());
      onClose();
    } catch (cause) {
      setSaving(false);
      setError(describeError(cause));
    }
  };

  return (
    <SheetShell
      title="顺延事项"
      titleId="postpone-title"
      subtitle={task.title}
      onClose={onClose}
      overlayLocked={saving}
      closeDisabled={saving}
      dialogRef={dialogRef}
      bottomSafeArea
    >
      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="mt-2 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
          <span className="text-xs text-slate-500 dark:text-slate-400">原截止</span>
          <span className="text-xs font-medium text-rose-600 tabular-nums dark:text-rose-400">
            {formatDeadline(task.deadline)}
          </span>
        </div>

        <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">顺延到</p>
        <DeadlinePicker value={value} onPickDate={applyDate} onPickTime={applyTime} />

        {error && (
          <p role="alert" className="mt-2 text-xs text-rose-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="mt-3 flex h-12 w-full items-center justify-center rounded-xl bg-slate-900 text-sm font-medium text-white transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900"
        >
          {saving ? '保存中…' : `顺延到 ${dayjs(value).format('M月D日 HH:mm')}`}
        </button>
      </form>
    </SheetShell>
  );
}
