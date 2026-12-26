import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp, BookMarked, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clipboard,
  Download, FileImage, FilePlus2, FileSearch, FileText, FolderOpen, Highlighter, LoaderCircle,
  LockKeyhole, MessageSquareText, Moon, PanelRightClose, PanelRightOpen,
  RotateCcw, ScanText, Search, Sparkles, Sun, Trash2, Upload, X,
} from "lucide-react";
import "./App.css";
import PdfPreview from "./PdfPreview";
import {
  answerAcrossLibrary, answerQuestion, formatConversationMarkdown, parsePlainTextDocument,
  queryTerms, retrieveAcrossLibrary, retrieveTopPassages, suggestedQuestions,
} from "./chatEngine";
import {
  deleteStoredDocument, getStoredDocument, listFullStoredDocuments, listStoredDocuments,
  saveDocumentMessages, saveStoredDocument, type ChatMessage, type Citation,
  type DocumentFileType, type PdfPage, type StoredDocumentSummary,
} from "./documentStore";
import { dict, type Lang } from "./i18n";
import { askOllamaGrounded, checkOllamaStatus, type OllamaStatus } from "./ollamaClient";

type AppStatus = "idle" | "processing" | "ready" | "error";
type Theme = "light" | "dark";
type QueryScope = "document" | "library";

const stopWords = new Set([
  "acaba", "ama", "ancak", "bana", "belge", "belgenin", "bir", "bu", "da", "daha", "de",
  "diye", "en", "gibi", "hakkında", "hangi", "ile", "ise", "için", "mı", "mi", "mu", "mü",
  "ne", "nedir", "neler", "nasıl", "olan", "olarak", "ve", "veya", "şu", "çok",
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were", "have", "has",
  "not", "but", "you", "your", "can", "will", "into", "about", "which", "when", "where",
]);

function tokenize(value: string) {
  return value.toLocaleLowerCase("tr").normalize("NFKD")
    .replace(/[^a-z0-9çğıöşü\s]/gi, " ").split(/\s+/)
    .filter((word) => word.length > 2 && !stopWords.has(word));
}

function sentences(value: string) {
  return value.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim()).filter((sentence) => sentence.length > 30);
}

function makeSummary(pages: PdfPage[], fallbackMsg: string) {
  const rows = pages.flatMap((page) =>
    sentences(page.text).map((text, index) => ({ text, order: page.number * 1000 + index })),
  );
  if (!rows.length) return fallbackMsg;
  const frequency = new Map<string, number>();
  tokenize(pages.map((page) => page.text).join(" ")).forEach((word) =>
    frequency.set(word, (frequency.get(word) ?? 0) + 1),
  );
  return rows.map((row) => ({
    ...row,
    score: tokenize(row.text).reduce((sum, word) => sum + (frequency.get(word) ?? 0), 0) /
      Math.max(row.text.length, 80),
  })).sort((a, b) => b.score - a.score).slice(0, 3).sort((a, b) => a.order - b.order)
    .map((row) => row.text).join(" ");
}

function topKeywords(pages: PdfPage[]) {
  const frequency = new Map<string, number>();
  tokenize(pages.map((page) => page.text).join(" ")).forEach((word) =>
    frequency.set(word, (frequency.get(word) ?? 0) + 1),
  );
  return [...frequency.entries()].filter(([word]) => word.length > 4)
    .sort((a, b) => b[1] - a[1]).slice(0, 6)
    .map(([word]) => word.charAt(0).toUpperCase() + word.slice(1));
}

