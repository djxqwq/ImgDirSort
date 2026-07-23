// 通知类型
export interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  timestamp: number;
}

// 通知状态管理
let notifications: Notification[] = [];
let listeners: Set<(notifications: Notification[]) => void> = new Set();

// 生成唯一ID
const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

// 添加通知
export function addNotification(notification: Omit<Notification, 'id' | 'timestamp'>) {
  const newNotification: Notification = {
    ...notification,
    id: generateId(),
    timestamp: Date.now()
  };
  
  notifications.push(newNotification);
  notifyListeners();
  
  // 自动移除通知（5秒后）
  setTimeout(() => {
    removeNotification(newNotification.id);
  }, 5000);
  
  return newNotification.id;
}

// 移除通知
export function removeNotification(id: string) {
  notifications = notifications.filter(n => n.id !== id);
  notifyListeners();
}

// 获取所有通知
export function getNotifications(): Notification[] {
  return [...notifications];
}

// 清除所有通知
export function clearAllNotifications() {
  notifications = [];
  notifyListeners();
}

// 订阅通知变化
export function subscribe(listener: (notifications: Notification[]) => void) {
  listeners.add(listener);
  listener(getNotifications());
  
  return () => {
    listeners.delete(listener);
  };
}

// 通知所有监听者
function notifyListeners() {
  listeners.forEach(listener => listener(getNotifications()));
}

// 便捷方法
export const notify = {
  success: (title: string, message: string) => 
    addNotification({ type: 'success', title, message }),
  
  error: (title: string, message: string) => 
    addNotification({ type: 'error', title, message }),
  
  warning: (title: string, message: string) => 
    addNotification({ type: 'warning', title, message }),
  
  info: (title: string, message: string) => 
    addNotification({ type: 'info', title, message })
};