# Folio

**Local-first, privacy-focused desktop document reader & Q&A assistant.**

Open PDF, Markdown, or plain-text files on your machine, search across your entire saved library with **BM25**, get page-cited answers side-by-side with the original document, and optionally connect to a local [Ollama](https://ollama.com) model for grounded offline RAG.

![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-b45309)

![Folio Desktop UI — Editorial Warm Paper theme with side-by-side PDF reader](assets/ui-preview.png)

## Download

Pre-built desktop installers are published automatically under [**GitHub Releases**](https://github.com/MertLyzon/folio/releases):

| Platform | Installer |
|---|---|
| **macOS** (Apple Silicon) | `Folio_*_aarch64.dmg` |
| **Windows** (x64) | `Folio_*_x64-setup.exe` |
| **Linux** (x64) | `Folio_*_amd64.AppImage` / `.deb` |

> **First-launch note:** Because community builds are unsigned, macOS users may need *Right-click → Open* (or `xattr -cr /Applications/Folio.app`) and Windows users may see a SmartScreen *More info → Run anyway* prompt.

## Highlights

- **100% Local & Private:** No uploads, accounts, cloud vector stores, or API keys required. Your files and chat history stay in your local app library.
- **Multi-Format Ingestion:** Drag-and-drop **PDF**, **Markdown (`.md`)**, and **plain-text (`.txt`)** files with layout-aware page parsing.
- **Multi-Document Library Q&A:** Switch seamlessly between **This document** and **All library (N)** to ask questions across multiple saved files with cross-document citations (`filename · p. N`).
- **Offline BM25 + IT Runbook / CV Awareness:** Built-in BM25 passage ranking with zero-setup intelligence for IT runbooks/SOPs (ports, CLI commands, troubleshooting order, SLA rules), résumés/CVs, and contracts.
- **Optional Local LLM RAG (Ollama):** Automatically detects local [Ollama](https://ollama.com) (`http://127.0.0.1:11434`), grounds answers strictly in top retrieved excerpts, and falls back smoothly to the offline BM25 engine when Ollama is offline.
- **Side-by-Side Source Reader:** Click any citation badge (`p. 2 · View source`) to inspect the rendered PDF page or highlighted extracted text directly next to the answer.
- **Markdown Export:** Export your document summary, Q&A notes, and source citations as a clean `.md` file.
- **Editorial Warm Paper UI:** Calm default Light theme + 1-click Dark theme, plus **EN / TR** bilingual UI toggle.
- **Bundled Sample Runbook:** One-click `it-network-runbook.pdf` loader on the empty state to try multi-page Q&A and page citations immediately.

## Answer Engine & Design Choices

Most local RAG tools (PrivateGPT, raw AnythingLLM setups) ask non-technical users to configure chunk sizes, embeddings, and local models before getting a single answer — while cloud tools (ChatPDF, NotebookLM) require uploading private documents and enforce strict caps.

**Folio** flips that around:
1. **Works out of the box** as a lightweight native desktop app powered by a deterministic **BM25** engine — fast, predictable, zero hallucination.
2. **Scales up optionally** whenever you start Ollama locally — just check **RAG** in the sidebar and choose your installed model.

## Project Structure

```text
desktop/
  src/
    App.tsx            Editorial 3-column workspace, library, EN/TR & Light/Dark toggles
    App.css            Warm Paper Light / Calm Charcoal Dark design system
    chatEngine.ts      BM25 ranking, multi-doc library search, runbook/CV detection, MD export
    documentStore.ts   Persistent IndexedDB library (folio-library) & citation types
    ollamaClient.ts    Optional local Ollama auto-detection & grounded RAG prompt builder
    PdfPreview.tsx     PDF.js canvas page renderer
    i18n.ts            English (default) and Turkish UI dictionary
  src-tauri/           Tauri 2 native desktop shell (macOS, Windows, Linux)
  scripts/
    test-chat-engine.mjs  26 automated tests
  public/samples/
    it-network-runbook.pdf  Synthetic 3-page sample IT runbook
```

## Development & Tests

Requirements: **Node.js 22+**, **Rust**, and platform-specific [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/).

```bash
cd desktop
npm install
npm run test:chat   # 26 automated engine, BM25, multi-doc, Markdown & RAG prompt checks
npm run build       # TypeScript check + Vite production bundle
npm run tauri dev   # Launch native desktop app in dev mode
```

Build a native installer locally:

```bash
cd desktop
npm run tauri build
```

## Related Projects

- [**netdoctor**](https://github.com/MertLyzon/netdoctor) — Zero-dependency layered network troubleshooting CLI + optional local Web UI.
- [**ticket-lens**](https://github.com/MertLyzon/ticket-lens) — Local-first IT operations workbench & `netdoctor` diagnostics analytics center.

## License

MIT
