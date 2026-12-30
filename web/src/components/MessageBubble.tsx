import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Radio,
  User,
} from 'lucide-react';
import type { ChatMessage } from '../types';

interface MessageBubbleProps {
  message: ChatMessage;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);

  const isUser = message.role === 'user';
  const hasSources = Boolean(message.sources && message.sources.length > 0);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <article
      className={`message-card ${isUser ? 'user' : 'assistant'} ${
        message.isError ? 'error' : ''
      }`}
    >
      <div className={`avatar ${isUser ? 'user' : 'assistant'}`} aria-hidden="true">
        {isUser ? <User size={16} /> : <Radio size={16} />}
      </div>

      <div className="message-body">
        <div className="message-meta">
          <span className="message-role">{isUser ? 'You' : 'Assistant'}</span>
          {!isUser && message.content && !message.isStreaming && (
            <button type="button" className="copy-btn" onClick={handleCopy}>
              {copied ? <Check size={12} /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}
        </div>

        <div className="markdown-content">
          {!message.content && message.isStreaming ? (
            <div className="thinking-row">
              <span>Searching knowledge base</span>
              <span className="streaming-cursor" />
            </div>
          ) : (
            <>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content}
              </ReactMarkdown>
              {message.isStreaming && <span className="streaming-cursor" />}
            </>
          )}
        </div>

        {!isUser && hasSources && (
          <div className="sources-wrap">
            <button
              type="button"
              className="sources-toggle"
              onClick={() => setSourcesOpen((prev) => !prev)}
            >
              {sourcesOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>
                {message.sources!.length} retrieved context sources
              </span>
            </button>

            {sourcesOpen && (
              <div className="sources-grid">
                {message.sources!.map((src) => (
                  <div key={src.id} className="source-chip">
                    <span className={`source-badge ${src.source}`}>{src.source}</span>
                    <p className="source-title">{src.title}</p>
                    <p className="source-excerpt">{src.excerpt}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
