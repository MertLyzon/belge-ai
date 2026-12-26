export type Lang = "en" | "tr";

export interface Dictionary {
  appName: string;
  brandTagline: string;
  openFile: string;
  searchInDoc: string;
  openDocFirst: string;
  clearSearch: string;
  matchesFound: (n: number) => string;
  noMatches: string;
  openDocument: string;
  noDocumentYet: string;
  viewDoc: string;
  library: string;
  searchLibrary: string;
  clearLibrarySearch: string;
  libraryLoading: string;
  libraryEmpty: string;
  libraryNoMatch: string;
  removeFromLibrary: string;
  confirmRemove: (name: string) => string;
  localLlmTitle: string;
  offlineEngineTitle: string;
  offlineEngineHint: string;
  ragToggle: string;
  privacyTitle: string;
  privacyDesc: string;
  newWorkspace: string;
  headerSubtitleEmpty: string;
  pageLabel: (n: number) => string;
  pagesLabel: (n: number) => string;
  wordsLabel: (n: number) => string;
  minRead: (n: number) => string;
  exportMd: string;
  clearChat: string;
  confirmClearChat: string;
  showSource: string;
  hideSource: string;
  closeDoc: string;
  statusReady: string;
  statusIdle: string;
  statusError: string;
  dropTitle: string;
  dropHint: string;
  emptyEyebrow: string;
  emptyTitle: string;
  emptyDesc: string;
  chooseFile: string;
  openSampleRunbook: string;
  emptyFootnote: string;
  processingTitle: string;
  processingReading: (current: number, total: number) => string;
  processingPreparing: string;
  summaryEyebrow: string;
  summaryTitle: string;
  collapseSummary: string;
  expandSummary: string;
  copySummary: string;
  quickStart: string;
  askPromptHeading: string;
  answerOllama: (model: string) => string;
  answerDirect: string;
  answerNotFound: string;
  answerExtractive: string;
  answerLibrary: string;
  copyAnswer: string;
  viewSource: string;
  continueWith: string;
  searchingDoc: string;
  composerPlaceholder: string;
  composerPlaceholderLibrary: string;
  composerHint: string;
  sendQuestion: string;
  scopeDoc: string;
  scopeLibrary: (n: number) => string;
  sourcePanelTitle: string;
  sourcePanelSub: string;
  openAnother: string;
  closeSourcePanel: string;
  tabPdf: string;
  tabText: string;
  noExtractableText: string;
  prevPage: string;
  nextPage: string;
  pageOf: (p: number, total: number) => string;
  sourceEmpty: string;
  localNote: string;
  errorTitle: string;
  dismissError: string;
  errUnsupported: string;
  errTooLarge: string;
  errNoText: string;
  errGeneric: string;
  errLoadLibrary: string;
  errOpenLibrary: string;
  errDeleteLibrary: string;
  errSaveLibrary: string;
  errSaveChat: string;
  errCopy: string;
  errSampleLoad: string;
  pdfLoading: string;
  pdfError: string;
  themeDark: string;
  themeLight: string;
  noSummaryText: string;
  todayAt: (time: string) => string;
  allLibraryDocName: string;
}

