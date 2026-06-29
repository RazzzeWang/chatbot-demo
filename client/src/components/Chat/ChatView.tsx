import { MessageList } from './MessageList';
import { MessageInput } from './MessageInput';
import type { Message, FileInfo } from '../../types';

interface CVProps {
  messages: Message[]; streaming: boolean; streamContent: string; streamMsgId: string | null;
  onSend: (c: string, files?: FileInfo[]) => void; disabled?: boolean;
}

export function ChatView({ messages, streaming, streamContent, streamMsgId, onSend, disabled }: CVProps) {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <MessageList messages={messages} streaming={streaming} streamContent={streamContent} streamMsgId={streamMsgId} />
      <MessageInput onSend={onSend} disabled={disabled} />
    </div>
  );
}
