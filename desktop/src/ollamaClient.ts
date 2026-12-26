export interface OllamaStatus {
  available: boolean;
  models: string[];
  baseUrl: string;
}

export interface GroundedPassage {
  docName?: string;
  page: number;
  text: string;
  score: number;
}

export const DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434";

export async function checkOllamaStatus(
  baseUrl = DEFAULT_OLLAMA_URL,
  timeoutMs = 1500,
): Promise<OllamaStatus> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}/api/tags`, { signal: controller.signal });
    if (!res.ok) return { available: false, models: [], baseUrl };
    const data = (await res.json()) as { models?: Array<{ name?: string }> };
    const models = (data.models ?? [])
      .map((m) => m.name ?? "")
      .filter(Boolean);
    return { available: models.length > 0, models, baseUrl };
  } catch {
    return { available: false, models: [], baseUrl };
  } finally {
    clearTimeout(timer);
  }
}

export function buildGroundedRagPrompt(
  question: string,
  passages: GroundedPassage[],
  documentName: string,
): string {
  const contextBlocks = passages
    .slice(0, 6)
    .map((p) => (p.docName ? `[${p.docName} · Page ${p.page}] ${p.text}` : `[Page ${p.page}] ${p.text}`))
    .join("\n\n");

  return [
    "You are Folio, a strict local-first document assistant.",
    "Answer the user's question ONLY using the provided excerpts from the document(s).",
    "Reply in the same language as the user's question (English or Turkish).",
    "Keep the answer concise, direct, and cite the source page like (Page 2) or (filename · Page 2).",
    "If the excerpts do not contain the answer, say so plainly without guessing.",
    "",
    `Scope: ${documentName}`,
    "Excerpts:",
    contextBlocks,
    "",
    `Question: ${question}`,
    "Answer:",
  ].join("\n");
}

export async function askOllamaGrounded(options: {
  question: string;
  passages: GroundedPassage[];
  documentName: string;
  model: string;
  baseUrl?: string;
  timeoutMs?: number;
}): Promise<string | null> {
  const {
    question,
    passages,
    documentName,
    model,
    baseUrl = DEFAULT_OLLAMA_URL,
    timeoutMs = 20000,
  } = options;
  if (!passages.length || !model) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        prompt: buildGroundedRagPrompt(question, passages, documentName),
        options: { temperature: 0.1 },
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { response?: string };
    const text = (data.response ?? "").trim();
    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
