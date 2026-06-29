import { clsx } from 'clsx';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface BProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: ReactNode; loading?: boolean;
}

export function Button({ children, variant = 'primary', icon, loading, className, disabled, ...props }: BProps) {
  return (
    <button className={clsx(
      'inline-flex items-center justify-center gap-2 h-8 px-2 rounded-lg text-xs font-medium transition-all duration-150',
      'focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-40 disabled:cursor-not-allowed',
      { 'bg-indigo-500 text-white hover:bg-indigo-400 active:scale-[0.97] shadow-sm shadow-indigo-500/20': variant === 'primary',
        'bg-white/[0.06] text-gray-300 hover:bg-white/[0.10] border border-white/[0.08] active:scale-[0.97]': variant === 'secondary',
        'text-gray-500 hover:text-gray-200 hover:bg-white/[0.06] active:scale-[0.97]': variant === 'ghost',
        'text-red-400 hover:text-red-300 hover:bg-red-500/10 active:scale-[0.97]': variant === 'danger',
      }, className
    )} disabled={disabled || loading} {...props}>
      {loading ? (
        <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
        </svg>
      ) : icon ? <span className="flex items-center">{icon}</span> : null}
      {children}
    </button>
  );
}
