import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import dayjs from 'dayjs';
import { TaskConflictError } from '../../hooks/useTasks';
import type { NewTaskInput, SubTask, Task, TaskPriority, TaskType, TaskUpdate } from '../../types';
import { parseDateTime } from '../../utils/parseDateTime';
import { parseTaskText } from '../../utils/parseTaskText';
import { describeError } from '../../utils/error';
import { MAX_TASK_HOURS, MIN_TASK_HOURS } from '../../utils/taskLimits';
import { DATETIME_INPUT_FORMAT, deadlineAfterDays, defaultNewTaskDeadline } from '../../utils/date';
import type { Notify } from '../Toast';
import { CUSTOM_DAYS_MAX, CUSTOM_DAYS_MIN, QUICK_DAY_OPTIONS, type FormErrors } from './constants';
import { readLastQuickDays, writeLastQuickDays } from './lastQuickDays';

export interface UseTaskFormOptions {
  /** null 表示新增 */
  task: Task | null;
  onClose: () => void;
  onCreate: (input: NewTaskInput) => Promise<void>;
  /** expectedUpdatedAt 为打开表单时看到的版本，用于保存前的乐观并发校验 */
  onUpdate: (id: string, patch: TaskUpdate, expectedUpdatedAt?: string) => Promise<void>;
  onDelete: (task: Task) => Promise<void>;
  notify: Notify;
}

/**
 * 任务表单的全部状态与提交逻辑。
 *
 * 拆出独立 hook 是因为 TaskFormSheet 同时包含智能录入、快捷 DDL、
 * 子任务编辑、版本冲突处理四块互不相关的逻辑，堆在组件里接近 900 行。
 * 这里只管「状态 + 行为」，JSX 由 TaskFormSheet 及 taskForm/ 下的展示组件负责。
 */
