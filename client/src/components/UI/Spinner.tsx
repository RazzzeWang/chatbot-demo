import { clsx } from 'clsx';

interface SProps { size?: 'sm' | 'md' | 'lg'; className?: string; }
export function Spinner({ size = 'md', className }: SProps) {
  const m = { sm: 'w-4 h-4', md: 'w-5 h-5', lg: 'w-8 h-8' };
  return (
    <div className={clsx('flex items-center justify-center', className)}>
      <svg className={clsx('animate-spin', m[size])} viewBox="0 0 24 24" fill="none">
        <circle className="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
        <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
      </svg>
    </div>
  );
}
