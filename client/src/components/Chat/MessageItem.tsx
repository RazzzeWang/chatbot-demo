import { User, Bot } from 'lucide-react';
import { clsx } from 'clsx';
import { MarkdownRenderer } from './MarkdownRenderer';
import { FilePreviewInline } from './FilePreviewInline';
import type { Message } from '../../types';

interface MIProps { message: Message; isStreaming?: boolean; streamContent?: string; }

export function MessageItem({ message, isStreaming, streamContent }: MIProps) {
  const isUser = message.role === 'user';
  const content = isStreaming ? streamContent || '' : message.content;

  return (
    <div className={clsx('flex gap-4 animate-fade-in', isUser ? 'flex-row-reverse' : 'flex-row')}>
      <div className={clsx('flex items-center justify-center w-9 h-9 rounded-2xl shrink-0 shadow-sm mt-0.5',
        isUser ? 'bg-gradient-to-br from-indigo-500 to-purple-600 shadow-indigo-500/20' : 'bg-white/[0.06]'
      )}>
        {isUser ? <User size={18} className="text-white" /> : <Bot size={18} className="text-gray-400" />}
      </div>

      <div className={clsx('flex flex-col max-w-[75%]', isUser ? 'items-end' : 'items-start')}>
        <div className={clsx('rounded-2xl px-5 py-3.5',
          isUser ? 'bg-indigo-500/15 border border-indigo-500/20 text-gray-100 rounded-tr-sm' : 'bg-white/[0.04] border border-white/[0.06] rounded-tl-sm'
        )}>
          {message.files && message.files.length > 0 && <div className="mb-3"><FilePreviewInline files={message.files} readonly /></div>}
          {content ? (
            isUser ? <p className="text-sm leading-relaxed text-gray-200 whitespace-pre-wrap">{content}</p>
                   : <MarkdownRenderer content={content} isStreaming={isStreaming} />
          ) : isStreaming ? (
            <div className="flex items-center gap-1.5 py-2">
              {[0, 200, 400].map(d => <span key={d} className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: `${d}ms` }} />)}
            </div>
          ) : null}
        </div>
        <span className={clsx('text-[11px] text-gray-700 mt-1.5 px-1', isUser ? 'text-right' : 'text-left')}>
          {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    </div>
  );
}
