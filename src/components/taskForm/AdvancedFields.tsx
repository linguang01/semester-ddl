import { PRIORITY_LABEL, TASK_PRIORITIES, TASK_TYPES, TYPE_LABEL } from '../../utils/taskDisplay';
import { MAX_TASK_HOURS, MIN_TASK_HOURS } from '../../utils/taskLimits';
import { XIcon } from '../icons';
import type { TaskFormController } from './useTaskForm';
import { DAYS_INPUT_CLASS, INPUT_CLASS, QUICK_BTN_CLASS, SUB_INPUT_CLASS } from './constants';
import { QuickDayButtons } from './QuickDayButtons';

interface AdvancedFieldsProps {
  form: TaskFormController;
  /** 历史课程名，点一下就能填，省掉每次手敲「高等数学」 */
  courseOptions: string[];
}

/** 高级字段区：类型 / 课程 / 精确时间 / 耗时 / 优先级 / 子任务 */
export function AdvancedFields({ form, courseOptions }: AdvancedFieldsProps) {
  return (
    <>
      <div className="mt-4">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">类型</span>
        <div className="mt-1.5 grid grid-cols-4 gap-2">
          {TASK_TYPES.map((item) => {
            const active = form.type === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => form.setType(item)}
                aria-pressed={active}
                className={`h-11 rounded-xl text-xs font-medium transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-900'
                    : 'border border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                {TYPE_LABEL[item]}
              </button>
            );
          })}
        </div>
      </div>

      <label className="mt-4 block">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          课程 / 归属（选填）
        </span>
        <input
          id="task-course"
          value={form.course}
          onChange={(event) => form.setCourse(event.target.value)}
          maxLength={30}
          placeholder="例如：高等数学"
          className={INPUT_CLASS}
        />
      </label>

      {courseOptions.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {courseOptions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => form.setCourse(item)}
              aria-pressed={form.course === item}
              className={`h-8 rounded-lg px-2.5 text-xs transition ${
                form.course === item
                  ? 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/40'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      )}

      <label className="mt-4 block">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          DDL <span className="text-rose-500">*</span>
        </span>
        <input
          id="task-deadline"
          type="datetime-local"
          value={form.deadline}
          onChange={(event) => form.handleDeadlineInput(event.target.value)}
          className={`${INPUT_CLASS} appearance-none`}
        />
      </label>

      {/* 快捷截止时间：今天 +N 天的 16:30 */}
      <QuickDayButtons
        activeQuickDay={form.activeQuickDay}
        lastQuickDays={form.lastQuickDays}
        onPick={form.applyDeadlineAfterDays}
      />

      {/* 自定义天数：回车或点确认，统一算成「今天 +N 天 16:30」 */}
      <div className="mt-2 flex items-center gap-2">
        <input
          id="task-custom-days"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={3}
          value={form.customDays}
          onChange={(event) => form.handleCustomDaysChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              // 关键：阻止回车触发外层 form 提交
              event.preventDefault();
              form.handleCustomDaysConfirm();
            }
          }}
          placeholder="输入天数(如6)"
          aria-label="自定义截止天数"
          aria-invalid={Boolean(form.daysError)}
          className={DAYS_INPUT_CLASS}
        />
        <button
          type="button"
          onClick={form.handleCustomDaysConfirm}
          disabled={!form.customDays.trim()}
          className={`${QUICK_BTN_CLASS} shrink-0 border border-slate-200 px-3 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600`}
        >
          确认
        </button>
      </div>
      {form.daysError && <p className="mt-1 text-xs text-rose-600">{form.daysError}</p>}
      {form.overrideNotice && (
        <p
          role="status"
          className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-xs leading-relaxed text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
        >
          {form.overrideNotice}
        </p>
      )}
      <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
        快捷设置一律取「今天 + N 天」的 16:30，会覆盖上方手动选择的时间。
      </p>
      {form.errors.deadline && <p className="mt-1 text-xs text-rose-600">{form.errors.deadline}</p>}
      {form.showHistoricalHint && (
        <p className="mt-1 rounded-lg bg-amber-50 px-2.5 py-2 text-xs leading-relaxed text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
          这是已完成的历史事项，DDL 已过去，保留原时间即可。
        </p>
      )}

      <label className="mt-4 block">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          开始时间（选填，发布 / 拿到任务的时间）
        </span>
        <input
          id="task-start-at"
          type="datetime-local"
          value={form.startAt}
          onChange={(event) => form.handleStartAtInput(event.target.value)}
          className={`${INPUT_CLASS} appearance-none`}
        />
      </label>
      <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
        留空 =
        保存时的当前时间。补记几天前才发布的任务、或提前登记未来才会发布的任务时，改这里进度条的总时长和剩余百分比才准。
      </p>
      {form.errors.startAt && <p className="mt-1 text-xs text-rose-600">{form.errors.startAt}</p>}

      <label className="mt-4 block">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          预计耗时 <span className="text-rose-500">*</span>
        </span>
        <span className="relative mt-1.5 block">
          <input
            id="task-hours"
            type="number"
            inputMode="decimal"
            step="0.5"
            min={MIN_TASK_HOURS}
            max={MAX_TASK_HOURS}
            value={form.hours}
            onChange={(event) => form.setHours(event.target.value)}
            className={`${INPUT_CLASS} mt-0 pr-14`}
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500">
            小时
          </span>
        </span>
      </label>
      {form.errors.hours && <p className="mt-1 text-xs text-rose-600">{form.errors.hours}</p>}

      <label className="mt-4 block">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          实际耗时（选填，完成后统计用）
        </span>
        <span className="relative mt-1.5 block">
          <input
            id="task-actual-hours"
            type="number"
            inputMode="decimal"
            step="0.5"
            min={MIN_TASK_HOURS}
            max={MAX_TASK_HOURS}
            value={form.actualHours}
            onChange={(event) => form.setActualHours(event.target.value)}
            placeholder="完成后填写"
            className={`${INPUT_CLASS} mt-0 pr-14`}
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500">
            小时
          </span>
        </span>
      </label>
      {form.errors.actualHours && (
        <p className="mt-1 text-xs text-rose-600">{form.errors.actualHours}</p>
      )}

      <div className="mt-4">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">优先级</span>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          {TASK_PRIORITIES.map((item) => {
            const active = form.priority === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => form.setPriority(item)}
                aria-pressed={active}
                className={`h-11 rounded-xl text-xs font-medium transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-900'
                    : 'border border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                {PRIORITY_LABEL[item]}优先级
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          子任务（选填，把大任务拆成可勾选步骤）
        </span>

        {form.subTasks.length > 0 && (
          <ul className="mt-1.5 space-y-2">
            {form.subTasks.map((item, index) => (
              <li key={index} className="flex items-center gap-2">
                <input
                  value={item.title}
                  onChange={(event) => form.updateSubTaskTitle(index, event.target.value)}
                  maxLength={60}
                  placeholder="子任务标题"
                  aria-label={`子任务 ${index + 1}`}
                  className={SUB_INPUT_CLASS}
                />
                <button
                  type="button"
                  onClick={() => form.removeSubTask(index)}
                  aria-label={`删除子任务：${item.title}`}
                  className="flex h-12 w-10 shrink-0 items-center justify-center rounded-xl text-slate-300 transition hover:bg-slate-100 hover:text-rose-500 dark:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-1.5 flex items-center gap-2">
          <input
            value={form.newSubTask}
            onChange={(event) => form.setNewSubTask(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                form.addSubTask();
              }
            }}
            maxLength={60}
            placeholder="输入后回车添加子任务"
            aria-label="新子任务标题"
            className={SUB_INPUT_CLASS}
          />
          <button
            type="button"
            onClick={form.addSubTask}
            disabled={!form.newSubTask.trim()}
            className="h-12 shrink-0 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600 transition disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
          >
            添加
          </button>
        </div>
      </div>
    </>
  );
}