function detectFileType(file: File): DocumentFileType | null {
  const name = file.name.toLowerCase();
  if (file.type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (name.endsWith(".md") || name.endsWith(".markdown") || file.type === "text/markdown") return "markdown";
  if (name.endsWith(".txt") || file.type === "text/plain") return "text";
  return null;
}

function stripExtension(name: string) {
  return name.replace(/\.(pdf|md|markdown|txt)$/i, "");
}

async function extractPdf(data: ArrayBuffer, onProgress: (current: number, total: number) => void) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const document = await pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) }).promise;
  const pages: PdfPage[] = [];
  for (let number = 1; number <= document.numPages; number += 1) {
    onProgress(number, document.numPages);
    const page = await document.getPage(number);
    const content = await page.getTextContent();
    const items = content.items.filter((item): item is typeof item & { str: string; transform: number[]; height: number; width: number } =>
      "str" in item && Boolean(item.str.trim()) && "transform" in item,
    );
    const grouped: Array<{ y: number; height: number; parts: Array<{ x: number; width: number; text: string }> }> = [];
    for (const item of items) {
      const x = item.transform[4] ?? 0;
      const y = item.transform[5] ?? 0;
      let row = grouped.find((candidate) => Math.abs(candidate.y - y) <= 2.5);
      if (!row) {
        row = { y, height: item.height || Math.abs(item.transform[3] ?? 0), parts: [] };
        grouped.push(row);
      }
      row.height = Math.max(row.height, item.height || Math.abs(item.transform[3] ?? 0));
      row.parts.push({ x, width: Math.max(0, item.width ?? 0), text: item.str.trim() });
    }
    grouped.sort((a, b) => b.y - a.y);
    const rows = grouped.map((row) => {
      const parts = row.parts.sort((a, b) => a.x - b.x);
      const text = parts.reduce((line, part, index) => {
        if (index === 0) return part.text;
        const previous = parts[index - 1];
        const gap = part.x - (previous.x + previous.width);
        const shouldSeparate = gap > Math.max(1.5, row.height * 0.14);
        return `${line}${shouldSeparate ? " " : ""}${part.text}`;
      }, "").replace(/\s+/g, " ").trim();
      return { ...row, text };
    }).filter((row) => row.text);
    const bodyHeights = rows.map((row) => row.height).filter((height) => height > 0).sort((a, b) => a - b);
    const medianHeight = bodyHeights[Math.floor(bodyHeights.length / 2)] ?? 0;
    const lines = rows.map((row) => row.text);
    const headings = rows.filter((row) => row.height >= medianHeight * 1.18 && row.text.length <= 70)
      .map((row) => row.text).slice(0, 20);
    pages.push({ number, text: lines.join("\n"), lines, headings });
  }
  return pages;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightedText(text: string, terms: string[]) {
  const useful = terms.filter((term) => term.length > 2);
  if (!useful.length) return text;
  const expression = new RegExp(`(${useful.map(escapeRegExp).join("|")})`, "gi");
  return text.split(expression).map((part, index) =>
    useful.some((term) => part.toLocaleLowerCase("tr").includes(term.toLocaleLowerCase("tr")))
      ? <mark key={`${part}-${index}`}>{part}</mark>
      : part,
  );
}

