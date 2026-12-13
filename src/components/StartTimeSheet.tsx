import { useState, type FormEvent } from 'react';
import dayjs from 'dayjs';
import type { Task } from '../types';
import { useDialog } from '../hooks/useDialog';
import { DATETIME_INPUT_FORMAT } from '../utils/date';
import { resolveCreatedAt } from '../utils/ddlProgress';
import { describeError } from '../utils/error';
import { formatDeadline } from '../utils/taskDisplay';
import { SheetShell } from './SheetShell';
import { INPUT_CLASS } from './taskForm/constants';

interface StartTimeSheetProps {
  task: Task;
  onClose: () => void;
  /** 保存开始时间（ISO）；失败时抛出，弹层就地展示错误而不是静默关掉 */
  onSave: (startIso: string) => Promise<void>;
}

/**
 * 快速调整开始时间（发布 / 拿到任务的时间）。
 *
 * 为什么单独做一个弹层，而不是让用户进编辑表单：
 * 补记「几天前就发布、今天才记下」的任务是高频的纠错动作，
 * 进表单要滚过整张表才能找到那个字段，成本远高于点卡片上那行「发布 X」。
 */
export function StartTimeSheet({ task, onClose, onSave }: StartTimeSheetProps) {
  const [value, setValue] = useState(() =>
    dayjs(resolveCreatedAt(task)).format(DATETIME_INPUT_FORMAT),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dialogRef = useDialog(() => {
    if (!saving) onClose();
  });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const start = dayjs(value);
    if (!value.trim() || !start.isValid()) {
      setError('请选择开始时间');
      return;
    }
    if (!start.isBefore(dayjs(task.deadline))) {
      setError('开始时间必须早于 DDL');
      return;
    }

    setSaving(true);
    try {
      await onSave(start.toISOString());
      onClose();
    } catch (cause) {
      setSaving(false);
      setError(describeError(cause));
    }
  };

  return (
    <SheetShell
      title="调整开始时间"
      titleId="start-time-title"
      subtitle={task.title}
      onClose={onClose}
      overlayLocked={saving}
      closeDisabled={saving}
      dialogRef={dialogRef}
      bottomSafeArea
    >
      <form onSubmit={handleSubmit} noValidate>
        <label className="mt-2 block">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            开始时间（发布 / 拿到任务的时间）
          </span>
          <input
            id="start-time-input"
            type="datetime-local"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setError(null);
            }}
            className={`${INPUT_CLASS} appearance-none`}
          />
        </label>

        <p className="mt-1.5 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
          补记几天前发布的任务就往前改，提前登记未来才发布的任务就往后改；进度条的总时长与剩余百分比都按这里计算。
        </p>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          DDL {formatDeadline(task.deadline)}
        </p>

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
          {saving ? '保存中…' : '保存开始时间'}
        </button>
      </form>
    </SheetShell>
  );
}
