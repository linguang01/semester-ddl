import type { Task } from '../../types';
import { normalizeSubTasks } from '../../utils/subTasks';
import type { TasksRow } from '../database.types';

/**
 * Task（camelCase，本地）<-> TasksRow（snake_case，云端）映射。
 * 纯函数，无状态；同步引擎与远端 I/O 共用。
 */

export function taskToRow(task: Task, userId: string): TasksRow {
  return {
    id: task.id,
    user_id: userId,
    title: task.title,
    type: task.type,
    course: task.course,
    deadline: task.deadline,
    estimated_hours: task.estimatedHours,
    actual_hours: task.actualHours ?? null,
    priority: task.priority,
    status: task.status,
    created_at: task.createdAt,
    completed_at: task.completedAt ?? null,
    sub_tasks: task.subTasks ?? [],
    updated_at: task.updatedAt,
    deleted: task.deleted ?? false,
  };
}

export function rowToTask(row: TasksRow): Task {
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    course: row.course,
    deadline: row.deadline,
    estimatedHours: row.estimated_hours,
    ...(row.actual_hours !== null ? { actualHours: row.actual_hours } : {}),
    priority: row.priority,
    status: row.status,
    createdAt: row.created_at,
    ...(row.completed_at !== null ? { completedAt: row.completed_at } : {}),
    subTasks: normalizeSubTasks(row.sub_tasks),
    updatedAt: row.updated_at,
    ...(row.deleted ? { deleted: true } : {}),
  };
}
