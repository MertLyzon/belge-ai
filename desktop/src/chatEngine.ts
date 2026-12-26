import type { ChatMessage, Citation, PdfPage, SearchResult } from "./documentStore";

const stopWords = new Set([
  "acaba", "ama", "ancak", "bana", "belge", "belgenin", "bir", "bu", "da", "daha", "de",
  "diye", "en", "gibi", "hakkinda", "hangi", "ile", "ise", "icin", "mi", "mu", "ne", "nedir",
  "neler", "nasil", "olan", "olarak", "ve", "veya", "su", "cok", "the", "this", "that", "and",
  "are", "what", "which", "about", "document", "please", "tell", "does", "from", "with",
]);

const concepts: Record<string, string[]> = {
  identity: ["ad", "adi", "isim", "ismini", "kim", "kime", "ait", "name", "named", "owner", "candidate"],
  summary: ["icerik", "icerigi", "konu", "ozet", "anlat", "hakkinda", "content", "summary", "about", "overview", "profile"],
  experience: ["deneyim", "deneyimi", "tecrube", "calisti", "calismis", "kariyer", "is", "experience", "employment", "work", "career", "professional"],
  education: ["egitim", "okul", "universite", "mezun", "bolum", "education", "university", "college", "degree", "academic"],
  skills: ["beceri", "becerileri", "yetenek", "uzmanlik", "teknoloji", "skills", "skill", "competencies", "technologies", "technical"],
  contact: ["iletisim", "telefon", "email", "eposta", "adres", "contact", "phone", "mail", "linkedin"],
  date: ["tarih", "sure", "zaman", "gun", "hafta", "ay", "yil", "basla", "bitis", "date", "duration", "day", "week", "month", "year", "start", "end"],
  obligation: ["yukumluluk", "sorumluluk", "gorev", "taahhut", "zorunlu", "obligation", "responsibility", "duty", "commitment", "required"],
  ports: ["port", "portlar", "tcp", "udp", "endpoint", "ip", "baglanti", "socket"],
  commands: ["komut", "komutlar", "command", "commands", "cli", "terminal", "calistir", "run"],
  escalation: ["eskalasyon", "escalation", "sla", "tier", "p1", "p2", "oncall", "yonlendir", "hedef"],
  troubleshooting: ["adim", "adimlar", "cozum", "giderme", "troubleshooting", "remediation", "fix", "rollback", "steps", "procedure", "prosedur"],
};

const cvHeadingAliases: Record<string, string[]> = {
  profile: ["profile", "summary", "objective", "about me", "professional summary", "profil", "hakkimda", "kariyer hedefi"],
  experience: ["experience", "work experience", "employment", "employment history", "professional experience", "deneyim", "is deneyimi", "tecrube"],
  education: ["education", "academic background", "qualifications", "egitim", "egitim bilgileri"],
  skills: ["skills", "technical skills", "competencies", "expertise", "technologies", "beceriler", "yetenekler", "teknik beceriler"],
  contact: ["contact", "contact information", "personal details", "iletisim", "iletisim bilgileri"],
  languages: ["languages", "language", "diller", "yabanci diller"],
  certificates: ["certifications", "certificates", "courses", "sertifikalar", "sertifika"],
  projects: ["projects", "selected projects", "projeler"],
};

const allCvHeadings = Object.values(cvHeadingAliases).flat();
const roleWords = [
  "developer", "engineer", "analyst", "manager", "specialist", "consultant", "designer", "intern",
  "director", "assistant", "student", "software", "data", "business", "muhendis", "uzman", "stajyer",
  "yonetici", "gelistirici", "ogrenci",
];

export function normalize(value: string) {
  return value.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i").replace(/[^a-z0-9@.+\s-]/g, " ").replace(/\s+/g, " ").trim();
}

export function queryTerms(value: string) {
  const normalized = normalize(value);
  const terms = new Set(normalized.split(/\s+/).filter((word) => word.length > 2 && !stopWords.has(word)));
  for (const words of Object.values(concepts)) {
    if (words.some((word) => normalized.includes(normalize(word)))) words.forEach((word) => terms.add(normalize(word)));
  }
  return [...terms];
}

