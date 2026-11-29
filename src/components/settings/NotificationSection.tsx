import { useState } from 'react';
import {
  getNotificationState,
  requestNotificationPermission,
  sendTestNotification,
  type NotificationPermissionState,
} from '../../utils/ddlNotify';
import type { Notify } from '../Toast';
import { ACTION_BUTTON_CLASS, SECTION_HINT_CLASS, SECTION_TITLE_CLASS } from './constants';

interface NotificationSectionProps {
  notify: Notify;
}

/** 通知提醒：系统通知权限申请（必须在用户点击手势中调用） */
export function NotificationSection({ notify }: NotificationSectionProps) {
  // 通知权限状态（打开面板时读取当前值，请求后刷新）
  const [notifyState, setNotifyState] = useState<NotificationPermissionState>(() =>
    getNotificationState(),
  );

  const handleEnableNotification = async () => {
    const state = await requestNotificationPermission();
    setNotifyState(state);

    if (state === 'granted') {
      notify('通知权限已开启', 'success');
      void sendTestNotification();
    } else if (state === 'denied') {
      notify('通知权限被拒绝，请在浏览器网站设置里手动开启', 'error');
    } else {
      notify('当前浏览器不支持系统通知', 'error');
    }
  };

  return (
    <section className="mt-5">
      <h3 className={SECTION_TITLE_CLASS}>通知提醒</h3>
      <p className={SECTION_HINT_CLASS}>
        开启后，任务距离 DDL 不足 24
        小时会弹系统通知。仅应用/页面打开或挂在后台时生效，彻底关闭后无法推送。
      </p>
      <button
        type="button"
        onClick={() => void handleEnableNotification()}
        disabled={notifyState === 'granted'}
        className={`${ACTION_BUTTON_CLASS} mt-2 w-full`}
      >
        {notifyState === 'granted' ? '通知已开启' : '开启通知'}
      </button>
      {notifyState === 'denied' && (
        <p className="mt-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
          通知权限已被拒绝，请在浏览器「网站设置 → 通知」里手动改为允许。
        </p>
      )}
    </section>
  );
}
