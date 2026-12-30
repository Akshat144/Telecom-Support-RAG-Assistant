import { Database, MessageSquare, Shield } from 'lucide-react';

export function Hero() {
  return (
    <>
      <section className="hero">
        <div className="hero-chrome">
          <span className="hero-dot" style={{ background: '#ff5f57' }} />
          <span className="hero-dot" style={{ background: '#febc2e' }} />
          <span className="hero-dot" style={{ background: '#28c840' }} />
          <span className="hero-tab">telecom-support · ai care</span>
        </div>
        <div className="hero-body">
          <p className="hero-eyebrow">Telecom Support / RAG Assistant</p>
          <h1>
            Customer Care <mark>Assistant</mark>
          </h1>
          <p>
            Get grounded answers for mobile data, billing, SIM issues, roaming,
            Wi-Fi calling, and device support using your telecom knowledge base.
          </p>
        </div>
      </section>

      <div className="feature-strip">
        <div className="metric-row">
          <div className="info-card">
            <div className="icon">
              <Database size={15} />
            </div>
            <strong>Knowledge sources</strong>
            <span>FAQ, resolved tickets, and PDF guide</span>
          </div>
          <div className="info-card">
            <div className="icon">
              <MessageSquare size={15} />
            </div>
            <strong>Answer style</strong>
            <span>Support-focused and context-aware</span>
          </div>
          <div className="info-card">
            <div className="icon">
              <Shield size={15} />
            </div>
            <strong>Best for</strong>
            <span>Connectivity, billing, SIM, and roaming</span>
          </div>
        </div>
      </div>
    </>
  );
}