function isTurkishQuestion(question: string) {
  return /[çğıöşü]/i.test(question) || /\b(bu|kim|kime|nedir|neler|hangi|icerik|içerik|egitim|eğitim|deneyim|beceri|iletisim|iletişim|ait)\b/i.test(question);
}

function pageLines(page: PdfPage) {
  if (page.lines?.length) return page.lines.filter(Boolean);
  return page.text.split(/\n|(?<=[.!?])\s+|\s*[•●▪]\s*/).map((line) => line.trim()).filter(Boolean);
}

function documentText(pages: PdfPage[]) {
  return normalize(pages.map((page) => page.text).join(" "));
}

function looksLikeCv(pages: PdfPage[]) {
  const text = documentText(pages);
  const signals = [
    /\b(curriculum vitae|resume|cv)\b/, /\b(work |professional )?experience\b/, /\beducation\b/,
    /\bskills\b/, /\bemployment\b/, /\b(deneyim|egitim|beceriler|ozgecmis)\b/,
    /@[a-z0-9.-]+\.[a-z]{2,}/,
  ];
  return signals.filter((signal) => signal.test(text)).length >= 3;
}

export function looksLikeRunbook(pages: PdfPage[]) {
  const text = documentText(pages);
  const signals = [
    /\b(runbook|playbook|sop|standard operating procedure|troubleshooting)\b/,
    /\b(escalation|remediation|rollback|incident|sla|tier\s*[123]|p[123])\b/,
    /\b(dns|dhcp|tcp|udp|tls|ssl|vpn|mtu|ntp|gateway|firewall|subnet)\b/,
    /\b(netdoctor|ipconfig|ifconfig|ping|curl|systemctl|powershell)\b/,
    /\b(ariza|prosedur|sorun giderme|eskalasyon|komut|yonerge)\b/,
    /\bport\s*\d{2,5}\b|\b\d{1,3}(?:\.\d{1,3}){3}\b/,
  ];
  return signals.filter((signal) => signal.test(text)).length >= 3;
}

export function suggestedQuestions(pages: PdfPage[], lang: "en" | "tr" = "en") {
  if (lang === "tr") {
    if (looksLikeCv(pages)) {
      return ["Bu CV kime ait?", "Adayın deneyimleri neler?", "Hangi becerilere sahip?"];
    }
    if (looksLikeRunbook(pages)) {
      return ["Hangi portlar ve komutlar kullanılıyor?", "Sorun giderme adımları neler?", "Eskalasyon ve SLA kuralları ne?"];
    }
    return ["Bu belgenin içeriği ne?", "Belgedeki önemli bilgileri çıkar", "Önemli tarih ve süreleri bul"];
  }
  if (looksLikeCv(pages)) {
    return ["Who is this résumé for?", "What is their work experience?", "What skills are listed?"];
  }
  if (looksLikeRunbook(pages)) {
    return ["What ports and commands are used?", "What is the troubleshooting order?", "What are the SLA and escalation rules?"];
  }
  return ["Summarize this document", "List the key obligations or points", "Find important dates and deadlines"];
}

function intentFor(question: string, isCv: boolean) {
  const text = normalize(question);
  const has = (key: keyof typeof concepts) => concepts[key].some((word) => text.includes(normalize(word)));
  if (isCv && isOverviewQuestion(text)) return "summary";
  if (isCv && (/\b(kime ait|whose|who is|ad[ıi] ne|ismi ne)\b/.test(text) || (has("identity") && /\b(cv|ozgecmis|resume)\b/.test(text)))) return "identity";
  if (isCv && has("contact")) return "contact";
  if (isCv && has("experience")) return "experience";
  if (isCv && has("education")) return "education";
  if (isCv && has("skills")) return "skills";
  if (isCv && (has("summary") || /\b(cv|ozgecmis|resume)\b/.test(text))) return "summary";
  return "generic";
}

