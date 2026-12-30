# Telecom Support RAG Assistant

A Retrieval-Augmented Generation (RAG) customer care chatbot for telecom support. It answers questions about mobile connectivity, billing, SIM issues, and roaming by retrieving relevant context from three knowledge sources and streaming responses with `gemini-helium` via the [Gemini API](https://ai.google.dev/).

Built with **React + Vite** and **Cloudflare Workers with Static Assets** (also compatible with Pages Functions) for fast, always-on edge hosting with zero sleep/reload cycles.

## Architecture

```
User question (React + Vite UI)
     │
     ▼
POST /api/chat  (Cloudflare Worker / Pages Function)
     │
     ▼
BM25 Edge Retriever (top-3 from each collection)
  ├── faq      (25 FAQ entries from data/faq.csv)
  ├── tickets  (19 resolved support tickets from data/tickets.db)
  └── guides   (37 PDF guide chunks from data/telecom_guide.pdf)
     │
     ▼
System Prompt + Context → gemini-helium (Gemini Interactions API SSE) → Answer + Citations
```

## Project Structure

```
Telecom-Support-RAG-Assistant/
├── web/
│   ├── src/
│   │   ├── App.tsx                 # Main chat app and SSE streaming client
│   │   ├── index.css               # Theme and responsive layout
│   │   ├── types.ts                # Shared message and source types
│   │   ├── data/samples.ts         # One-click sample support questions
│   │   └── components/
│   │       ├── Hero.tsx            # Terminal-chrome hero and feature strip
│   │       ├── Sidebar.tsx         # Collapsible sidebar with sample prompts
│   │       └── MessageBubble.tsx   # Markdown replies, copy button, citations
│   ├── worker/
│   │   └── index.ts                # Cloudflare Worker entry point (/api/chat + assets)
│   ├── functions/
│   │   ├── api/chat.ts             # Cloudflare Pages Function wrapper
│   │   ├── lib/chat-handler.ts     # Shared Gemini RAG streaming handler
│   │   ├── lib/retriever.ts        # Edge BM25 retriever across 3 collections
│   │   └── data/knowledge.json     # Pre-exported static knowledge bundle
│   ├── wrangler.jsonc              # Cloudflare Workers Static Assets config
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsconfig.functions.json
│   ├── vite.config.ts
│   └── .dev.vars.example
├── scripts/
│   └── export_knowledge.py         # Exports data/ → web/functions/data/knowledge.json
├── data/
│   ├── faq.csv                     # FAQ question/answer pairs
│   ├── tickets.db                  # SQLite database of resolved support tickets
│   ├── telecom_guide.pdf           # Telecom user guide
│   ├── seed_tickets.py             # Script to seed the tickets database
│   └── generate_pdf.py             # Script to regenerate the telecom guide PDF
└── README.md
```

## Prerequisites

- Node.js 18+
- A [Gemini API key](https://aistudio.google.com/apikey)
- [uv](https://docs.astral.sh/uv/) or Python 3.11+ with `pypdf` (only needed when updating `data/`)

## Local Development

```bash
cd web
cp .dev.vars.example .dev.vars   # add your GEMINI_API_KEY
npm install
npm run build
npm run pages:dev                 # serves UI + /api/chat on http://localhost:8788
```

## Deploying to Cloudflare Workers

1. Connect this GitHub repository in **Cloudflare Dashboard → Workers & Pages → Create application**.
2. Set the build settings:
   - **Root directory:** `web`
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
3. Under **Settings → Variables and Secrets**, add `GEMINI_API_KEY` as a Secret.
4. Deploy — Cloudflare serves both the static Vite bundle (`./dist`) and `/api/chat`.

## Updating the Knowledge Base

Whenever `data/faq.csv`, `data/tickets.db`, or `data/telecom_guide.pdf` changes, regenerate the bundled JSON and push:

```bash
# Optional: regenerate seed data
python data/seed_tickets.py
python data/generate_pdf.py

# Export to web/functions/data/knowledge.json
uv run --no-project --with pypdf python3 scripts/export_knowledge.py
```