function matchExcerpt(text: string, query: string) {
  const position = text.toLocaleLowerCase("tr").indexOf(query.trim().toLocaleLowerCase("tr"));
  if (position < 0) return text.slice(0, 110);
  const start = Math.max(0, position - 38);
  const end = Math.min(text.length, position + query.length + 72);
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

function App() {
  const inputRef = useRef<HTMLInputElement>(null);
  const conversationEndRef = useRef<HTMLDivElement>(null);
  const messageId = useRef(0);

  const [lang, setLang] = useState<Lang>(() => {
    try {
      return localStorage.getItem("folio-lang") === "tr" ? "tr" : "en";
    } catch {
      return "en";
    }
  });
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem("folio-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  const t = dict[lang];

  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState(0);
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sourcePage, setSourcePage] = useState(1);
  const [sourceExcerpt, setSourceExcerpt] = useState("");
  const [sourceTerms, setSourceTerms] = useState<string[]>([]);
  const [status, setStatus] = useState<AppStatus>("idle");
  const [processingLabel, setProcessingLabel] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [isAnswering, setIsAnswering] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [documentSearch, setDocumentSearch] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [recentDocuments, setRecentDocuments] = useState<StoredDocumentSummary[]>([]);
  const [libraryReady, setLibraryReady] = useState(false);
  const [librarySearch, setLibrarySearch] = useState("");
  const [pdfData, setPdfData] = useState<ArrayBuffer | null>(null);
  const [sourceMode, setSourceMode] = useState<"pdf" | "text">("text");
  const [summaryExpanded, setSummaryExpanded] = useState(true);
  const [scope, setScope] = useState<QueryScope>("document");
  const [ollama, setOllama] = useState<OllamaStatus>({ available: false, models: [], baseUrl: "http://127.0.0.1:11434" });
  const [useOllama, setUseOllama] = useState(false);
  const [selectedModel, setSelectedModel] = useState("");

  const hasDocument = pages.length > 0;
  const summary = useMemo(() => (hasDocument ? makeSummary(pages, t.noSummaryText) : ""), [hasDocument, pages, t.noSummaryText]);
  const tags = useMemo(() => topKeywords(pages), [pages]);
  const suggestionItems = useMemo(() => suggestedQuestions(pages, lang), [pages, lang]);
  const wordCount = useMemo(() => pages.reduce((sum, page) => sum + tokenize(page.text).length, 0), [pages]);
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 220));
  const searchMatches = useMemo(() => {
    const clean = documentSearch.trim().toLocaleLowerCase("tr");
    if (!clean) return [];
    return pages.filter((page) => page.text.toLocaleLowerCase("tr").includes(clean)).slice(0, 6);
  }, [documentSearch, pages]);
  const filteredDocuments = useMemo(() => {
    const clean = librarySearch.trim().toLocaleLowerCase("tr");
    return recentDocuments.filter((doc) =>
      doc.id !== activeDocumentId && (!clean || doc.name.toLocaleLowerCase("tr").includes(clean)),
    );
  }, [activeDocumentId, librarySearch, recentDocuments]);
  const otherDocumentCount = recentDocuments.filter((doc) => doc.id !== activeDocumentId).length;
  const totalLibraryCount = recentDocuments.length;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#141311" : "#f8f6f1");
    try { localStorage.setItem("folio-theme", theme); } catch { /* ignore */ }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem("folio-lang", lang); } catch { /* ignore */ }
  }, [lang]);

  useEffect(() => {
    void refreshLibrary();
    void checkOllamaStatus().then((st) => {
      setOllama(st);
      if (st.available && st.models[0]) {
        setSelectedModel(st.models[0]);
      }
    });
  }, []);

  useEffect(() => {
    if (totalLibraryCount < 2 && scope === "library") {
      setScope("document");
    }
  }, [totalLibraryCount, scope]);

  useEffect(() => {
    function onKeyboard(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "o") {
        event.preventDefault();
        inputRef.current?.click();
      }
      if (event.key === "Escape") setSourceOpen(false);
    }
    window.addEventListener("keydown", onKeyboard);
    return () => window.removeEventListener("keydown", onKeyboard);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      conversationEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages, isAnswering]);

  function formatRecentDate(timestamp: number) {
    const date = new Date(timestamp);
    const today = new Date();
    const locale = lang === "tr" ? "tr-TR" : "en-US";
    if (date.toDateString() === today.toDateString()) {
      return t.todayAt(date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }));
    }
    return date.toLocaleDateString(locale, { day: "numeric", month: "short" });
  }

  async function refreshLibrary() {
    try {
      setRecentDocuments(await listStoredDocuments());
    } catch {
      setError(t.errLoadLibrary);
    } finally {
      setLibraryReady(true);
    }
  }

  function showLoadedDocument(doc: {
    id: string;
    name: string;
    size: number;
    pages: PdfPage[];
    messages: ChatMessage[];
    data?: ArrayBuffer;
  }, initialPage?: number, initialTerms?: string[], openReader = false) {
    const targetPage = initialPage
      ? doc.pages.find((p) => p.number === initialPage) ?? doc.pages[0]
      : doc.pages.find((p) => p.text.length > 15) ?? doc.pages[0];
    setActiveDocumentId(doc.id);
    setFileName(doc.name);
    setFileSize(doc.size);
    setPages(doc.pages);
    setPdfData(doc.data ?? null);
    setMessages(doc.messages);
    messageId.current = doc.messages.reduce((largest, m) => Math.max(largest, m.id), 0);
    setSourcePage(targetPage?.number ?? 1);
    setSourceExcerpt(targetPage?.text ?? "");
    setSourceTerms(initialTerms ?? []);
    setSourceMode(initialTerms?.length ? "text" : doc.data ? "pdf" : "text");
    setSummaryExpanded(true);
    setDocumentSearch("");
    setSourceOpen(openReader);
    setError("");
    setStatus("ready");
    setProcessingLabel("");
  }

  async function openStoredDocument(id: string, targetPage?: number, terms?: string[], openReader = false) {
    if (status === "processing") return;
    if (id === activeDocumentId) {
      if (targetPage) showSource(targetPage, terms ?? [], terms?.length ? "text" : pdfData ? "pdf" : "text");
      return;
    }
    setError("");
    try {
      const doc = await getStoredDocument(id);
      if (!doc) throw new Error(t.errOpenLibrary);
      showLoadedDocument(doc, targetPage, terms, openReader);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t.errOpenLibrary);
    }
  }

  async function removeStoredDocument(id: string) {
    const doc = recentDocuments.find((item) => item.id === id);
    if (!doc || !window.confirm(t.confirmRemove(doc.name))) return;
    try {
      await deleteStoredDocument(id);
      if (id === activeDocumentId) closeDocument();
      await refreshLibrary();
    } catch {
      setError(t.errDeleteLibrary);
    }
  }

  function closeDocument() {
    setActiveDocumentId(null);
    setFileName("");
    setFileSize(0);
    setPages([]);
    setPdfData(null);
    setMessages([]);
    setQuestion("");
    setSourcePage(1);
    setSourceExcerpt("");
    setSourceTerms([]);
    setDocumentSearch("");
    setSourceOpen(false);
    setStatus("idle");
    setError("");
    setScope("document");
    setSummaryExpanded(true);
  }

  async function openFile(file?: File) {
    if (!file) return;
    const fileType = detectFileType(file);
    if (!fileType) {
      setError(t.errUnsupported);
      setStatus("error");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setError(t.errTooLarge);
      setStatus("error");
      return;
    }
    setFileName(file.name);
    setFileSize(file.size);
    setStatus("processing");
    setProcessingLabel(t.processingPreparing);
    setError("");
    setMessages([]);
    setActiveDocumentId(null);
    setPages([]);
    setPdfData(null);
    setSourceExcerpt("");
    setSourceTerms([]);
    setDocumentSearch("");
    setSourceOpen(false);

    try {
      let extracted: PdfPage[] = [];
      let rawBuffer: ArrayBuffer | undefined;

      if (fileType === "pdf") {
        rawBuffer = await file.arrayBuffer();
        extracted = await extractPdf(rawBuffer, (current, total) =>
          setProcessingLabel(t.processingReading(current, total)),
        );
      } else {
        const text = await file.text();
        extracted = parsePlainTextDocument(text);
      }

      const firstReadable = extracted.find((page) => page.text.length > 10);
      if (!firstReadable) {
        throw new Error(t.errNoText);
      }
      setPages(extracted);
      setPdfData(rawBuffer ?? null);
      setSourcePage(firstReadable.number);
      setSourceExcerpt(firstReadable.text);
      setSourceTerms([]);
      setSourceMode(rawBuffer ? "pdf" : "text");
      setSummaryExpanded(true);
      setStatus("ready");
      setProcessingLabel("");

      const documentId = `${file.name}:${file.size}:${file.lastModified}`;
      const previousDoc = await getStoredDocument(documentId).catch(() => undefined);
      const doc = {
        id: documentId,
        name: file.name,
        size: file.size,
        savedAt: Date.now(),
        pages: extracted,
        messages: previousDoc?.messages ?? [],
        data: rawBuffer,
        fileType,
      };
      try {
        await saveStoredDocument(doc);
        setActiveDocumentId(doc.id);
        setMessages(doc.messages);
        messageId.current = doc.messages.reduce((largest, m) => Math.max(largest, m.id), 0);
        await refreshLibrary();
      } catch {
        setError(t.errSaveLibrary);
      }
    } catch (caught) {
      setPages([]);
      setPdfData(null);
      setError(caught instanceof Error ? caught.message : t.errGeneric);
      setStatus("error");
      setProcessingLabel("");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function loadSampleRunbook() {
    if (status === "processing") return;
    try {
      const response = await fetch("/samples/it-network-runbook.pdf");
      if (!response.ok) throw new Error(t.errSampleLoad);
      const blob = await response.blob();
      const sampleFile = new File([blob], "it-network-runbook.pdf", {
        type: "application/pdf",
        lastModified: 1735200000000,
      });
      await openFile(sampleFile);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t.errSampleLoad);
      setStatus("error");
    }
  }

  async function ask(value = question) {
    const clean = value.trim();
    if (!clean || status !== "ready" || isAnswering) return;
    setQuestion("");
    setIsAnswering(true);

    let result = answerQuestion(clean, pages);
    if (scope === "library" && totalLibraryCount >= 2) {
      const allDocs = await listFullStoredDocuments().catch(() => []);
      if (allDocs.length >= 2) {
        const libInputs = allDocs.map((d) => ({ id: d.id, name: d.name, pages: d.pages }));
        result = answerAcrossLibrary(clean, libInputs);
        if (useOllama && ollama.available && selectedModel) {
          const passages = retrieveAcrossLibrary(clean, libInputs, 6);
          const llmReply = await askOllamaGrounded({
            question: clean,
            passages,
            documentName: t.allLibraryDocName,
            model: selectedModel,
            baseUrl: ollama.baseUrl,
          });
          if (llmReply && passages[0]) {
            result = {
              ...result,
              answer: llmReply,
              kind: "ollama",
              model: selectedModel,
              scope: "library",
            };
          }
        }
      }
    } else if (useOllama && ollama.available && selectedModel) {
      const passages = retrieveTopPassages(clean, pages, 5);
      const llmReply = await askOllamaGrounded({
        question: clean,
        passages,
        documentName: fileName,
        model: selectedModel,
        baseUrl: ollama.baseUrl,
      });
      if (llmReply && passages[0]) {
        const primaryPage = passages[0].page;
        result = {
          ...result,
          answer: llmReply,
          page: primaryPage,
          excerpt: pages.find((p) => p.number === primaryPage)?.text.slice(0, 1800) ?? passages[0].text,
          terms: queryTerms(clean),
          kind: "ollama",
          model: selectedModel,
          scope: "document",
        };
      }
    } else {
      await new Promise((resolve) => window.setTimeout(resolve, 180));
    }

    messageId.current += 1;
    const nextMessage: ChatMessage = { id: messageId.current, question: clean, ...result };
    setMessages((current) => {
      const nextMessages = [...current, nextMessage];
      if (activeDocumentId) {
        void saveDocumentMessages(activeDocumentId, nextMessages).then(refreshLibrary).catch(() => {
          setError(t.errSaveChat);
        });
      }
      return nextMessages;
    });
    if (result.scope !== "library") {
      setSourcePage(result.page);
      setSourceExcerpt(result.excerpt);
      setSourceTerms(result.terms);
    }
    setIsAnswering(false);
  }

  function showSource(pageNumber: number, terms: string[] = [], preferredMode?: "pdf" | "text") {
    const page = pages.find((item) => item.number === pageNumber);
    if (!page) return;
    setSourcePage(pageNumber);
    setSourceExcerpt(page.text);
    setSourceTerms(terms);
    setSourceMode(preferredMode ?? (terms.length ? "text" : pdfData ? "pdf" : "text"));
    setSourceOpen(true);
  }

  function openCitation(cite: Citation, terms: string[]) {
    if (cite.docId && cite.docId !== activeDocumentId) {
      void openStoredDocument(cite.docId, cite.page, terms, true);
      return;
    }
    showSource(cite.page, terms, "text");
  }

  function changePage(next: number) {
    showSource(next, documentSearch ? tokenize(documentSearch) : [], sourceMode);
  }

  async function copyText(text: string, id: number) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setError(t.errCopy);
    }
  }

  function exportMarkdown() {
    if (!hasDocument) return;
    const md = formatConversationMarkdown(fileName, summary, messages);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${stripExtension(fileName)}-folio-notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function clearConversation() {
    if (messages.length > 0 && !window.confirm(t.confirmClearChat)) return;
    setMessages([]);
    if (activeDocumentId) {
      void saveDocumentMessages(activeDocumentId, []).then(refreshLibrary).catch(() => {
        setError(t.errSaveChat);
      });
    }
  }

  function answerLabel(message: ChatMessage) {
    if (message.kind === "ollama") return t.answerOllama(message.model ?? "Ollama");
    if (message.kind === "not-found") return t.answerNotFound;
    if (message.scope === "library") return t.answerLibrary;
    if (message.kind === "direct") return t.answerDirect;
    return t.answerExtractive;
  }

  return (
    <div
      className={`app-shell ${sourceOpen ? "source-visible" : "source-hidden"}`}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={(event) => { if (event.currentTarget === event.target) setDragging(false); }}
      onDrop={(event) => { event.preventDefault(); setDragging(false); void openFile(event.dataTransfer.files[0]); }}
    >
      {dragging && (
        <div className="drop-overlay">
          <span className="drop-icon"><Upload size={26} /></span>
          <strong>{t.dropTitle}</strong>
          <span>{t.dropHint}</span>
        </div>
      )}

      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark"><BookMarked size={18} /></span>
          <div>
            <strong>{t.appName}</strong>
            <small>{t.brandTagline}</small>
          </div>
        </div>

        <button className="primary-button" onClick={() => inputRef.current?.click()} type="button">
          <FilePlus2 size={16} /> {t.openFile} <kbd>⌘O</kbd>
        </button>

        <div className={`search-wrap ${documentSearch ? "active" : ""}`}>
          <label className="search">
            <Search size={14} />
            <input
              value={documentSearch}
              onChange={(event) => setDocumentSearch(event.target.value)}
              placeholder={hasDocument ? t.searchInDoc : t.openDocFirst}
              disabled={!hasDocument}
            />
            {documentSearch && (
              <button onClick={() => setDocumentSearch("")} aria-label={t.clearSearch} type="button">
                <X size={13} />
              </button>
            )}
          </label>
          {documentSearch && (
            <div className="search-results">
              <small>{searchMatches.length ? t.matchesFound(searchMatches.length) : t.noMatches}</small>
              {searchMatches.map((page) => (
                <button
                  key={page.number}
                  type="button"
                  onClick={() => showSource(page.number, tokenize(documentSearch), "text")}
                >
                  <span>{t.pageLabel(page.number)}</span>
                  <p>{matchExcerpt(page.text, documentSearch)}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="section-label">{t.openDocument}</div>
        {hasDocument || status === "processing" ? (
          <button
            className="document-item"
            type="button"
            onClick={() => { setSourceMode(pdfData ? "pdf" : "text"); setSourceOpen(true); }}
          >
            <FileText size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              <strong>{stripExtension(fileName)}</strong>
              <small>
                {status === "processing"
                  ? processingLabel
                  : `${t.pagesLabel(pages.length)} · ${(fileSize / 1024 / (fileSize > 1024 * 1024 ? 1024 : 1)).toFixed(fileSize > 1024 * 1024 ? 1 : 0)} ${fileSize > 1024 * 1024 ? "MB" : "KB"}`}
              </small>
            </span>
            <em><PanelRightOpen size={12} /> {t.viewDoc}</em>
          </button>
        ) : (
          <div className="no-document">
            <FileSearch size={15} />
            <span>{t.noDocumentYet}</span>
          </div>
        )}

        <div className="section-label library-label">
          <span>{t.library}</span>
          {otherDocumentCount > 0 && <small>{otherDocumentCount}</small>}
        </div>
        {otherDocumentCount > 3 && (
          <label className="library-search">
            <Search size={13} />
            <input
              value={librarySearch}
              onChange={(event) => setLibrarySearch(event.target.value)}
              placeholder={t.searchLibrary}
            />
            {librarySearch && (
              <button onClick={() => setLibrarySearch("")} aria-label={t.clearLibrarySearch} type="button">
                <X size={12} />
              </button>
            )}
          </label>
        )}

        <div className="recent-list">
          {!libraryReady && (
            <div className="no-document"><LoaderCircle size={14} className="spinner" /><span>{t.libraryLoading}</span></div>
          )}
          {libraryReady && otherDocumentCount === 0 && (
            <div className="no-document compact"><span>{t.libraryEmpty}</span></div>
          )}
          {libraryReady && otherDocumentCount > 0 && filteredDocuments.length === 0 && (
            <div className="no-document compact"><span>{t.libraryNoMatch}</span></div>
          )}
          {filteredDocuments.map((doc) => (
            <div className="recent-row" key={doc.id}>
              <button
                className="recent-document"
                type="button"
                onClick={() => void openStoredDocument(doc.id)}
                disabled={status === "processing"}
              >
                <FileText size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  <strong>{stripExtension(doc.name)}</strong>
                  <small>{t.pagesLabel(doc.pageCount)} · {formatRecentDate(doc.savedAt)}</small>
                </span>
              </button>
              <button
                className="delete-document"
                type="button"
                onClick={() => void removeStoredDocument(doc.id)}
                title={t.removeFromLibrary}
                aria-label={t.removeFromLibrary}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>

        <div className="sidebar-footer">
          <div className="engine-card">
            <Sparkles size={15} />
            <div style={{ width: "100%", minWidth: 0 }}>
              <strong>{ollama.available ? t.localLlmTitle : t.offlineEngineTitle}</strong>
              {ollama.available ? (
                <div className="ollama-controls">
                  <label className="ollama-toggle">
                    <input type="checkbox" checked={useOllama} onChange={(e) => setUseOllama(e.target.checked)} />
                    {t.ragToggle}
                  </label>
                  <select
                    className="ollama-select"
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    disabled={!useOllama}
                  >
                    {ollama.models.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
              ) : (
                <p>{t.offlineEngineHint}</p>
              )}
            </div>
          </div>

          <div className="privacy-card">
            <LockKeyhole size={15} />
            <div>
              <strong>{t.privacyTitle}</strong>
              <p>{t.privacyDesc}</p>
            </div>
          </div>
        </div>
      </aside>

      <main className="workspace">
        <header className="document-header">
          <div className="header-copy">
            <h1>{hasDocument || status === "processing" ? fileName : t.newWorkspace}</h1>
            <p>
              {hasDocument
                ? `${t.pagesLabel(pages.length)} · ${t.wordsLabel(wordCount)} · ${t.minRead(readingMinutes)}`
                : t.headerSubtitleEmpty}
            </p>
          </div>
          <div className="header-actions">
            {hasDocument && (
              <button className="header-button icon-only" type="button" onClick={exportMarkdown} title={t.exportMd} aria-label={t.exportMd}>
                <Download size={14} />
              </button>
            )}
            {messages.length > 0 && (
              <button className="header-button icon-only" type="button" onClick={clearConversation} title={t.clearChat} aria-label={t.clearChat}>
                <RotateCcw size={14} />
              </button>
            )}
            {hasDocument && (
              <button
                className={`header-button icon-only ${sourceOpen ? "active" : ""}`}
                type="button"
                onClick={() => setSourceOpen((open) => !open)}
                title={sourceOpen ? t.hideSource : t.showSource}
                aria-label={sourceOpen ? t.hideSource : t.showSource}
              >
                {sourceOpen ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
              </button>
            )}
            {hasDocument && (
              <button className="header-button icon-only close-document" type="button" onClick={closeDocument} title={t.closeDoc} aria-label={t.closeDoc}>
                <X size={14} />
              </button>
            )}
            {hasDocument && <span className="action-divider" />}
            <div className="lang-toggle" role="group" aria-label="Language">
              <button className={lang === "en" ? "active" : ""} type="button" onClick={() => setLang("en")}>EN</button>
              <button className={lang === "tr" ? "active" : ""} type="button" onClick={() => setLang("tr")}>TR</button>
            </div>
            <button
              className="header-button icon-only"
              type="button"
              onClick={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
              aria-label={theme === "light" ? t.themeDark : t.themeLight}
              title={theme === "light" ? t.themeDark : t.themeLight}
            >
              {theme === "light" ? <Moon size={14} /> : <Sun size={14} />}
            </button>
            <span className={`status ${status}`}>
              {status === "processing" ? <LoaderCircle size={12} className="spinner" /> : <i />}
              {status === "processing"
                ? processingLabel
                : status === "error"
                  ? t.statusError
                  : status === "ready"
                    ? t.statusReady
                    : t.statusIdle}
            </span>
          </div>
        </header>

        <div className="conversation-shell">
          <div className="conversation">
            {error && (
              <div className="error-banner" role="alert">
                <div><strong>{t.errorTitle}</strong><span>{error}</span></div>
                <button
                  type="button"
                  onClick={() => { setError(""); setStatus(hasDocument ? "ready" : "idle"); }}
                  aria-label={t.dismissError}
                >
                  <X size={15} />
                </button>
              </div>
            )}

            {!hasDocument && status !== "processing" && (
              <section className="empty-state">
                <div className="empty-visual"><BookMarked size={26} /></div>
                <span className="eyebrow">{t.emptyEyebrow}</span>
                <h2>{t.emptyTitle}</h2>
                <p>{t.emptyDesc}</p>
                <div className="empty-actions">
                  <button className="empty-btn-primary" type="button" onClick={() => inputRef.current?.click()}>
                    <FolderOpen size={16} /> {t.chooseFile}
                  </button>
                  <button className="empty-btn-secondary" type="button" onClick={() => void loadSampleRunbook()}>
                    <FileText size={16} /> {t.openSampleRunbook}
                  </button>
                </div>
                <small>{t.emptyFootnote}</small>
              </section>
            )}

            {status === "processing" && (
              <section className="processing-card">
                <div className="processing-orbit"><LoaderCircle size={22} className="spinner" /></div>
                <div><h2>{t.processingTitle}</h2><p>{processingLabel}</p></div>
              </section>
            )}

            {hasDocument && (
              <>
                <section className={`summary-card ${summaryExpanded ? "" : "collapsed"}`}>
                  <div className="summary-heading">
                    <span className="response-icon"><Sparkles size={15} /></span>
                    <div>
                      <small>{t.summaryEyebrow}</small>
                      <h2>{t.summaryTitle}</h2>
                    </div>
                    <div className="summary-actions">
                      <button
                        type="button"
                        onClick={() => setSummaryExpanded((expanded) => !expanded)}
                        title={summaryExpanded ? t.collapseSummary : t.expandSummary}
                      >
                        {summaryExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                      <button type="button" onClick={() => void copyText(summary, 0)} title={t.copySummary}>
                        {copiedId === 0 ? <Check size={14} /> : <Clipboard size={14} />}
                      </button>
                    </div>
                  </div>
                  {summaryExpanded && (
                    <>
                      <p>{summary}</p>
                      <div className="tags">
                        {tags.map((tag) => <span key={tag}>{tag}</span>)}
                      </div>
                    </>
                  )}
                </section>

                {messages.length === 0 && (
                  <section className="suggestions">
                    <small>{t.quickStart}</small>
                    <h3>{t.askPromptHeading}</h3>
                    <div>
                      {suggestionItems.map((item) => (
                        <button key={item} type="button" onClick={() => void ask(item)}>
                          <span>{item}</span>
                          <ArrowUp size={14} />
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                <div className="message-list">
                  {messages.map((message, index) => {
                    const cites = message.citations?.length
                      ? message.citations
                      : message.kind !== "not-found"
                        ? [{ page: message.page, snippet: "" }]
                        : [];
                    return (
                      <article className="message-pair" key={message.id}>
                        <div className="user-message"><span>{message.question}</span></div>
                        <div className="assistant-message">
                          <span className="response-icon"><MessageSquareText size={15} /></span>
                          <div className="answer-copy">
                            <div className="answer-heading">
                              <h2>{answerLabel(message)}</h2>
                              <button
                                type="button"
                                onClick={() => void copyText(message.answer, message.id)}
                                title={t.copyAnswer}
                              >
                                {copiedId === message.id ? <Check size={14} /> : <Clipboard size={14} />}
                              </button>
                            </div>
                            <p>{message.answer}</p>
                            {cites.length > 0 && (
                              <div className="citation-row">
                                {cites.map((cite, ci) => (
                                  <button
                                    key={`${cite.docId ?? "doc"}-${cite.page}-${ci}`}
                                    className="source-chip"
                                    type="button"
                                    title={cite.snippet || undefined}
                                    onClick={() => openCitation(cite, message.terms)}
                                  >
                                    <Highlighter size={12} />
                                    {cite.docName ? `${stripExtension(cite.docName)} · ` : ""}
                                    {t.pageLabel(cite.page)}
                                    {ci === 0 && !cite.docName ? ` · ${t.viewSource}` : ""}
                                  </button>
                                ))}
                              </div>
                            )}
                            {index === messages.length - 1 && !isAnswering && (
                              <div className="follow-up">
                                <span>{t.continueWith}</span>
                                <div>
                                  {suggestionItems.filter((item) => item !== message.question).slice(0, 2).map((item) => (
                                    <button key={item} type="button" onClick={() => void ask(item)}>{item}</button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                  {isAnswering && (
                    <div className="assistant-message thinking">
                      <span className="response-icon"><LoaderCircle size={15} className="spinner" /></span>
                      <div className="answer-copy">
                        <h2>{t.searchingDoc}</h2>
                        <span className="dots"><i /><i /><i /></span>
                      </div>
                    </div>
                  )}
                </div>
                <div ref={conversationEndRef} />
              </>
            )}
          </div>

          {hasDocument && (
            <div className="composer-dock">
              <div className="composer">
                <textarea
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void ask();
                    }
                  }}
                  placeholder={scope === "library" ? t.composerPlaceholderLibrary : t.composerPlaceholder}
                  rows={2}
                  disabled={isAnswering}
                />
                <div className="composer-bar">
                  <div className="composer-left">
                    {totalLibraryCount >= 2 && (
                      <div className="scope-toggle" role="group" aria-label="Search scope">
                        <button
                          className={scope === "document" ? "active" : ""}
                          type="button"
                          onClick={() => setScope("document")}
                        >
                          {t.scopeDoc}
                        </button>
                        <button
                          className={scope === "library" ? "active" : ""}
                          type="button"
                          onClick={() => setScope("library")}
                        >
                          {t.scopeLibrary(totalLibraryCount)}
                        </button>
                      </div>
                    )}
                    <span className="composer-hint">{t.composerHint}</span>
                  </div>
                  <button
                    className="send-btn"
                    type="button"
                    aria-label={t.sendQuestion}
                    disabled={!question.trim() || status !== "ready" || isAnswering}
                    onClick={() => void ask()}
                  >
                    <ArrowUp size={16} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {sourceOpen && <button className="panel-backdrop" aria-label={t.closeSourcePanel} onClick={() => setSourceOpen(false)} type="button" />}
      <aside className={`source-panel ${sourceOpen ? "open" : ""}`}>
        <div className="source-title">
          <div>
            <span>{t.sourcePanelTitle}</span>
            <small>{t.sourcePanelSub}</small>
          </div>
          <div className="source-actions">
            <button className="close-source" type="button" onClick={() => inputRef.current?.click()} title={t.openAnother} aria-label={t.openAnother}>
              <FolderOpen size={13} />
            </button>
            <button className="close-source" type="button" onClick={() => setSourceOpen(false)} aria-label={t.closeSourcePanel}>
              <X size={14} />
            </button>
          </div>
        </div>

        {hasDocument && (
          <div className="source-tabs" role="tablist" aria-label={t.sourcePanelTitle}>
            <button
              className={sourceMode === "pdf" ? "active" : ""}
              type="button"
              onClick={() => setSourceMode("pdf")}
              disabled={!pdfData}
              role="tab"
              aria-selected={sourceMode === "pdf"}
            >
              <FileImage size={13} /> {t.tabPdf}
            </button>
            <button
              className={sourceMode === "text" ? "active" : ""}
              type="button"
              onClick={() => setSourceMode("text")}
              role="tab"
              aria-selected={sourceMode === "text"}
            >
              <ScanText size={13} /> {t.tabText}
            </button>
          </div>
        )}

        {hasDocument ? (
          <article className={`paper ${sourceMode === "pdf" ? "pdf-mode" : ""}`}>
            <header>
              <strong>{fileName.toUpperCase()}</strong>
              <span>{String(sourcePage).padStart(2, "0")}</span>
            </header>
            {sourceMode === "pdf" && pdfData ? (
              <PdfPreview
                data={pdfData}
                pageNumber={sourcePage}
                loadingLabel={t.pdfLoading}
                errorLabel={t.pdfError}
              />
            ) : (
              <p>{sourceExcerpt ? highlightedText(sourceExcerpt, sourceTerms) : t.noExtractableText}</p>
            )}
            <footer>
              <button
                type="button"
                disabled={sourcePage <= 1}
                onClick={() => changePage(sourcePage - 1)}
                aria-label={t.prevPage}
              >
                <ChevronLeft size={15} />
              </button>
              <span>{t.pageOf(sourcePage, pages.length)}</span>
              <button
                type="button"
                disabled={sourcePage >= pages.length}
                onClick={() => changePage(sourcePage + 1)}
                aria-label={t.nextPage}
              >
                <ChevronRight size={15} />
              </button>
            </footer>
          </article>
        ) : (
          <div className="source-empty">
            <FileText size={24} />
            <p>{t.sourceEmpty}</p>
          </div>
        )}

        <p className="local-note">
          <LockKeyhole size={12} /> {t.localNote}
        </p>
      </aside>

      <input
        ref={inputRef}
        className="file-input"
        type="file"
        accept=".pdf,.md,.markdown,.txt,application/pdf,text/markdown,text/plain"
        onChange={(event) => void openFile(event.target.files?.[0])}
      />
    </div>
  );
}

export default App;
