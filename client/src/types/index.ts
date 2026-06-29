export interface FileInfo {
  id: string; originalName: string; mimeType: string; size: number;
  relativePath: string; uploadedAt: string; processed: boolean; updatedAt?: string;
}
export interface Message {
  id: string; role: 'user' | 'assistant'; content: string;
  files?: FileInfo[]; timestamp: string;
}
export interface Conversation {
  id: string; title: string; messageCount: number;
  createdAt: string; updatedAt: string; messages?: Message[];
}
export type ViewMode = 'chat' | 'files';
