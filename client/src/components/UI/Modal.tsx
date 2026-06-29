import { useEffect, useRef, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { X } from 'lucide-react';

interface MProps { open: boolean; onClose: () => void; title?: string; children: ReactNode; className?: string; }

export function Modal({ open, onClose, title, children, className }: MProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [open]);
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; if (open) window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [open, onClose]);
  if (!open) return null;

  return (
    <div ref={ref} className="fixed inset-0 z-50 flex items-center justify-center p-8 bg-black/70 backdrop-blur-sm"
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className={clsx('flex flex-col bg-[#111122] rounded-2xl border border-white/[0.08] shadow-2xl w-full max-w-md animate-fade-in', className)}>
        {title && (
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06] shrink-0">
            <h2 className="text-sm font-semibold text-gray-100">{title}</h2>
            <button onClick={onClose} className="flex items-center justify-center w-7 h-7 rounded-lg text-gray-500 hover:text-gray-200 hover:bg-white/[0.06]"><X size={15} /></button>
          </div>
        )}
        <div className="p-5">{!title && <button onClick={onClose} className="absolute top-3 right-3 flex items-center justify-center w-7 h-7 rounded-lg text-gray-500 hover:text-gray-200 hover:bg-white/[0.06]"><X size={15} /></button>}{children}</div>
      </div>
    </div>
  );
}
