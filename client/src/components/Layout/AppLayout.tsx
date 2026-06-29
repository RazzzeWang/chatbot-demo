import { useState } from 'react';
import { Header } from './Header';
import { Sidebar } from '../Sidebar/Sidebar';
import { ChatView } from '../Chat/ChatView';
import { FileManagerView } from '../Files/FileManagerView';
import type { ViewMode } from '../../types';
import { useChat } from '../../hooks/useChat';

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('chat');

  const {
    conversations, currentId, messages, streaming, streamContent, streamMsgId,
    sendMessage, selectConversation, newChat, deleteConv,
  } = useChat();

  return (
    <div className="flex flex-col w-full h-full bg-[#07070d]">
      <Header
        view={viewMode} onViewChange={setViewMode}
        sidebar={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          open={sidebarOpen}
          conversations={conversations}
          currentConversationId={currentId}
          onSelectConversation={selectConversation}
          onDeleteConversation={deleteConv}
          onNewChat={newChat}
        />

        <main className="flex flex-col flex-1 min-w-0">
          {viewMode === 'chat' ? (
            <ChatView
              messages={messages}
              streaming={streaming}
              streamContent={streamContent}
              streamMsgId={streamMsgId}
              onSend={sendMessage}
            />
          ) : (
            <FileManagerView />
          )}
        </main>
      </div>
    </div>
  );
}
