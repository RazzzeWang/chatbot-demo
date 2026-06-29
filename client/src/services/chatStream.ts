import type { FileInfo } from '../types';
import { API_BASE } from './config';

type SSEHandler = (type: string, data: Record<string, unknown>) => void;

/**
 * Send a chat message and stream the response via SSE.
 * Calls onEvent for each SSE event received.
 * Returns an abort function to cancel the stream.
 */
export function sendChatMessage(
  params: {
    conversationId?: string | null;
    content: string;
    files?: FileInfo[];
  },
  onEvent: SSEHandler,
  onError?: (err: string) => void,
): () => void {
  const controller = new AbortController();
  let cancelled = false;

  (async () => {
    try {
      const response = await fetch(`${API_BASE}/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: params.conversationId || undefined,
          content: params.content,
          files: params.files?.map(f => ({ id: f.id })) || [],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({ error: response.statusText }));
        onError?.(errData.error || 'Request failed');
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        onError?.('No response body');
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (!cancelled) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Parse SSE events: data: {...}\n\n
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // Keep incomplete line in buffer

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const parsed = JSON.parse(line.slice(6));
              onEvent(parsed.type, parsed.data);
            } catch {
              // skip malformed JSON
            }
          }
        }
      }
    } catch (err: unknown) {
      if (!cancelled) {
        const msg = err instanceof Error ? err.message : 'Stream error';
        // Don't report abort errors
        if (msg !== 'The operation was aborted' && !msg.includes('abort')) {
          onError?.(msg);
        }
      }
    }
  })();

  return () => {
    cancelled = true;
    controller.abort();
  };
}
