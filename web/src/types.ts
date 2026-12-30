export interface SourceItem {
  id: string;
  source: 'faq' | 'ticket' | 'guide';
  title: string;
  category?: string;
  excerpt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: SourceItem[];
  isError?: boolean;
  isStreaming?: boolean;
}
