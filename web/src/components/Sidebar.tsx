import { Trash2, X } from 'lucide-react';
import { SAMPLE_QUESTIONS } from '../data/samples';

interface SidebarProps {
  onSelectQuestion: (question: string) => void;
  onClear: () => void;
  onClose: () => void;
  disabled: boolean;
  hasMessages: boolean;
}

export function Sidebar({
  onSelectQuestion,
  onClear,
  onClose,
  disabled,
  hasMessages,
}: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Support sidebar">
      <div className="sb-header">
        <div>
          <p className="sb-title">
            Telecom <span>Support</span>
          </p>
          <p className="sb-caption">RAG assistant · powered by Gemini</p>
        </div>
        <button
          type="button"
          className="sb-close-btn"
          onClick={onClose}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
        >
          <X size={15} />
        </button>
      </div>

      <hr className="sb-divider" />

      <p className="sb-eyebrow">Ask your AI</p>
      <p className="sb-subtext">Send a common support question.</p>

      <div className="sample-list">
        {SAMPLE_QUESTIONS.map((question) => (
          <button
            key={question}
            type="button"
            className="sample-btn"
            disabled={disabled}
            onClick={() => onSelectQuestion(question)}
          >
            <span>{question}</span>
          </button>
        ))}
      </div>

      <div className="sb-footer">
        <hr className="sb-divider" />
        <button
          type="button"
          className="clear-btn"
          disabled={!hasMessages || disabled}
          onClick={onClear}
        >
          <Trash2 size={14} />
          <span>Clear conversation</span>
        </button>
      </div>
    </aside>
  );
}
