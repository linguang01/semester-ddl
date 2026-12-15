import dayjs from 'dayjs';
import { PRIORITY_LABEL } from '../../utils/taskDisplay';
import { WandIcon } from '../icons';
import type { TaskFormController } from './useTaskForm';
import { CHIP_CLASS } from './constants';
import { DeadlinePicker } from './DeadlinePicker';

interface SmartTitleSectionProps {
  form: TaskFormController;
}

/**
 * 新增模式的标题区：一句话智能录入 + 已识别内容展示 + 当前生效截止时间 + 日期条 / 时刻芯片。
 * 识别到什么就直接摆在输入框下面 —— 不让默认值静默生效。
 */
export function SmartTitleSection({ form }: SmartTitleSectionProps) {
  const { parsed, recognizedSomething } = form;

  return (
    <>
      <div className="mt-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3 dark:border-indigo-500/30 dark:bg-indigo-500/10">
        <label
          htmlFor="task-title"
          className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400"
        >
          <WandIcon className="h-4 w-4" />
          一句话录入：时间、课程、耗时一起写
        </label>
        <input
          id="task-title"
          value={form.title}
          onChange={form.handleTitleChange}
          onBlur={form.handleTitleBlur}
          autoFocus
          maxLength={120}
          placeholder="例如：明天下午3点交高数作业，预计2小时"
          className="mt-2 h-12 w-full max-w-full min-w-0 rounded-xl border border-indigo-200 bg-white px-3 text-base text-slate-900 transition outline-none placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:border-indigo-500/40 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:ring-indigo-500/20"
        />

        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          {recognizedSomething && parsed ? (
            <>
              <span className="text-slate-400 dark:text-slate-500">已识别</span>
              <span className={CHIP_CLASS}>
                时间 {dayjs(parsed.deadline).format('M月D日 ddd HH:mm')}
              </span>
              {parsed.hasCourse && <span className={CHIP_CLASS}>课程 {parsed.course}</span>}
              {parsed.hasHours && (
                <span className={CHIP_CLASS}>耗时 {parsed.estimatedHours} 小时</span>
              )}
              {parsed.hasPriority && (
                <span className={CHIP_CLASS}>{PRIORITY_LABEL[parsed.priority]}优先级</span>
              )}
            </>
          ) : (
            <span className="text-slate-500 dark:text-slate-400">
              {form.title.trim()
                ? '没识别到时间，点下面的日子选一个；也能在「更多选项」里填精确时间。'
                : '例如「明天下午3点交高数作业」——时间、课程、耗时会一起填好。'}
            </span>
          )}
        </div>
      </div>

      {/* 当前生效的截止时间：始终可见，不用滚到表单底部核对 */}
      <div className="mt-2 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
        <span className="text-xs text-slate-500 dark:text-slate-400">截止</span>
        <span className="text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
          {form.deadlineText.isValid() ? form.deadlineText.format('M月D日 ddd HH:mm') : '—'}
        </span>
      </div>

      {/* 日期条 + 时刻芯片常驻：点一下即生效，不再需要展开或输入天数 */}
      <DeadlinePicker
        value={form.deadline}
        onPickDate={form.applyDeadlineDate}
        onPickTime={form.applyDeadlineTime}
      />

      {form.overrideNotice && (
        <p
          role="status"
          className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-xs leading-relaxed text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
        >
          {form.overrideNotice}
        </p>
      )}

      {form.errors.title && <p className="mt-1 text-xs text-rose-600">{form.errors.title}</p>}
    </>
  );
}
