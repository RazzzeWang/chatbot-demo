import { MessageSquare, Plus, Trash2, Bot } from 'lucide-react';
import { clsx } from 'clsx';
import type { Conversation } from '../../types';

interface CLProps {
  conversations: Conversation[]; currentId: string | null;
  onSelect: (id: string) => void; onDelete: (id: string) => void; onNewChat: () => void;
}

export function ConversationList({ conversations, currentId, onSelect, onDelete, onNewChat }: CLProps) {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex items-center justify-between px-4 py-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-md shadow-indigo-500/20">
            <span className="text-xs font-bold text-white">AI</span>
          </div>
          <h2 className="text-sm font-semibold text-gray-200">Conversations</h2>
        </div>
        <button onClick={onNewChat}
          className="flex items-center justify-center w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 transition-all border border-indigo-500/20">
          <Plus size={16} />
        </button>
      </div>

      <div className="flex flex-col flex-1 overflow-y-auto p-2 gap-1">
        {conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center flex-1 text-gray-600 px-4 text-center">
            <Bot size={28} className="mb-3 opacity-30" />
            <p className="text-xs font-medium text-gray-500">No conversations yet</p>
            <p className="text-[11px] text-gray-600 mt-1">Click + to start</p>
          </div>
        ) : conversations.map(c => (
          <div key={c.id} onClick={() => onSelect(c.id)}
            className={clsx('group flex items-center gap-3 px-3 py-3 rounded-xl cursor-pointer transition-all duration-150',
              currentId === c.id ? 'bg-indigo-500/10 text-indigo-200 border border-indigo-500/15' : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.04] border border-transparent'
            )}>
            <div className={`flex items-center justify-center w-8 h-8 rounded-xl shrink-0 ${currentId === c.id ? 'bg-indigo-500/20' : 'bg-white/[0.05]'}`}>
              <MessageSquare size={14} className="opacity-60" />
            </div>
            <div className="flex flex-col flex-1 min-w-0 gap-0.5">
              <p className="text-sm font-medium truncate leading-snug">{c.title}</p>
              <span className="text-[11px] text-gray-600">{c.messageCount} msg{c.messageCount !== 1 ? 's' : ''}</span>
            </div>
            <button onClick={(e) => { e.stopPropagation(); onDelete(c.id); }}
              className="flex items-center justify-center w-7 h-7 rounded-lg opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all">
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
