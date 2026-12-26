export type PdfPage = {
  number: number;
  text: string;
  /** Satır düzeni yeni belgelerde korunur; eski kütüphane kayıtlarında bulunmayabilir. */
  lines?: string[];
  /** PDF'deki daha büyük puntoyla yazılmış olası başlıklar. */
  headings?: string[];
};

export type Citation = {
  docId?: string;
  docName?: string;
  page: number;
  snippet: string;
};

export type SearchResult = {
  answer: string;
  page: number;
  excerpt: string;
  terms: string[];
  kind?: "direct" | "extractive" | "not-found" | "ollama";
  model?: string;
  citations?: Citation[];
  scope?: "document" | "library";
};

export type ChatMessage = SearchResult & {
  id: number;
  question: string;
};

export type DocumentFileType = "pdf" | "markdown" | "text";

export type StoredDocument = {
  id: string;
  name: string;
  size: number;
  savedAt: number;
  pages: PdfPage[];
  messages: ChatMessage[];
  data?: ArrayBuffer;
  fileType?: DocumentFileType;
};

export type StoredDocumentSummary = Pick<StoredDocument, "id" | "name" | "size" | "savedAt" | "fileType"> & {
  pageCount: number;
  hasOriginal: boolean;
};

const databaseName = "folio-library";
const databaseVersion = 1;
const storeName = "documents";

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, databaseVersion);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(storeName)) {
        database.createObjectStore(storeName, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local document library."));
  });
}

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not read local data."));
  });
}

export async function listStoredDocuments(): Promise<StoredDocumentSummary[]> {
  const database = await openDatabase();
  try {
    const documents = await requestResult(
      database.transaction(storeName, "readonly").objectStore(storeName).getAll() as IDBRequest<StoredDocument[]>,
    );
    return documents
      .sort((a, b) => b.savedAt - a.savedAt)
      .map(({ id, name, size, savedAt, pages, data, fileType }) => ({
        id,
        name,
        size,
        savedAt,
        pageCount: pages.length,
        hasOriginal: Boolean(data),
        fileType: fileType ?? (name.toLowerCase().endsWith(".md") ? "markdown" : name.toLowerCase().endsWith(".txt") ? "text" : "pdf"),
      }));
  } finally {
    database.close();
  }
}

export async function listFullStoredDocuments(): Promise<StoredDocument[]> {
  const database = await openDatabase();
  try {
    const documents = await requestResult(
      database.transaction(storeName, "readonly").objectStore(storeName).getAll() as IDBRequest<StoredDocument[]>,
    );
    return documents.sort((a, b) => b.savedAt - a.savedAt);
  } finally {
    database.close();
  }
}

export async function getStoredDocument(id: string): Promise<StoredDocument | undefined> {
  const database = await openDatabase();
  try {
    return await requestResult(
      database.transaction(storeName, "readonly").objectStore(storeName).get(id) as IDBRequest<StoredDocument | undefined>,
    );
  } finally {
    database.close();
  }
}

export async function saveStoredDocument(document: StoredDocument) {
  const database = await openDatabase();
  try {
    await requestResult(database.transaction(storeName, "readwrite").objectStore(storeName).put(document));
  } finally {
    database.close();
  }
}

export async function saveDocumentMessages(id: string, messages: ChatMessage[]) {
  const document = await getStoredDocument(id);
  if (!document) return;
  await saveStoredDocument({ ...document, messages, savedAt: Date.now() });
}

export async function deleteStoredDocument(id: string) {
  const database = await openDatabase();
  try {
    await requestResult(database.transaction(storeName, "readwrite").objectStore(storeName).delete(id));
  } finally {
    database.close();
  }
}
