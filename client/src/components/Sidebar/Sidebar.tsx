import { clsx } from 'clsx';
import { ConversationList } from './ConversationList';
import type { Conversation } from '../../types';

interface SProps {
  open: boolean; conversations: Conversation[]; currentConversationId: string | null;
  onSelectConversation: (id: string) => void; onDeleteConversation: (id: string) => void; onNewChat: () => void;
}

export function Sidebar({ open, conversations, currentConversationId, onSelectConversation, onDeleteConversation, onNewChat }: SProps) {
  return (
    <aside className={clsx(
      'flex flex-col h-full bg-[#0c0c18] shrink-0 transition-all duration-300 ease-out border-r border-white/[0.06]',
      open ? 'w-72' : 'w-0 overflow-hidden border-r-0'
    )}>
      <ConversationList
        conversations={conversations} currentId={currentConversationId}
        onSelect={onSelectConversation} onDelete={onDeleteConversation} onNewChat={onNewChat}
      />
      <div className="flex items-center justify-center px-5 py-3 border-t border-white/[0.06]">
        <span className="text-[10px] text-gray-600 font-medium tracking-wider uppercase">Qwen AI</span>
      </div>
    </aside>
  );
}