const en: Dictionary = {
  appName: "Folio",
  brandTagline: "Local document workspace",
  openFile: "Open file",
  searchInDoc: "Search in document",
  openDocFirst: "Open a file first",
  clearSearch: "Clear search",
  matchesFound: (n) => `${n} page${n === 1 ? "" : "s"} found`,
  noMatches: "No matches found",
  openDocument: "OPEN DOCUMENT",
  noDocumentYet: "No document open yet",
  viewDoc: "View",
  library: "LIBRARY",
  searchLibrary: "Filter library",
  clearLibrarySearch: "Clear library filter",
  libraryLoading: "Loading library…",
  libraryEmpty: "Other saved files appear here",
  libraryNoMatch: "No matching files",
  removeFromLibrary: "Remove from library",
  confirmRemove: (name) => `Remove “${name}” from your local library? This cannot be undone.`,
  localLlmTitle: "Local LLM (Ollama)",
  offlineEngineTitle: "Offline BM25 engine",
  offlineEngineHint: "Ollama is detected automatically when running locally.",
  ragToggle: "RAG",
  privacyTitle: "100% local & private",
  privacyDesc: "Files and questions never leave your device.",
  newWorkspace: "New workspace",
  headerSubtitleEmpty: "Drop a PDF, Markdown, or text file for page-cited local answers",
  pageLabel: (n) => `p. ${n}`,
  pagesLabel: (n) => `${n} ${n === 1 ? "page" : "pages"}`,
  wordsLabel: (n) => `${n.toLocaleString("en-US")} words`,
  minRead: (n) => `~${n} min read`,
  exportMd: "Export .md",
  clearChat: "Clear chat",
  confirmClearChat: "Clear the conversation for this document? The file will stay in your library.",
  showSource: "Show source",
  hideSource: "Hide source",
  closeDoc: "Close",
  statusReady: "Ready",
  statusIdle: "Waiting",
  statusError: "Error",
  dropTitle: "Drop your document here",
  dropHint: "Processed locally as PDF, Markdown, or plain text",
  emptyEyebrow: "LOCAL-FIRST READER & Q&A",
  emptyTitle: "Read deeply, ask anything, verify every page.",
  emptyDesc: "Open a PDF, Markdown, or text file to generate a concise summary, search across your library, and jump straight to the cited source.",
  chooseFile: "Choose file",
  openSampleRunbook: "Open sample IT Runbook",
  emptyFootnote: "PDF, MD, TXT · Up to 50 MB · Works completely offline",
  processingTitle: "Preparing document",
  processingReading: (current, total) => `Reading page ${current} of ${total}…`,
  processingPreparing: "Parsing document…",
  summaryEyebrow: "EXTRACTIVE SUMMARY",
  summaryTitle: "Overview",
  collapseSummary: "Collapse summary",
  expandSummary: "Expand summary",
  copySummary: "Copy summary",
  quickStart: "SUGGESTED QUESTIONS",
  askPromptHeading: "What would you like to know?",
  answerOllama: (model) => `Local LLM (${model})`,
  answerDirect: "Direct answer",
  answerNotFound: "Not found in document",
  answerExtractive: "Source-grounded answer",
  answerLibrary: "Library-wide answer",
  copyAnswer: "Copy answer",
  viewSource: "View source",
  continueWith: "Follow up",
  searchingDoc: "Searching document…",
  composerPlaceholder: "Ask a question about this document…",
  composerPlaceholderLibrary: "Ask across all saved documents in your library…",
  composerHint: "Answers are strictly grounded in local text · Enter to send",
  sendQuestion: "Send question",
  scopeDoc: "This document",
  scopeLibrary: (n) => `All library (${n})`,
  sourcePanelTitle: "Source reader",
  sourcePanelSub: "Original page & extracted text",
  openAnother: "Open another",
  closeSourcePanel: "Close source reader",
  tabPdf: "PDF",
  tabText: "Text",
  noExtractableText: "No selectable text found on this page.",
  prevPage: "Previous page",
  nextPage: "Next page",
  pageOf: (p, total) => `Page ${p} / ${total}`,
  sourceEmpty: "Open a document to inspect its source pages.",
  localNote: "Stored strictly in your local browser/app library.",
  errorTitle: "Something went wrong",
  dismissError: "Dismiss error",
  errUnsupported: "Unsupported file format. Please select a PDF, Markdown (.md), or text (.txt) file.",
  errTooLarge: "File exceeds the 50 MB limit. Please select a smaller document.",
  errNoText: "No selectable text found. If this PDF is scanned, run OCR on it first.",
  errGeneric: "An unexpected error occurred while processing this file.",
  errLoadLibrary: "Could not load local library. You can still open new files.",
  errOpenLibrary: "Could not open document from local library.",
  errDeleteLibrary: "Could not remove document from local library.",
  errSaveLibrary: "Document opened, but could not be saved to the local library.",
  errSaveChat: "Could not save conversation to the local library.",
  errCopy: "Could not copy text to clipboard.",
  errSampleLoad: "Could not load the sample IT Runbook PDF.",
  pdfLoading: "Rendering page…",
  pdfError: "Could not render PDF page. Switch to the Text tab instead.",
  themeDark: "Dark mode",
  themeLight: "Light mode",
  noSummaryText: "No selectable text available to summarize.",
  todayAt: (time) => `Today ${time}`,
  allLibraryDocName: "All Library",
};