export function useTaskForm({
  task,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
  notify,
}: UseTaskFormOptions) {
  const isEditing = task !== null;
  const isEditingDone = task?.status === 'done';
  // 打开表单那一刻的版本号：保存时交给数据层做乐观并发校验，
  // 若期间已被其他设备改过，就不会静默覆盖，而是弹冲突确认。
  const baseUpdatedAt = task?.updatedAt;

  const [title, setTitle] = useState(task?.title ?? '');
  const [type, setType] = useState<TaskType>(task?.type ?? 'homework');
  const [course, setCourse] = useState(task?.course ?? '');
  const [deadline, setDeadline] = useState(
    task
      ? dayjs(task.deadline).format(DATETIME_INPUT_FORMAT)
      : // 新增任务默认「今天 16:30」；今天 16:30 已过则顺延到明天 16:30
        defaultNewTaskDeadline().format(DATETIME_INPUT_FORMAT),
  );
  // 自定义天数输入框（回车 / 点确认生效）
  const [customDays, setCustomDays] = useState('');
  /**
   * 任务开始时间（发布 / 可得时间）。留空 = 保存时的当前时间。
   * 补记「几天前就发布、今天才记下」的任务时改到这里，
   * 进度条的总时长与剩余百分比才和实际一致。
   */
  const [startAt, setStartAt] = useState(
    task && dayjs(task.createdAt).isValid()
      ? dayjs(task.createdAt).format(DATETIME_INPUT_FORMAT)
      : '',
  );
  const [daysError, setDaysError] = useState<string | undefined>(undefined);
  // 最近一次快捷选择（用于标题解析覆盖时给提示）
  const [quickPickLabel, setQuickPickLabel] = useState<string | null>(null);
  const [overrideNotice, setOverrideNotice] = useState<string | null>(null);
  const [lastQuickDays, setLastQuickDays] = useState<number | null>(readLastQuickDays);
  const [hours, setHours] = useState(task ? String(task.estimatedHours) : '1');
  const [actualHours, setActualHours] = useState(
    task?.actualHours != null ? String(task.actualHours) : '',
  );
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium');
  // 子任务：编辑时回填（含完成状态），新增时为空
  const [subTasks, setSubTasks] = useState<SubTask[]>(() => task?.subTasks ?? []);
  const [newSubTask, setNewSubTask] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // 版本冲突：库里已有更新的版本，先让用户选「覆盖」还是「放弃」
  const [conflict, setConflict] = useState<{ latest: Task; payload: NewTaskInput } | null>(null);

  /**
   * 渐进式披露：新增是每天 1~6 次的高频动作，字段全铺开要滚 2~3 屏才能点到保存，
   * 所以默认只留「一句话 + 截止时间 + 保存」；类型/课程/耗时/优先级/子任务收进「更多选项」。
   * 编辑是低频精细修改，默认展开。
   */
  const [advancedOpen, setAdvancedOpen] = useState(isEditing);

  const submitLock = useRef(false);

  // 新增时的实时解析结果：既用于回填字段，也用于把「识别到什么」摆在用户眼前
  const parsed = isEditing ? null : parseTaskText(title);
  const recognizedSomething = Boolean(parsed && (parsed.hasDate || parsed.hasTime));
  const deadlineText = dayjs(deadline);

  const parsedDeadline = deadlineText;
  const deadlineIsPast = parsedDeadline.isValid() && !parsedDeadline.isAfter(dayjs());
  const showHistoricalHint = isEditingDone && deadlineIsPast && !errors.deadline;

  // 当前选中的日期是否正好等于「今天 + N 天 16:30」，用于高亮快捷按钮
  const activeQuickDay = QUICK_DAY_OPTIONS.find(
    (days) => deadlineAfterDays(days).format(DATETIME_INPUT_FORMAT) === deadline,
  );

  /** 统一写回 DDL；顺手清掉「必须是未来时间」的旧报错，避免改完还挂着红字 */
  const applyDeadline = (value: string) => {
    setDeadline(value);
    setErrors((prev) => {
      if (!prev.deadline) return prev;
      const next = { ...prev };
      delete next.deadline;
      return next;
    });
  };

  /** 快捷天数：今天 + days 天，时刻强制 16:30；label 用于标题解析覆盖时提示用户 */
  const applyDeadlineAfterDays = (days: number, label = `+${days}天`) => {
    applyDeadline(deadlineAfterDays(days).format(DATETIME_INPUT_FORMAT));
    setDaysError(undefined);
    setQuickPickLabel(label);
    setOverrideNotice(null);
    if ((QUICK_DAY_OPTIONS as readonly number[]).includes(days)) {
      setLastQuickDays(days);
      writeLastQuickDays(days);
    }
  };

  /** 手动改时间：清掉快捷选择的记忆，避免后面误报「已覆盖」 */
  const handleDeadlineInput = (value: string) => {
    setDeadline(value);
    setQuickPickLabel(null);
    setOverrideNotice(null);
  };

  /** 改开始时间：顺手清掉旧的校验报错，避免改完还挂着红字 */
  const handleStartAtInput = (value: string) => {
    setStartAt(value);
    setErrors((prev) => {
      if (!prev.startAt) return prev;
      const next = { ...prev };
      delete next.startAt;
      return next;
    });
  };

  /** 自定义天数输入：只保留数字，手机上直接弹数字键盘，也省掉一半校验 */
  const handleCustomDaysChange = (value: string) => {
    setCustomDays(value.replace(/\D/g, ''));
    setDaysError(undefined);
  };

  /** 自定义天数确认：只接受 1~365 的正整数 */
  const handleCustomDaysConfirm = () => {
    const text = customDays.trim();
    if (!text) {
      setDaysError('请输入天数');
      return;
    }
    if (!/^\d+$/.test(text)) {
      setDaysError('天数必须是正整数');
      return;
    }
    const days = Number(text);
    if (days < CUSTOM_DAYS_MIN || days > CUSTOM_DAYS_MAX) {
      setDaysError(`天数需在 ${CUSTOM_DAYS_MIN}~${CUSTOM_DAYS_MAX} 之间`);
      return;
    }
    applyDeadlineAfterDays(days, `+${days}天`);
  };

  /**
   * 一句话输入：既是标题，也是智能录入。
   * 之前表单里「智能录入」和「标题」是两个框、placeholder 还是同一句话，纯属让人犹豫；
   * 合并成一个框后，打完一句就已经把 DDL / 课程 / 耗时 / 优先级填好了。
   */
  const handleTitleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setTitle(value);

    // 编辑时保持标题与时间独立，避免误改已有 DDL
    if (isEditing) return;

    const result = parseTaskText(value);

    // 只有识别到日期/时间才覆盖 DDL，否则保留默认值（今天/明天 16:30）或用户手动选择
    if (result.hasDate || result.hasTime) {
      setDeadline(dayjs(result.deadline).format(DATETIME_INPUT_FORMAT));

      // 标题解析优先级最高：刚用过快捷按钮就被覆盖时，明确告知，避免用户以为按钮失灵
      if (quickPickLabel) {
        setOverrideNotice(`检测到标题包含时间，已覆盖快捷选择「${quickPickLabel}」`);
        setQuickPickLabel(null);
      }
    }

    // 各字段只在真的识别到时才覆盖，避免把用户手动填的内容清掉
    if (result.hasHours) setHours(String(result.estimatedHours));
    if (result.hasPriority) setPriority(result.priority);
    if (result.hasCourse) setCourse(result.course);
    if (result.type !== 'homework') setType(result.type);
  };

  // 标题失焦：剥离日期/时间片段，把干净的任务名回填到标题框
  const handleTitleBlur = () => {
    if (isEditing) return;
    setTitle(parseDateTime(title).title);
  };

  // 子任务增删改：仅维护本地状态，提交时随 payload 一并持久化
  const addSubTask = () => {
    const value = newSubTask.trim();
    if (!value) return;
    setSubTasks((prev) => [...prev, { title: value, isCompleted: false }]);
    setNewSubTask('');
  };

  const updateSubTaskTitle = (index: number, value: string) => {
    setSubTasks((prev) => prev.map((item, i) => (i === index ? { ...item, title: value } : item)));
  };

  const removeSubTask = (index: number) => {
    setSubTasks((prev) => prev.filter((_, i) => i !== index));
  };

  /**
   * 统一提交入口。
   * force=true 表示用户已经在冲突提示里明确选择「覆盖」，
   * 此时不再携带版本号，等价于「我的版本就是最新」。
   */
  const commit = async (payload: NewTaskInput, force: boolean) => {
    if (submitLock.current) return;

    submitLock.current = true;
    setSubmitting(true);

    try {
      if (task) {
        await onUpdate(task.id, payload, force ? undefined : baseUpdatedAt);
      } else {
        await onCreate(payload);
      }

      submitLock.current = false;
      setSubmitting(false);
      onClose();
    } catch (error) {
      submitLock.current = false;
      setSubmitting(false);

      // 版本冲突不能只弹一个 toast 了事 —— 那等于告诉用户「没存上」却把选择权收走了。
      // 保持表单打开，把最新版本摆出来，让用户在「覆盖 / 放弃」之间显式选一次。
      if (error instanceof TaskConflictError) {
        setConflict({ latest: error.latest, payload });
        return;
      }

      notify(describeError(error), 'error');
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitLock.current) return;

    // 新增任务：提交前再解析一次，兜底剥离标题里残留的日期/时间/耗时片段
    const finalTitle = isEditing ? title.trim() : parseTaskText(title).title;

    const nextErrors: FormErrors = {};

    if (!finalTitle) {
      nextErrors.title = '标题不能为空';
    }

    if (!deadline || !parsedDeadline.isValid()) {
      nextErrors.deadline = '请选择 DDL 时间';
    } else if (!isEditingDone && !parsedDeadline.isAfter(dayjs())) {
      nextErrors.deadline = 'DDL 必须是未来时间';
    }

    // 开始时间选填：留空 = 保存时刻；填了就必须早于 DDL，否则「总时长」会变成负数
    const trimmedStartAt = startAt.trim();
    let parsedStartAt: string | undefined;
    if (trimmedStartAt) {
      const start = dayjs(trimmedStartAt);
      if (!start.isValid()) {
        nextErrors.startAt = '开始时间格式不正确';
      } else if (parsedDeadline.isValid() && !start.isBefore(parsedDeadline)) {
        nextErrors.startAt = '开始时间必须早于 DDL';
      } else {
        parsedStartAt = start.toISOString();
      }
    }

    const parsedHours = Number(hours);
    // 下限放到 0：历史导入的任务可能存在「未估算」，若这里强制 >0，
    // 这类任务只改标题也会被耗时校验拦住，等于永远存不了。
    if (
      !hours.trim() ||
      !Number.isFinite(parsedHours) ||
      parsedHours < MIN_TASK_HOURS ||
      parsedHours > MAX_TASK_HOURS
    ) {
      nextErrors.hours = `预计耗时需在 ${MIN_TASK_HOURS}~${MAX_TASK_HOURS} 小时之间`;
    }

    // 实际耗时选填：留空表示未统计；填写则与预计耗时同一量级约束
    let parsedActualHours: number | undefined;
    const trimmedActual = actualHours.trim();
    if (trimmedActual) {
      const value = Number(trimmedActual);
      if (!Number.isFinite(value) || value < MIN_TASK_HOURS || value > MAX_TASK_HOURS) {
        nextErrors.actualHours = `实际耗时需在 ${MIN_TASK_HOURS}~${MAX_TASK_HOURS} 小时之间`;
      } else {
        parsedActualHours = value;
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      // 报错在折叠区里就必须自动展开，否则用户只看到「点保存没反应」
      if (nextErrors.deadline || nextErrors.startAt || nextErrors.hours || nextErrors.actualHours) {
        setAdvancedOpen(true);
      }
      return;
    }

    void commit(
      {
        title: finalTitle,
        type,
        course: course.trim(),
        deadline: parsedDeadline.toISOString(),
        createdAt: parsedStartAt,
        estimatedHours: parsedHours,
        actualHours: parsedActualHours,
        priority,
        subTasks,
      },
      false,
    );
  };

  const handleDelete = () => {
    if (!task || submitLock.current) return;
    setConfirmDelete(true);
  };

  const handleConfirmDelete = async () => {
    if (!task) return;
    setConfirmDelete(false);

    submitLock.current = true;
    setSubmitting(true);

    try {
      await onDelete(task);
      submitLock.current = false;
      setSubmitting(false);
      onClose();
    } catch (error) {
      submitLock.current = false;
      setSubmitting(false);
      notify(describeError(error), 'error');
    }
  };

  return {
    isEditing,
    isEditingDone,
    // 字段值
    title,
    type,
    course,
    deadline,
    startAt,
    customDays,
    daysError,
    overrideNotice,
    lastQuickDays,
    hours,
    actualHours,
    priority,
    subTasks,
    newSubTask,
    errors,
    // 派生状态
    parsed,
    recognizedSomething,
    deadlineText,
    activeQuickDay,
    showHistoricalHint,
    submitting,
    submitLock,
    confirmDelete,
    conflict,
    advancedOpen,
    // 行为
    setTitle,
    setType,
    setCourse,
    setHours,
    setActualHours,
    setPriority,
    setNewSubTask,
    setAdvancedOpen,
    setConfirmDelete,
    setConflict,
    applyDeadlineAfterDays,
    handleDeadlineInput,
    handleStartAtInput,
    handleCustomDaysChange,
    handleCustomDaysConfirm,
    handleTitleChange,
    handleTitleBlur,
    addSubTask,
    updateSubTaskTitle,
    removeSubTask,
    commit,
    handleSubmit,
    handleDelete,
    handleConfirmDelete,
  };
}

/** useTaskForm 的返回值类型：展示组件用单个 form prop 接收，避免 20+ 个 prop 的签名 */
export type TaskFormController = ReturnType<typeof useTaskForm>;
