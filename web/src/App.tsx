import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, PanelLeft } from 'lucide-react';
import { Hero } from './components/Hero';
import { MessageBubble } from './components/MessageBubble';
import { Sidebar } from './components/Sidebar';
import type { ChatMessage, SourceItem } from './types';

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 860 : true
  );

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const resizeTextarea = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  const askQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || isLoading) return;

    if (window.innerWidth < 860) {
      setSidebarOpen(false);
    }

    const userMsg: ChatMessage = {
      id: makeId(),
      role: 'user',
      content: question,
    };

    const assistantId = makeId();
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      sources: [],
      isStreaming: true,
    };

    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });

      if (!response.ok || !response.body) {
        let errorMessage = `Request failed (${response.status})`;
        try {
          const data = (await response.json()) as { error?: string };
          if (data.error) errorMessage = data.error;
        } catch {
          // Keep fallback status message
        }
        throw new Error(errorMessage);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const event of events) {
          const dataLine = event
            .split('\n')
            .find((line) => line.startsWith('data:'));
          if (!dataLine) continue;

          const payloadText = dataLine.slice(5).trim();
          if (!payloadText) continue;

          const payload = JSON.parse(payloadText) as
            | { type: 'sources'; sources: SourceItem[] }
            | { type: 'token'; text: string }
            | { type: 'error'; message: string }
            | { type: 'done' };

          if (payload.type === 'sources') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, sources: payload.sources } : m
              )
            );
          } else if (payload.type === 'token') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: m.content + payload.text }
                  : m
              )
            );
          } else if (payload.type === 'error') {
            throw new Error(payload.message);
          }
        }
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, isStreaming: false } : m
        )
      );
    } catch (err) {
      const errorText =
        err instanceof Error ? err.message : 'Something went wrong.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: `Unable to reach the assistant: ${errorText}`,
                isError: true,
                isStreaming: false,
              }
            : m
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void askQuestion(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void askQuestion(input);
    }
  };

  return (
    <div className={`app-shell ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
      <div
        className="sidebar-backdrop"
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <Sidebar
        onSelectQuestion={(q) => void askQuestion(q)}
        onClear={() => setMessages([])}
        onClose={() => setSidebarOpen(false)}
        disabled={isLoading}
        hasMessages={messages.length > 0}
      />

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-btn"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-label="Toggle sidebar"
              title="Toggle sidebar"
            >
              <PanelLeft size={16} />
            </button>
            <span className="topbar-label">telecom-support · gemini-helium</span>
          </div>

          <span className="status-pill">
            <span className="status-dot" />
            Edge Ready
          </span>
        </header>

        <main className="scroll-container">
          <div className="content-inner">
            <Hero />

            {messages.length > 0 && (
              <section className="messages-list" aria-label="Conversation">
                {messages.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} />
                ))}
              </section>
            )}

            <div ref={bottomRef} />
          </div>
        </main>

        <div className="composer-area">
          <form className="composer-form" onSubmit={handleSubmit}>
            <textarea
              ref={textareaRef}
              className="composer-input"
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                resizeTextarea(e.target);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Describe your issue…"
              disabled={isLoading}
              aria-label="Message input"
            />
            <button
              type="submit"
              className="send-btn"
              disabled={!input.trim() || isLoading}
              aria-label="Send message"
            >
              <ArrowUp size={18} strokeWidth={2.5} />
            </button>
          </form>
          <p className="composer-hint">
            Grounded in FAQ, resolved tickets, and telecom guide · Enter to send
          </p>
        </div>
      </div>
    </div>
  );
}
