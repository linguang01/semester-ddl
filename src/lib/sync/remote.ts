import type { Task } from '../../types';
import { isTaskId } from '../../utils/taskId';
import type { TasksRow } from '../database.types';
import { supabase } from '../supabase';
import { taskToRow } from './taskRowMap';

/**
 * 远端 I/O：与 Supabase 的所有直接读写。
 * 只负责「把请求发出去、把行拿回来」，不含合并/冲突决策（在 lib/sync.ts）。
 */

const REMOTE_PAGE_SIZE = 500;
const PUSH_BATCH_SIZE = 100;

function chunk<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size));
  }
  return batches;
}

/** 拉取当前用户全部行；显式分页，避免 PostgREST 默认行数上限导致漏同步。 */
export async function fetchRemoteRows(userId: string, taskIds?: string[]): Promise<TasksRow[]> {
  if (taskIds) {
    const rows: TasksRow[] = [];
    for (const ids of chunk(taskIds, PUSH_BATCH_SIZE)) {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .in('id', ids);
      if (error) throw new Error(`拉取失败：${error.message}`);
      rows.push(...((data ?? []) as TasksRow[]));
    }
    return rows;
  }

  const rows: TasksRow[] = [];
  let from = 0;
  while (true) {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .order('id', { ascending: true })
      .range(from, from + REMOTE_PAGE_SIZE - 1);
    if (error) throw new Error(`拉取失败：${error.message}`);

    const page = (data ?? []) as TasksRow[];
    if (page.length === 0) break;
    rows.push(...page);
    // 服务端可能配置了比请求更小的 max-rows；按实际返回量前进，避免漏页。
    from += page.length;
  }
  return rows;
}

/**
 * 按 id 精确补拉单行。
 * Realtime 事件若只带部分列（REPLICA IDENTITY 非 full），用它换回完整版本，
 * 而不是把半行数据写进本地。
 */
export async function pullRemoteRow(userId: string, taskId: string): Promise<TasksRow | null> {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', userId)
    .eq('id', taskId)
    .maybeSingle();

  if (error) throw new Error(`补拉单条任务失败：${error.message}`);
  return (data as TasksRow | null) ?? null;
}

/**
 * 通过数据库函数执行条件写：只有 incoming.updated_at 更新时才覆盖。
 * 客户端先读后写会输给竞态，原子条件写才能保证旧请求不会回滚新数据。
 */
export async function pushRemoteRows(userId: string, tasks: Task[]): Promise<void> {
  const invalid = tasks.find((task) => !isTaskId(task.id));
  if (invalid) {
    throw new Error(`任务 ID 格式异常（${invalid.id}），请先导出备份再重新导入以修复数据`);
  }

  for (const batch of chunk(tasks, PUSH_BATCH_SIZE)) {
    const { error } = await supabase.rpc('sync_tasks', {
      p_rows: batch.map((task) => taskToRow(task, userId)),
    });
    if (error) throw new Error(`推送失败：${error.message}`);
  }
}
