import type { NewTaskInput, Task, TaskUpdate } from '../types';
import { useDialog } from '../hooks/useDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { SheetShell } from './SheetShell';
import type { Notify } from './Toast';
import { useTaskForm } from './taskForm/useTaskForm';
import { AdvancedFields } from './taskForm/AdvancedFields';
import { SmartTitleSection } from './taskForm/SmartTitleSection';
import { INPUT_CLASS } from './taskForm/constants';

interface TaskFormSheetProps {
  /** null 表示新增 */
  task: Task | null;
  /** 新增时的指定日期（YYYY-MM-DD）：从「本周负荷」点某天新增时带过来 */
  initialDate?: string;
  onClose: () => void;
  onCreate: (input: NewTaskInput) => Promise<void>;
  /** expectedUpdatedAt 为打开表单时看到的版本，用于保存前的乐观并发校验 */
  onUpdate: (id: string, patch: TaskUpdate, expectedUpdatedAt?: string) => Promise<void>;
  onDelete: (task: Task) => Promise<void>;
  /** 历史课程名，点一下就能填，省掉每次手敲「高等数学」 */
  courseOptions?: string[];
  notify: Notify;
}

/** 默认空数组的稳定引用，避免每次渲染重建导致 props 恒变 */
const NO_COURSES: string[] = [];

/**
 * 任务表单弹层：只负责「弹窗外壳 + 区块编排」。
 * 表单状态与提交逻辑在 taskForm/useTaskForm，
 * 各字段区块在 taskForm/ 下的展示组件（SmartTitleSection / AdvancedFields / DeadlinePicker）。
 */
export function TaskFormSheet({
  task,
  initialDate,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
  courseOptions = NO_COURSES,
  notify,
}: TaskFormSheetProps) {
  const form = useTaskForm({ task, initialDate, onClose, onCreate, onUpdate, onDelete, notify });
  const { isEditing, submitting, submitLock } = form;

  // Esc 关闭（提交中不响应），滚动锁与焦点圈定由统一弹窗 Hook 处理。
  const dialogRef = useDialog(() => {
    if (!submitLock.current) onClose();
  });

  return (
    <>
      <SheetShell
        title={isEditing ? '编辑事项' : '新增事项'}
        titleId="task-form-title"
        onClose={onClose}
        overlayLocked={submitting}
        closeDisabled={submitting}
        dialogRef={dialogRef}
        maxHeightClass="max-h-[92dvh]"
      >
        <form onSubmit={form.handleSubmit} noValidate>
          {!isEditing ? (
            <SmartTitleSection form={form} />
          ) : (
            <label className="mt-3 block">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                标题 <span className="text-rose-500">*</span>
              </span>
              <input
                id="task-title"
                value={form.title}
                onChange={(event) => form.setTitle(event.target.value)}
                maxLength={80}
                placeholder="例如：高数作业"
                className={INPUT_CLASS}
              />
              {form.errors.title && (
                <p className="mt-1 text-xs text-rose-600">{form.errors.title}</p>
              )}
            </label>
          )}

          {/* 编辑模式恒展开；新增模式点「更多选项」展开 */}
          {isEditing ? (
            <AdvancedFields form={form} courseOptions={courseOptions} showDeadlinePicker />
          ) : (
            <>
              <button
                type="button"
                onClick={() => form.setAdvancedOpen((prev) => !prev)}
                aria-expanded={form.advancedOpen}
                className="mt-2 flex h-10 w-full items-center justify-center gap-1 rounded-xl text-xs font-medium text-slate-500 transition active:scale-[0.99] dark:text-slate-400"
              >
                {form.advancedOpen ? '收起更多选项' : '更多选项（类型 / 课程 / 耗时 / 子任务）'}
                <span aria-hidden="true" className={form.advancedOpen ? 'rotate-180' : ''}>
                  ⌄
                </span>
              </button>
              {form.advancedOpen && (
                <AdvancedFields
                  form={form}
                  courseOptions={courseOptions}
                  showDeadlinePicker={false}
                />
              )}
            </>
          )}

          {/* 保存按钮常驻底部：不再需要滚过整张表才能提交 */}
          <div
            className="sticky bottom-0 -mx-4 mt-3 border-t border-slate-100 bg-white/95 px-4 pt-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95"
            style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 20px))' }}
          >
            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-slate-900 text-sm font-medium text-white transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900"
            >
              {submitting ? '保存中…' : isEditing ? '保存修改' : '保存事项'}
            </button>

            {isEditing && (
              <button
                type="button"
                onClick={form.handleDelete}
                disabled={submitting}
                className="mt-2 flex h-11 w-full items-center justify-center rounded-xl border border-rose-200 text-sm font-medium text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
              >
                删除事项
              </button>
            )}
          </div>
        </form>
      </SheetShell>

      {form.confirmDelete && task && (
        <ConfirmDialog
          title="删除事项"
          message={`确定删除「${task.title}」吗？删除后可在提示条上点「撤销」恢复。`}
          confirmText="删除"
          cancelText="取消"
          tone="danger"
          onConfirm={() => void form.handleConfirmDelete()}
          onCancel={() => form.setConfirmDelete(false)}
        />
      )}

      {form.conflict && (
        <ConfirmDialog
          title="这条事项已被修改"
          message={
            form.conflict.latest.deleted
              ? '这条事项已在其他设备被删除。继续保存会让它重新出现；放弃则关闭表单并保持删除状态。'
              : `你在编辑期间，这条事项已在其他设备或标签页被改过（最新标题「${form.conflict.latest.title}」）。继续保存会用当前表单内容覆盖它。`
          }
          confirmText="覆盖保存"
          cancelText="放弃修改"
          tone="danger"
          onConfirm={() => {
            const pendingPayload = form.conflict!.payload;
            form.setConflict(null);
            void form.commit(pendingPayload, true);
          }}
          onCancel={() => {
            form.setConflict(null);
            onClose();
            notify('已放弃本次修改，界面已同步为最新版本', 'info');
          }}
        />
      )}
    </>
  );
}
