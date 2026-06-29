import { MessageSquare, FolderKanban, PanelLeftClose, PanelLeft } from 'lucide-react';
import type { ViewMode } from '../../types';

interface HProps {
  view: ViewMode; onViewChange: (v: ViewMode) => void;
  sidebar: boolean; onToggle: () => void;
}

export function Header({ view, onViewChange, sidebar, onToggle }: HProps) {
  return (
    <header className="flex items-center justify-between h-14 px-5 shrink-0 bg-[#07070d]/90 backdrop-blur-xl border-b border-white/[0.06]">
      <div className="flex items-center gap-3">
        <button onClick={onToggle}
          className="flex items-center justify-center w-8 h-8 rounded-lg text-gray-500 hover:text-gray-200 hover:bg-white/[0.06] transition-all">
          {sidebar ? <PanelLeftClose size={18} /> : <PanelLeft size={18} />}
        </button>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/25">
            <MessageSquare size={16} className="text-white" />
          </div>
          <span className="text-base font-bold gradient-text">AI Chat</span>
        </div>
      </div>

      <div className="flex bg-white/[0.04] rounded-xl p-0.5 border border-white/[0.06]">
        <button
          onClick={() => onViewChange('chat')}
          className={`flex items-center gap-2 h-8 px-5 rounded-lg text-xs font-medium transition-all duration-150 ${
            view === 'chat' ? 'bg-[#1a1a30] text-indigo-300 shadow-sm' : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          <MessageSquare size={14} />
          Chat
        </button>
        <button
          onClick={() => onViewChange('files')}
          className={`flex items-center gap-2 h-8 px-5 rounded-lg text-xs font-medium transition-all duration-150 ${
            view === 'files' ? 'bg-[#1a1a30] text-indigo-300 shadow-sm' : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          <FolderKanban size={14} />
          Files
        </button>
      </div>
    </header>
  );
}
