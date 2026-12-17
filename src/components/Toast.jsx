import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

const ToastContext = createContext(null);

const TYPE_STYLES = {
  success: {
    container:
      'bg-white dark:bg-neutral-950 border-emerald-500/40 dark:border-emerald-400/30 text-[#0F172A] dark:text-[#F1F5F9]',
    iconWrap: 'bg-emerald-50 dark:bg-emerald-950/60 text-[#059669] dark:text-[#34D399]',
    Icon: CheckCircle2,
  },
  warning: {
    container:
      'bg-white dark:bg-neutral-950 border-orange-500/40 dark:border-orange-400/30 text-[#0F172A] dark:text-[#F1F5F9]',
    iconWrap: 'bg-orange-50 dark:bg-orange-950/60 text-[#EA580C] dark:text-[#FB923C]',
    Icon: AlertTriangle,
  },
  info: {
    container:
      'bg-white dark:bg-neutral-950 border-blue-500/40 dark:border-blue-400/30 text-[#0F172A] dark:text-[#F1F5F9]',
    iconWrap: 'bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-400',
    Icon: Info,
  },
};

export function ToastProvider({ children }) {
  const { t } = useLanguage();
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'info', duration = 3600) => {
      if (!message) return null;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, type }]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
      return id;
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, removeToast }}>
      {children}
      <div
        data-toast-container="true"
        aria-live="polite"
        aria-atomic="true"
        className="no-print fixed bottom-4 end-4 z-50 flex flex-col gap-2 max-w-[calc(100vw-2rem)] sm:max-w-sm pointer-events-none"
      >
        {toasts.map((toast) => {
          const style = TYPE_STYLES[toast.type] || TYPE_STYLES.info;
          const IconComponent = style.Icon;
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-center gap-3 px-3.5 py-3 rounded-xl border shadow-lg backdrop-blur-sm animate-step-in transition-colors duration-300 ${style.container}`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.iconWrap}`}
              >
                <IconComponent className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium leading-snug flex-1">{toast.message}</p>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                aria-label={t('toastDismissLabel')}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return context;
}

export default ToastProvider;
