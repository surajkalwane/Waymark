import { useCallback, useState } from 'react';
import type { ToastItem } from '../components/ToastHost';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

export function useToastNotifications() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback<AddToast>((tone, title, description) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((previous) => [...previous.slice(-3), { id, tone, title, description }]);
    setTimeout(() => {
      setToasts((previous) => previous.filter((toast) => toast.id !== id));
    }, 4600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  return { toasts, addToast, dismissToast };
}
