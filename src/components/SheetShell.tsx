import type { ReactNode, RefObject } from 'react';
import { XIcon } from './icons';

interface SheetShellProps {
  title: string;
  /** aria-labelledby 指向的标题 id */
  titleId: string;
  /** 标题下方的次级说明（如子任务弹层的所属任务名） */
  subtitle?: string;
  onClose: () => void;
  /** 写入/导入进行中：点遮罩不允许关闭（防面板卸载后结果不可见） */
  overlayLocked?: boolean;
  /** 提交进行中：禁用关闭按钮 */
  closeDisabled?: boolean;
  closeLabel?: string;
  /** useDialog 返回的 ref（Esc / 滚动锁 / 焦点圈定由调用方持有） */
  dialogRef: RefObject<HTMLDivElement | null>;
  /** 长内容弹层的最大高度；不传则高度随内容（如登录弹层） */
  maxHeightClass?: 'max-h-[92dvh]' | 'max-h-[80dvh]';
  /** 容器底部安全区内边距；有常驻底部操作条的表单自己处理，不开这个 */
  bottomSafeArea?: boolean;
  children: ReactNode;
}

/**
 * 底部弹层统一外壳：遮罩 + 圆角容器 + 拖动柄 + 标题栏 + 关闭按钮。
 * 四个弹层（任务表单 / 子任务 / 设置 / 登录）此前各自复制了同一套结构。
 */
export function SheetShell({
  title,
  titleId,
  subtitle,
  onClose,
  overlayLocked = false,
  closeDisabled = false,
  closeLabel = '关闭',
  dialogRef,
  maxHeightClass,
  bottomSafeArea = false,
  children,
}: SheetShellProps) {
  const scrollClass = maxHeightClass ? `${maxHeightClass} overflow-y-auto overscroll-contain` : '';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm dark:bg-black/60"
        onClick={() => {
          if (!overlayLocked) onClose();
        }}
        role="presentation"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`sheet-enter relative w-full max-w-md rounded-t-2xl bg-white px-4 pt-3 shadow-2xl outline-none dark:bg-slate-900 ${scrollClass}`}
        style={
          bottomSafeArea
            ? { paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 20px))' }
            : undefined
        }
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />

        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-500">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            aria-label={closeLabel}
            className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 disabled:opacity-40 dark:text-slate-500 dark:hover:bg-slate-800"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
