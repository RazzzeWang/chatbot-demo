import { useEffect, useRef } from 'react';
import { MessageItem } from './MessageItem';
import { EmptyState } from './EmptyState';
import type { Message } from '../../types';

interface MLProps {
  messages: Message[]; streaming: boolean; streamContent: string; streamMsgId: string | null;
}

export function MessageList({ messages, streaming, streamContent, streamMsgId }: MLProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, streamContent]);

  if (messages.length === 0 && !streaming) return <EmptyState />;

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <div className="flex flex-col mx-auto w-full max-w-3xl px-6 py-6 gap-5">
        {messages.map(m => <MessageItem key={m.id} message={m} />)}
        {streaming && streamMsgId && <MessageItem message={{ id: streamMsgId, role: 'assistant', content: streamContent, timestamp: new Date().toISOString() }} isStreaming streamContent={streamContent} />}
        <div ref={ref} />
      </div>
    </div>
  );
}