const tr: Dictionary = {
  appName: "Folio",
  brandTagline: "Yerel belge çalışma alanı",
  openFile: "Dosya aç",
  searchInDoc: "Belgede ara",
  openDocFirst: "Önce bir dosya aç",
  clearSearch: "Aramayı temizle",
  matchesFound: (n) => `${n} sayfa bulundu`,
  noMatches: "Eşleşme bulunamadı",
  openDocument: "AÇIK BELGE",
  noDocumentYet: "Henüz belge açılmadı",
  viewDoc: "Gör",
  library: "KÜTÜPHANE",
  searchLibrary: "Kütüphanede ara",
  clearLibrarySearch: "Kütüphane aramasını temizle",
  libraryLoading: "Kütüphane yükleniyor…",
  libraryEmpty: "Kaydedilen diğer dosyalar burada görünür",
  libraryNoMatch: "Eşleşen dosya yok",
  removeFromLibrary: "Kütüphaneden kaldır",
  confirmRemove: (name) => `“${name}” yerel kütüphaneden kaldırılsın mı? Bu işlem geri alınamaz.`,
  localLlmTitle: "Yerel LLM (Ollama)",
  offlineEngineTitle: "Çevrimdışı BM25 motoru",
  offlineEngineHint: "Ollama yerelde çalışıyorsa otomatik algılanır.",
  ragToggle: "RAG",
  privacyTitle: "%100 yerel ve gizli",
  privacyDesc: "Belgeler ve sorular cihazından dışarı çıkmaz.",
  newWorkspace: "Yeni çalışma",
  headerSubtitleEmpty: "Sayfa kaynaklı yerel yanıtlar için PDF, Markdown veya metin dosyası aç",
  pageLabel: (n) => `s. ${n}`,
  pagesLabel: (n) => `${n} sayfa`,
  wordsLabel: (n) => `${n.toLocaleString("tr-TR")} kelime`,
  minRead: (n) => `~${n} dk okuma`,
  exportMd: ".md indir",
  clearChat: "Temizle",
  confirmClearChat: "Bu belgeyle yaptığın sohbet temizlensin mi? Belge kütüphanede kalır.",
  showSource: "Kaynağı göster",
  hideSource: "Kaynağı gizle",
  closeDoc: "Kapat",
  statusReady: "Hazır",
  statusIdle: "Bekliyor",
  statusError: "Hata",
  dropTitle: "Belgeni buraya bırak",
  dropHint: "PDF, Markdown veya düz metin olarak yerelde işlenir",
  emptyEyebrow: "YEREL OKUYUCU & SORU-CEVAP",
  emptyTitle: "Derinlemesine oku, sor, her sayfayı doğrula.",
  emptyDesc: "PDF, Markdown veya metin dosyası açarak kısa özet çıkar, kütüphanende topluca ara ve doğrudan atıf yapılan sayfaya git.",
  chooseFile: "Dosya seç",
  openSampleRunbook: "Örnek IT Runbook aç",
  emptyFootnote: "PDF, MD, TXT · En fazla 50 MB · İnternet gerekmez",
  processingTitle: "Belge hazırlanıyor",
  processingReading: (current, total) => `${current} / ${total}. sayfa okunuyor…`,
  processingPreparing: "Belge ayrıştırılıyor…",
  summaryEyebrow: "OTOMATİK ÖZET",
  summaryTitle: "Genel bakış",
  collapseSummary: "Özeti daralt",
  expandSummary: "Özeti göster",
  copySummary: "Özeti kopyala",
  quickStart: "ÖNERİLEN SORULAR",
  askPromptHeading: "Bu belgeye ne sormak istersin?",
  answerOllama: (model) => `Yerel LLM (${model})`,
  answerDirect: "Doğrudan yanıt",
  answerNotFound: "Belgede bulunamadı",
  answerExtractive: "Kaynağa dayalı yanıt",
  answerLibrary: "Kütüphane geneli yanıt",
  copyAnswer: "Yanıtı kopyala",
  viewSource: "Kaynağı görüntüle",
  continueWith: "Devam et",
  searchingDoc: "Belgede aranıyor…",
  composerPlaceholder: "Bu belge hakkında bir soru sor…",
  composerPlaceholderLibrary: "Kütüphanendeki tüm belgelerde soru sor…",
  composerHint: "Yanıtlar yalnızca yerel metne dayanır · Enter ile gönder",
  sendQuestion: "Soruyu gönder",
  scopeDoc: "Bu belge",
  scopeLibrary: (n) => `Tüm kütüphane (${n})`,
  sourcePanelTitle: "Kaynak okuyucu",
  sourcePanelSub: "Orijinal sayfa ve çıkarılmış metin",
  openAnother: "Başka dosya aç",
  closeSourcePanel: "Kaynak okuyucuyu kapat",
  tabPdf: "PDF",
  tabText: "Metin",
  noExtractableText: "Bu sayfada seçilebilir metin bulunamadı.",
  prevPage: "Önceki sayfa",
  nextPage: "Sonraki sayfa",
  pageOf: (p, total) => `Sayfa ${p} / ${total}`,
  sourceEmpty: "Kaynak sayfaları incelemek için bir belge aç.",
  localNote: "İçerik yalnızca bu cihazdaki yerel kütüphanede saklanır.",
  errorTitle: "Bir sorun oluştu",
  dismissError: "Hatayı kapat",
  errUnsupported: "Desteklenmeyen dosya biçimi. Lütfen PDF, Markdown (.md) veya metin (.txt) seç.",
  errTooLarge: "Dosya 50 MB sınırını aşıyor. Daha küçük bir belge seç.",
  errNoText: "Seçilebilir metin bulunamadı. Belge taranmışsa önce OCR uygulanmış bir kopya kullan.",
  errGeneric: "Dosya işlenirken beklenmeyen bir hata oluştu.",
  errLoadLibrary: "Yerel kütüphane yüklenemedi. Yeni dosya açmaya devam edebilirsin.",
  errOpenLibrary: "Belge yerel kütüphaneden açılamadı.",
  errDeleteLibrary: "Belge yerel kütüphaneden silinemedi.",
  errSaveLibrary: "Belge açıldı ancak yerel kütüphaneye kaydedilemedi.",
  errSaveChat: "Sohbet geçmişi yerel kütüphaneye kaydedilemedi.",
  errCopy: "Metin panoya kopyalanamadı.",
  errSampleLoad: "Örnek IT Runbook PDF dosyası yüklenemedi.",
  pdfLoading: "Sayfa hazırlanıyor…",
  pdfError: "PDF sayfası görüntülenemedi. Metin sekmesini kullanabilirsin.",
  themeDark: "Koyu tema",
  themeLight: "Açık tema",
  noSummaryText: "Özetlenebilecek seçilebilir metin bulunamadı.",
  todayAt: (time) => `Bugün ${time}`,
  allLibraryDocName: "Tüm Kütüphane",
};

export const dict: Record<Lang, Dictionary> = { en, tr };