function isOverviewQuestion(value: string) {
  const text = normalize(value);
  return /^(bu )?(belge|pdf|dosya)?\s*(tam olarak )?(nedir|ne|ne belgesi)$/.test(text) ||
    /\b(what is this|what kind of document|describe this document)\b/.test(text) ||
    /\b(ana fikir|onemli bilgi|nelerden bahsed|neden bahsed|ne anlatiyor|ne anlatir|genel bakis|main idea|key points|overview)\b/.test(text);
}

function isHeading(line: string) {
  const text = normalize(line).replace(/\s+/g, " ");
  return allCvHeadings.some((heading) => text === normalize(heading));
}

function plausibleName(value: string) {
  const clean = value.replace(/[|•·].*$/, "").replace(/\s+/g, " ").trim();
  const normalized = normalize(clean);
  const words = clean.split(/\s+/);
  if (clean.length < 5 || clean.length > 55 || words.length < 2 || words.length > 4) return undefined;
  if (/[@0-9:/]|\b(cv|resume|curriculum|profile|summary)\b/i.test(clean)) return undefined;
  if (roleWords.some((word) => normalized.split(" ").includes(word))) return undefined;
  if (isHeading(clean)) return undefined;
  const nameLikeWords = words.filter((word) => /^[\p{Lu}][\p{L}'’-]+$/u.test(word) || /^[\p{Lu}]{2,}$/u.test(word));
  return nameLikeWords.length === words.length ? clean : undefined;
}

function extractName(pages: PdfPage[]) {
  const first = pages[0];
  if (!first) return undefined;
  const candidates = [...(first.headings ?? []), ...pageLines(first).slice(0, 14)];
  for (const candidate of candidates) {
    const name = plausibleName(candidate);
    if (name) return name;
  }
  const beginning = first.text.slice(0, 280);
  const titleCase = beginning.match(/(?:^|\s)((?:[A-ZÇĞİÖŞÜ][a-zçğıöşü'’-]+|[A-ZÇĞİÖŞÜ]{2,})(?:\s+(?:[A-ZÇĞİÖŞÜ][a-zçğıöşü'’-]+|[A-ZÇĞİÖŞÜ]{2,})){1,3})/u);
  const fromText = titleCase?.[1] ? plausibleName(titleCase[1]) : undefined;
  if (fromText) return fromText;
  const email = beginning.match(/\b([a-z][a-z0-9]+)[._-]([a-z][a-z0-9]+)@[a-z0-9.-]+\.[a-z]{2,}\b/i);
  return email ? `${email[1]} ${email[2]}`.replace(/\b\w/g, (letter) => letter.toUpperCase()) : undefined;
}

type Section = { key: string; page: number; lines: string[] };

function cvSections(pages: PdfPage[]) {
  const sections: Section[] = [];
  let current: Section | undefined;
  for (const page of pages) {
    for (const line of pageLines(page)) {
      const normalized = normalize(line);
      const key = Object.entries(cvHeadingAliases).find(([, aliases]) =>
        aliases.some((alias) => normalized === normalize(alias)),
      )?.[0];
      if (key) {
        current = { key, page: page.number, lines: [] };
        sections.push(current);
      } else if (current && line.length > 1) {
        current.lines.push(line);
      }
    }
  }
  return sections;
}

function compactSection(section: Section | undefined, maxLines = 5) {
  if (!section) return undefined;
  const useful = section.lines.filter((line) => line.length > 2).slice(0, maxLines);
  if (!useful.length) return undefined;
  return { text: useful.join(" · "), page: section.page };
}

function contactDetails(pages: PdfPage[]) {
  const raw = pages.map((page) => page.text).join("\n");
  const details: string[] = [];
  const email = raw.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0];
  const phone = raw.match(/(?:\+?\d[\d\s().-]{7,}\d)/)?.[0]?.trim();
  const linkedIn = raw.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w-]+/i)?.[0];
  if (email) details.push(`e-posta: ${email}`);
  if (phone) details.push(`telefon: ${phone}`);
  if (linkedIn) details.push(`LinkedIn: ${linkedIn}`);
  return details;
}

