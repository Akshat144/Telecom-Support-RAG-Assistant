import { formatDocs, retrieveContext, type KnowledgeDoc } from './retriever';

export interface ChatEnv {
  GEMINI_API_KEY: string;
}

const GEMINI_MODEL = 'gemini-helium';
const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions?alt=sse';

const SYSTEM_PROMPT = `You are a helpful and professional telecom customer care assistant.
Your job is to help customers resolve technical issues with their mobile service.

Use ONLY the context below to answer the customer's question.
The context comes from three sources:
- FAQ entries (general policy and how-to information)
- Past support tickets (real resolved cases with step-by-step resolutions)
- Telecom user guide chunks (reference documentation)

If the context does not contain enough information to answer confidently, say so clearly and suggest the customer call 611 or use the MyTelecom app.

Context:
{context}`;

function toSourceSummary(doc: KnowledgeDoc) {
  return {
    id: doc.id,
    source: doc.source,
    title: doc.title,
    category: doc.category,
    excerpt: doc.content.length > 220 ? `${doc.content.slice(0, 220)}…` : doc.content,
  };
}

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function handleChatRequest(request: Request, env: ChatEnv): Promise<Response> {
  if (!env.GEMINI_API_KEY) {
    return jsonError(
      'GEMINI_API_KEY is not configured. Add it in Cloudflare environment variables/secrets (or web/.dev.vars locally).',
      500
    );
  }

  let body: { question?: string };
  try {
    body = (await request.json()) as { question?: string };
  } catch {
    return jsonError('Invalid JSON request body.', 400);
  }

  const question = (body.question ?? '').trim();
  if (!question) {
    return jsonError('Please provide a non-empty question.', 400);
  }

  const docs = retrieveContext(question, 3, 3, 3);
  const formattedContext = formatDocs(docs);
  const systemInstruction = SYSTEM_PROMPT.replace('{context}', formattedContext);

  const geminiResponse = await fetch(GEMINI_ENDPOINT, {
    method: 'POST',
    headers: {
      'x-goog-api-key': env.GEMINI_API_KEY,
      'Content-Type': 'application/json',
      'Api-Revision': '2026-05-20',
    },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input: question,
      stream: true,
      store: false,
    }),
  });

  if (!geminiResponse.ok || !geminiResponse.body) {
    const errText = await geminiResponse.text().catch(() => 'Unknown upstream error');
    return jsonError(`Gemini API error (${geminiResponse.status}): ${errText}`, 502);
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      // Send retrieved sources immediately so the UI can display citations
      send({ type: 'sources', sources: docs.map(toSourceSummary) });

      const reader = geminiResponse.body!.getReader();
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (!data || data === '[DONE]') continue;

            try {
              const parsed = JSON.parse(data) as {
                event_type?: string;
                delta?: { type?: string; text?: string };
                error?: { message?: string };
              };
              if (parsed.event_type === 'step.delta' && parsed.delta?.type === 'text' && parsed.delta.text) {
                send({ type: 'token', text: parsed.delta.text });
              } else if (parsed.error?.message) {
                send({ type: 'error', message: parsed.error.message });
              }
            } catch {
              // Ignore malformed partial SSE frames
            }
          }
        }
        send({ type: 'done' });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Stream interrupted';
        send({ type: 'error', message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
