import { useCallback, useRef, useState, type ReactNode } from 'react';
import { ToastContext } from '../hooks/useToast';

type ToastTone = 'error' | 'success';

type Toast = {
  id: number;
  message: string;
  tone: ToastTone;
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts(current => current.filter(t => t.id !== id));
  }, []);

  const push = useCallback((message: string, tone: ToastTone) => {
    const id = ++idRef.current;
    setToasts(current => [...current, { id, message, tone }]);
    window.setTimeout(() => dismiss(id), 5000);
  }, [dismiss]);

  const showError = useCallback((message: string) => push(message, 'error'), [push]);
  const showSuccess = useCallback((message: string) => push(message, 'success'), [push]);

  return (
    <ToastContext.Provider value={{ showError, showSuccess }}>
      {children}
      <div
        className="fixed bottom-4 right-4 left-4 sm:left-auto z-[100] flex flex-col gap-2 sm:max-w-sm sm:w-auto"
        aria-live="polite"
      >
        {toasts.map(toast => (
          <div
            key={toast.id}
            role="alert"
            className={`rounded-lg shadow-lg px-4 py-3 text-sm font-medium flex items-start justify-between gap-3 ${
              toast.tone === 'error'
                ? 'bg-red-600 dark:bg-red-700 text-white'
                : 'bg-green-700 dark:bg-green-800 text-white'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="shrink-0 -m-1 min-h-8 min-w-8 flex items-center justify-center rounded hover:bg-black/10 cursor-pointer"
              aria-label="Benachrichtigung schließen"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
