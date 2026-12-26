# belge.ai

Local-first, privacy-focused PDF document & IT runbook assistant. `belge.ai` extracts PDF text on-device, ranks passages with BM25, answers questions with page-level citations, and optionally connects to a local [Ollama](https://ollama.com) model for grounded offline RAG.

![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)

![belge.ai Desktop UI with IT Runbook Preview](assets/ui-preview.png)

## Highlights

- Native Windows and macOS desktop application built with Tauri
- Page-by-page layout-aware PDF extraction with PDF.js
- **BM25 Passage Ranking & IT Runbook / SOP Intelligence:** Detects technical runbooks and SOPs, extracts ports, CLI commands, troubleshooting steps, and SLA/escalation rules with source page citations
- **Optional Local LLM RAG (Ollama):** Auto-detects local Ollama (`http://127.0.0.1:11434`), grounds answers strictly in top BM25 excerpts (`[Page N]`), and falls back seamlessly to the deterministic offline engine when Ollama is not running
- **Bundled Synthetic Sample Runbook:** One-click `it-network-runbook.pdf` loader on the empty state to test multi-page Q&A and PDF preview immediately
- Direct CV answers for identity, experience, education, skills, and contact details
- Real PDF page preview with a searchable extracted-text view and highlighted terms
- Persistent local document library and conversation history (no uploads, accounts, or API keys)

## Project structure

```text
desktop/       Tauri + React desktop application
app/           Original web prototype
components/    Web prototype UI primitives
```

## Run the desktop app

Requirements: Node.js 22+, Rust and the platform-specific Tauri prerequisites.

```bash
cd desktop
npm install
npm run tauri dev
```

Create a production application bundle:

```bash
cd desktop
npm run tauri build
```

## Current answer engine

By default, `belge.ai` runs 100% offline with zero API calls: it identifies document types (CVs, IT runbooks/SOPs, contracts, reports), maps Turkish and English concepts, ranks multi-page passages with **BM25**, and cites the exact source page. When [Ollama](https://ollama.com) is running locally, you can toggle **Local LLM (Ollama) RAG** in the sidebar to synthesize natural answers strictly grounded in the retrieved `[Page N]` excerpts.

## Tests

```bash
cd desktop
npm run test:chat   # 18 automated checks (CV, contracts, IT runbooks, BM25, Ollama RAG prompt)
npm run build       # TypeScript typecheck + Vite production bundle
```

## Roadmap

- [x] Native desktop application
- [x] Page-based PDF extraction
- [x] BM25 local search with real source pages & IT Runbook/SOP awareness
- [x] Persistent local document library
- [x] Original PDF page preview
- [x] Optional local LLM RAG through Ollama
- [ ] Vector embedding hybrid search
- [ ] Signed macOS and Windows installers

## License

MIT
