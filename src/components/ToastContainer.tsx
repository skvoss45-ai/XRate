import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-5 right-4 z-[110] flex flex-col gap-2 max-w-xs w-full pointer-events-none">
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
          ) : (
            <Info className="h-4 w-4 text-blue-500 shrink-0" />
          );
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-2.5 rounded-xl bg-white dark:bg-[#161C2E] border border-[#E5E8F0] dark:border-[#26304B] px-3.5 py-2.5 shadow-lg text-sm text-[#101323] dark:text-slate-100"
            role="status"
          >
            {icon}
            <span className="flex-1 text-xs font-medium leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
