import { useState, useCallback, useRef, useEffect } from 'react';
import type { Message, Conversation, FileInfo } from '../types';
import { sendChatMessage } from '../services/chatStream';
import * as api from '../services/api';

export function useChat() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [streamContent, setStreamContent] = useState('');
  const [streamMsgId, setStreamMsgId] = useState<string | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  const chunkBufRef = useRef('');
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load conversations on mount
  useEffect(() => {
    api.listConversations().then(list => setConversations(list as Conversation[])).catch(() => {});
  }, []);

  const startFlushTimer = useCallback(() => {
    if (flushTimerRef.current) return;
    flushTimerRef.current = setInterval(() => {
      if (chunkBufRef.current) {
        const buf = chunkBufRef.current;
        chunkBufRef.current = '';
        setStreamContent(prev => prev + buf);
      }
    }, 120);
  }, []);

  const stopFlushTimer = useCallback(() => {
    if (flushTimerRef.current) {
      clearInterval(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (chunkBufRef.current) {
      const buf = chunkBufRef.current;
      chunkBufRef.current = '';
      setStreamContent(prev => prev + buf);
    }
  }, []);

  const sendMessage = useCallback((content: string, files?: FileInfo[]) => {
    cancelRef.current?.();

    if (!currentId) {
      const tmp: Message = {
        id: `tmp-${Date.now()}`,
        role: 'user', content, files,
        timestamp: new Date().toISOString(),
      };
      setMessages(p => [...p, tmp]);
    }

    setStreaming(true);
    setStreamContent('');
    setStreamMsgId(null);
    chunkBufRef.current = '';
    startFlushTimer();

    const cancel = sendChatMessage(
      { conversationId: currentId, content, files },
      (type, data) => {
        switch (type) {
          case 'chat:userMessage': {
            const d = data as { message: Message; conversationId: string };
            setMessages(p => {
              const idx = p.findIndex(m => m.id.startsWith('tmp-'));
              if (idx >= 0) { const c = [...p]; c[idx] = d.message; return c; }
              return [...p, d.message];
            });
            if (d.conversationId && !currentId) setCurrentId(d.conversationId);
            break;
          }
          case 'chat:aiStart': {
            const d = data as { messageId: string; conversationId: string };
            setStreamMsgId(d.messageId);
            if (d.conversationId) setCurrentId(d.conversationId);
            break;
          }
          case 'chat:chunk': {
            chunkBufRef.current += (data as { content: string }).content;
            break;
          }
          case 'chat:done': {
            stopFlushTimer();
            const d = data as { message: Message; conversation: Conversation };
            setMessages(p => [...p, d.message]);
            setStreamContent('');
            setStreamMsgId(null);
            setStreaming(false);
            setConversations(p => {
              const e = p.find(c => c.id === d.conversation.id);
              return e
                ? p.map(c => c.id === d.conversation.id
                  ? { ...c, messageCount: c.messageCount + 1, updatedAt: d.conversation.updatedAt }
                  : c)
                : [{ ...d.conversation, messageCount: 1 }, ...p];
            });
            break;
          }
          case 'chat:error': {
            stopFlushTimer();
            setStreaming(false);
            setStreamContent('');
            setStreamMsgId(null);
            break;
          }
        }
      },
      (err) => {
        stopFlushTimer();
        console.error('SSE error:', err);
        setStreaming(false);
        setStreamContent('');
        setStreamMsgId(null);
      },
    );

    cancelRef.current = cancel;
  }, [currentId, startFlushTimer, stopFlushTimer]);

  const selectConversation = useCallback(async (id: string) => {
    cancelRef.current?.();
    stopFlushTimer();
    setCurrentId(id);
    setMessages([]);
    setStreamContent('');
    setStreaming(false);
    try {
      const c = await api.getConversation(id);
      if ((c as Conversation).messages) setMessages((c as Conversation).messages!);
    } catch {}
  }, [stopFlushTimer]);

  const newChat = useCallback(async () => {
    try {
      const conv = await api.createConversationAPI();
      setConversations(p => [conv as Conversation, ...p]);
    } catch {}
  }, []);

  const deleteConv = useCallback(async (id: string) => {
    cancelRef.current?.();
    setConversations(p => p.filter(c => c.id !== id));
    if (currentId === id) {
      setCurrentId(null);
      setMessages([]);
    }
    try { await api.deleteConversationAPI(id); } catch {}
  }, [currentId]);

  return {
    conversations, currentId, messages, streaming, streamContent, streamMsgId,
    sendMessage, selectConversation, newChat, deleteConv,
  };
}