function naturalList(items: string[], conjunction: string) {
  if (items.length < 2) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} ${conjunction} ${items[items.length - 1]}`;
}

function cvAnswer(question: string, pages: PdfPage[]): SearchResult | undefined {
  const intent = intentFor(question, true);
  if (intent === "generic") return undefined;
  const turkish = isTurkishQuestion(question);
  const name = extractName(pages);
  const sections = cvSections(pages);
  const get = (key: string) => compactSection(sections.find((section) => section.key === key));
  const firstPage = pages[0]?.number ?? 1;
  const excerpt = (page: number) => pages.find((item) => item.number === page)?.text.slice(0, 1800) ?? "";
  const result = (answer: string, page = firstPage): SearchResult => ({
    answer, page, excerpt: excerpt(page), terms: queryTerms(question), kind: "direct",
  });

  if (intent === "identity") {
    if (name) return result(turkish ? `Bu CV ${name} adlı adaya ait görünüyor.` : `This CV appears to belong to ${name}.`);
    return result(turkish ? "CV’de adayın adını güvenilir biçimde ayırt edemedim." : "I couldn't reliably identify the candidate's name.");
  }
  if (intent === "contact") {
    const details = contactDetails(pages);
    if (details.length) return result(turkish ? `CV’de bulunan iletişim bilgileri: ${details.join(" · ")}.` : `Contact details found in the CV: ${details.join(" · ")}.`);
  }
  if (["experience", "education", "skills"].includes(intent)) {
    const section = get(intent);
    if (section) {
      const labels: Record<string, [string, string]> = {
        experience: ["İş deneyimi", "Work experience"], education: ["Eğitim", "Education"], skills: ["Beceriler", "Skills"],
      };
      return result(`${turkish ? labels[intent][0] : labels[intent][1]}: ${section.text}`, section.page);
    }
  }
  if (intent === "summary") {
    const available = [
      get("profile") && (turkish ? "profili" : "profile"),
      get("experience") && (turkish ? "iş deneyimi" : "work experience"),
      get("education") && (turkish ? "eğitimi" : "education"),
      get("skills") && (turkish ? "becerileri" : "skills"),
      contactDetails(pages).length && (turkish ? "iletişim bilgileri" : "contact details"),
    ].filter(Boolean) as string[];
    if (turkish) {
      return result(`Bu belge${name ? ` ${name} adlı adaya ait` : ""} bir özgeçmiş. ${available.length ? `Adayın ${naturalList(available, "ve")} hakkında bilgi içeriyor.` : "Adayın mesleki geçmişi ve nitelikleri hakkında bilgi içeriyor."}`);
    }
    return result(`This document is a résumé${name ? ` for ${name}` : ""}. It contains information about ${available.length ? naturalList(available, "and") : "the candidate's professional background and qualifications"}.`);
  }
  return undefined;
}

function chunks(pages: PdfPage[]) {
  return pages.flatMap((page) => {
    const lines = pageLines(page);
    if (lines.length > 1) {
      return lines.flatMap((line, index) => {
        const next = lines[index + 1];
        return [{ page: page.number, text: line }, ...(next && line.length < 90 ? [{ page: page.number, text: `${line}: ${next}` }] : [])];
      });
    }
    return page.text.split(/(?<=[.!?])\s+/).map((text) => ({ page: page.number, text }));
  }).filter((row) => row.text.trim().length > 12);
}

function bm25Rank(
  rows: Array<{ page: number; text: string; isHeading?: boolean }>,
  terms: string[],
  rawQuery: string,
) {
  if (!rows.length || !terms.length) return [];
  const k1 = 1.5;
  const b = 0.75;
  const tokenized = rows.map((row) => {
    const words = normalize(row.text).split(/\s+/).filter(Boolean);
    const tf = new Map<string, number>();
    for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1);
    return { ...row, words, tf };
  });
  const totalDocs = tokenized.length;
  const avgdl = tokenized.reduce((sum, d) => sum + d.words.length, 0) / Math.max(1, totalDocs);

  const df = new Map<string, number>();
  for (const term of terms) {
    let count = 0;
    for (const doc of tokenized) {
      if (doc.words.some((w) => w === term || (term.length >= 5 && (w.startsWith(term) || term.startsWith(w))))) {
        count += 1;
      }
    }
    df.set(term, count);
  }

  const normalizedQuery = normalize(rawQuery);
  return tokenized
    .map((doc) => {
      const dl = doc.words.length;
      let score = 0;
      for (const term of terms) {
        const docFreq = df.get(term) ?? 0;
        if (docFreq === 0) continue;
        let freq = doc.tf.get(term) ?? 0;
        if (freq === 0 && term.length >= 5) {
          for (const [w, c] of doc.tf.entries()) {
            if (w.startsWith(term) || term.startsWith(w)) freq += c * 0.65;
          }
        }
        if (freq <= 0) continue;
        const idf = Math.log(1 + (totalDocs - docFreq + 0.5) / (docFreq + 0.5));
        score += idf * ((freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (dl / avgdl))));
      }
      if (score > 0 && normalizedQuery.length >= 6 && normalize(doc.text).includes(normalizedQuery)) {
        score *= 1.35;
      }
      if (score > 0 && doc.isHeading) {
        score *= 1.15;
      }
      return { page: doc.page, text: doc.text, score };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || b.text.length - a.text.length);
}

export function retrieveTopPassages(question: string, pages: PdfPage[], topK = 5) {
  const terms = queryTerms(question);
  const rows = chunks(pages);
  const ranked = bm25Rank(rows, terms, question);
  const unique: Array<{ page: number; text: string; score: number }> = [];
  for (const item of ranked) {
    if (unique.length >= topK) break;
    const norm = normalize(item.text);
    const dup = unique.some((u) => {
      const uNorm = normalize(u.text);
      return uNorm.includes(norm) || norm.includes(uNorm);
    });
    if (!dup) unique.push(item);
  }
  return unique;
}

function buildCitations(
  items: Array<{ page: number; text: string; docId?: string; docName?: string }>,
  maxCount = 3,
): Citation[] {
  const seen = new Set<string>();
  const citations: Citation[] = [];
  for (const item of items) {
    const key = `${item.docId ?? ""}:${item.page}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const snippet = item.text.replace(/\s+/g, " ").trim().slice(0, 140);
    citations.push({
      ...(item.docId ? { docId: item.docId } : {}),
      ...(item.docName ? { docName: item.docName } : {}),
      page: item.page,
      snippet,
    });
    if (citations.length >= maxCount) break;
  }
  return citations;
}

function runbookAnswer(question: string, pages: PdfPage[]): SearchResult | undefined {
  const norm = normalize(question);
  const turkish = isTurkishQuestion(question);
  const wantsPorts = concepts.ports.some((w) => norm.includes(normalize(w)));
  const wantsCommands = concepts.commands.some((w) => norm.includes(normalize(w)));

  if (wantsPorts || wantsCommands) {
    const portHits: Array<{ page: number; text: string }> = [];
    const cmdHits: Array<{ page: number; text: string }> = [];
    for (const page of pages) {
      for (const line of pageLines(page)) {
        if (wantsPorts && /\b(tcp|udp|port\s*\d{2,5}|:\d{2,5}|\d{1,3}(?:\.\d{1,3}){3})\b/i.test(line)) {
          portHits.push({ page: page.number, text: line });
        }
        if (wantsCommands && /\b(netdoctor|python3?|ipconfig|ifconfig|curl|ping|nslookup|dig|systemctl|tracert|traceroute)\b/i.test(line)) {
          cmdHits.push({ page: page.number, text: line });
        }
      }
    }
    const combined = [...portHits.slice(0, 3), ...cmdHits.slice(0, 3)];
    if (combined.length) {
      const seen = new Set<string>();
      const uniqueLines = combined.filter((item) => {
        const key = normalize(item.text);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      const primaryPage = uniqueLines[0].page;
      const prefix = turkish ? "Runbook'ta geçen ilgili teknik detaylar: " : "Key technical details from the runbook: ";
      const pageTag = turkish ? "s." : "p.";
      return {
        answer: prefix + uniqueLines.slice(0, 4).map((i) => `${i.text} (${pageTag} ${i.page})`).join(" · "),
        page: primaryPage,
        excerpt: pages.find((p) => p.number === primaryPage)?.text.slice(0, 1800) ?? uniqueLines[0].text,
        terms: queryTerms(question),
        kind: "direct",
        citations: buildCitations(uniqueLines, 3),
        scope: "document",
      };
    }
  }
  return undefined;
}

function compactRepeatedSentences(value: string) {
  return value.split(/(?<=[.!?])\s+/).reduce<string[]>((sentences, sentence) => {
    const current = normalize(sentence);
    if (!current || sentences.some((item) => {
      const existing = normalize(item);
      return existing.includes(current) || current.includes(existing);
    })) return sentences;
    sentences.push(sentence.trim());
    return sentences;
  }, []).join(" ");
}

function extractiveAnswer(question: string, pages: PdfPage[]): SearchResult {
  const terms = queryTerms(question);
  const ranked = retrieveTopPassages(question, pages, 5);
  const best = ranked[0];
  if (!best || best.score <= 0) {
    const fallback = pages.find((page) => page.text);
    return {
      answer: isTurkishQuestion(question)
        ? "Bu bilgi belgede açıkça yer almıyor veya soruyu mevcut metinle güvenilir biçimde eşleştiremedim. Kişi, bölüm ya da konu adını belirterek tekrar deneyebilirsin."
        : "I couldn't reliably match that question to the document. Try including a specific keyword, section, or topic name.",
      page: fallback?.number ?? 1, excerpt: fallback?.text.slice(0, 1200) ?? "", terms, kind: "not-found", scope: "document",
    };
  }
  const support = ranked.find((row) => row.page === best.page && row.text !== best.text && row.score > 0);
  return {
    answer: [best.text, support?.text].filter(Boolean).join(" "),
    page: best.page,
    excerpt: pages.find((page) => page.number === best.page)?.text.slice(0, 1800) ?? best.text,
    terms,
    kind: "extractive",
    citations: buildCitations(ranked, 3),
    scope: "document",
  };
}

function summaryAnswer(question: string, pages: PdfPage[]): SearchResult {
  const rows = chunks(pages).filter((row) => row.text.length >= 35 && !isHeading(row.text));
  const frequency = new Map<string, number>();
  for (const word of normalize(pages.map((page) => page.text).join(" ")).split(/\s+/)) {
    if (word.length > 3 && !stopWords.has(word)) frequency.set(word, (frequency.get(word) ?? 0) + 1);
  }
  const ranked = rows.map((row, order) => ({
    ...row,
    order,
    score: normalize(row.text).split(/\s+/).reduce((sum, word) => sum + (frequency.get(word) ?? 0), 0) /
      Math.max(8, normalize(row.text).split(/\s+/).length),
  })).sort((a, b) => b.score - a.score);
  const selected = ranked.reduce<typeof ranked>((chosen, row) => {
    if (chosen.length >= 3) return chosen;
    const current = normalize(row.text);
    const overlaps = chosen.some((item) => {
      const existing = normalize(item.text);
      return existing.includes(current) || current.includes(existing);
    });
    if (!overlaps) chosen.push(row);
    return chosen;
  }, []).sort((a, b) => a.order - b.order);
  const first = selected[0] ?? rows[0];
  const answer = compactRepeatedSentences(selected.map((row) => row.text).join(" "));
  if (!first || !answer) return extractiveAnswer(question, pages);
  return {
    answer,
    page: first.page,
    excerpt: pages.find((page) => page.number === first.page)?.text.slice(0, 1800) ?? answer,
    terms: queryTerms(question),
    kind: "direct",
    citations: buildCitations(selected, 3),
    scope: "document",
  };
}

export function answerQuestion(question: string, pages: PdfPage[]): SearchResult {
  if (looksLikeCv(pages)) {
    const direct = cvAnswer(question, pages);
    if (direct) {
      return {
        ...direct,
        citations: direct.citations ?? buildCitations([{ page: direct.page, text: direct.answer }], 1),
        scope: "document",
      };
    }
  }
  if (looksLikeRunbook(pages)) {
    const runbookDirect = runbookAnswer(question, pages);
    if (runbookDirect) return runbookDirect;
  }
  const normalizedQuestion = normalize(question);
  if (concepts.summary.some((term) => normalizedQuestion.includes(normalize(term))) ||
      isOverviewQuestion(normalizedQuestion)) {
    return summaryAnswer(question, pages);
  }
  return extractiveAnswer(question, pages);
}

/**
 * Split a Markdown or plain-text file into logical reader pages.
 * Prefers `# ` / `## ` heading boundaries, falling back to ~2000-character blocks.
 */
export function parsePlainTextDocument(text: string): PdfPage[] {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];

  const sections: string[] = [];
  const rawLines = normalized.split("\n");
  let current: string[] = [];
  let currentLen = 0;

  for (const line of rawLines) {
    const isMajorHeading = /^#{1,2}\s+\S/.test(line.trim());
    if (isMajorHeading && current.length > 0 && currentLen > 200) {
      sections.push(current.join("\n").trim());
      current = [line];
      currentLen = line.length;
    } else if (currentLen > 2000 && line.trim() === "") {
      sections.push(current.join("\n").trim());
      current = [];
      currentLen = 0;
    } else {
      current.push(line);
      currentLen += line.length + 1;
    }
  }
  if (current.length > 0) {
    const tail = current.join("\n").trim();
    if (tail) sections.push(tail);
  }

  return sections.map((section, idx) => {
    const lines = section.split("\n").map((l) => l.trim()).filter(Boolean);
    const headings = lines
      .filter((l) => /^#{1,4}\s+/.test(l) || (l.length <= 70 && l === l.toUpperCase() && /[A-ZÇĞİÖŞÜ]/.test(l)))
      .map((l) => l.replace(/^#{1,4}\s+/, ""))
      .slice(0, 12);
    return {
      number: idx + 1,
      text: lines.join("\n"),
      lines,
      headings,
    };
  });
}

export type LibraryDocInput = {
  id: string;
  name: string;
  pages: PdfPage[];
};

export type LibraryPassage = {
  docId: string;
  docName: string;
  page: number;
  text: string;
  score: number;
};

export function retrieveAcrossLibrary(
  question: string,
  docs: LibraryDocInput[],
  topK = 6,
): LibraryPassage[] {
  const terms = queryTerms(question);
  if (!docs.length || !terms.length) return [];

  const allRows: Array<{ docId: string; docName: string; page: number; text: string; isHeading?: boolean }> = [];
  for (const doc of docs) {
    for (const row of chunks(doc.pages)) {
      allRows.push({ docId: doc.id, docName: doc.name, page: row.page, text: row.text });
    }
  }
  if (!allRows.length) return [];

  const k1 = 1.5;
  const b = 0.75;
  const tokenized = allRows.map((row) => {
    const words = normalize(row.text).split(/\s+/).filter(Boolean);
    const tf = new Map<string, number>();
    for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1);
    return { ...row, words, tf };
  });
  const totalDocs = tokenized.length;
  const avgdl = tokenized.reduce((sum, d) => sum + d.words.length, 0) / Math.max(1, totalDocs);

  const df = new Map<string, number>();
  for (const term of terms) {
    let count = 0;
    for (const doc of tokenized) {
      if (doc.words.some((w) => w === term || (term.length >= 5 && (w.startsWith(term) || term.startsWith(w))))) {
        count += 1;
      }
    }
    df.set(term, count);
  }

  const normalizedQuery = normalize(question);
  const ranked = tokenized
    .map((doc) => {
      const dl = doc.words.length;
      let score = 0;
      for (const term of terms) {
        const docFreq = df.get(term) ?? 0;
        if (docFreq === 0) continue;
        let freq = doc.tf.get(term) ?? 0;
        if (freq === 0 && term.length >= 5) {
          for (const [w, c] of doc.tf.entries()) {
            if (w.startsWith(term) || term.startsWith(w)) freq += c * 0.65;
          }
        }
        if (freq <= 0) continue;
        const idf = Math.log(1 + (totalDocs - docFreq + 0.5) / (docFreq + 0.5));
        score += idf * ((freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (dl / avgdl))));
      }
      if (score > 0 && normalizedQuery.length >= 6 && normalize(doc.text).includes(normalizedQuery)) {
        score *= 1.35;
      }
      return {
        docId: doc.docId,
        docName: doc.docName,
        page: doc.page,
        text: doc.text,
        score,
      };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || b.text.length - a.text.length);

  const unique: LibraryPassage[] = [];
  for (const item of ranked) {
    if (unique.length >= topK) break;
    const norm = normalize(item.text);
    const dup = unique.some((u) => {
      if (u.docId !== item.docId) return false;
      const uNorm = normalize(u.text);
      return uNorm.includes(norm) || norm.includes(uNorm);
    });
    if (!dup) unique.push(item);
  }
  return unique;
}

export function answerAcrossLibrary(question: string, docs: LibraryDocInput[]): SearchResult {
  const terms = queryTerms(question);
  const turkish = isTurkishQuestion(question);
  const passages = retrieveAcrossLibrary(question, docs, 6);
  const best = passages[0];

  if (!best) {
    const firstDoc = docs[0];
    const fallbackPage = firstDoc?.pages[0];
    return {
      answer: turkish
        ? "Bu soruyla kütüphanedeki belgeler arasında güvenilir bir eşleşme bulunamadı. Daha özgül bir anahtar kelime deneyebilirsin."
        : "I couldn't find a reliable match across your saved library. Try using more specific keywords.",
      page: fallbackPage?.number ?? 1,
      excerpt: fallbackPage?.text.slice(0, 1200) ?? "",
      terms,
      kind: "not-found",
      citations: [],
      scope: "library",
    };
  }

  const pageTag = turkish ? "s." : "p.";
  const summaryParts = passages
    .slice(0, 3)
    .map((p) => `${p.text} (${p.docName} · ${pageTag} ${p.page})`);

  const bestDoc = docs.find((d) => d.id === best.docId);
  const bestPageText = bestDoc?.pages.find((p) => p.number === best.page)?.text ?? best.text;

  return {
    answer: summaryParts.join("\n\n"),
    page: best.page,
    excerpt: bestPageText.slice(0, 1800),
    terms,
    kind: "extractive",
    citations: buildCitations(passages, 4),
    scope: "library",
  };
}

export function formatConversationMarkdown(
  docName: string,
  summary: string,
  messages: ChatMessage[],
): string {
  const date = new Date().toISOString().slice(0, 10);
  const lines: string[] = [
    `# ${docName}`,
    "",
    `_Exported from **Folio** on ${date} (100% local)_`,
    "",
  ];
  if (summary.trim()) {
    lines.push("## Summary", "", summary.trim(), "");
  }
  if (messages.length) {
    lines.push("## Q&A Notes", "");
    for (const msg of messages) {
      lines.push(`### ${msg.question}`, "", msg.answer.trim(), "");
      const cites = msg.citations?.length
        ? msg.citations
        : msg.kind !== "not-found"
          ? [{ page: msg.page, snippet: "" }]
          : [];
      if (cites.length) {
        const citeStr = cites
          .map((c) => (c.docName ? `\`${c.docName} · p. ${c.page}\`` : `\`p. ${c.page}\``))
          .join(", ");
        lines.push(`> Sources: ${citeStr}`, "");
      }
    }
  }
  return lines.join("\n").trim() + "\n";
}
