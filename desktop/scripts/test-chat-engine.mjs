import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });

try {
  const {
    answerAcrossLibrary,
    answerQuestion,
    formatConversationMarkdown,
    looksLikeRunbook,
    parsePlainTextDocument,
    retrieveTopPassages,
    suggestedQuestions,
  } = await server.ssrLoadModule("/src/chatEngine.ts");
  const { buildGroundedRagPrompt } = await server.ssrLoadModule("/src/ollamaClient.ts");

  const pages = [{
    number: 1,
    text: "JANE DOE\nDATA ANALYST\njane.doe@example.com | +44 20 1234 5678\nPROFILE\nData analyst focused on operational reporting.\nEXPERIENCE\nAcme Corp — Data Analyst — 2022–Present\nBuilt dashboards and automated reporting.\nEDUCATION\nUniversity of London — BSc Computer Science\nSKILLS\nPython, SQL, Power BI, Tableau",
    lines: [
      "JANE DOE", "DATA ANALYST", "jane.doe@example.com | +44 20 1234 5678", "PROFILE",
      "Data analyst focused on operational reporting.", "EXPERIENCE", "Acme Corp — Data Analyst — 2022–Present",
      "Built dashboards and automated reporting.", "EDUCATION", "University of London — BSc Computer Science",
      "SKILLS", "Python, SQL, Power BI, Tableau",
    ],
    headings: ["JANE DOE", "DATA ANALYST", "PROFILE", "EXPERIENCE", "EDUCATION", "SKILLS"],
  }];

  // CV checks (TR & EN)
  assert.match(answerQuestion("CV kime ait?", pages).answer, /JANE DOE/);
  assert.match(answerQuestion("Bu CV’nin içeriği ne?", pages).answer, /özgeçmiş/i);
  assert.match(answerQuestion("Nerede çalışmış?", pages).answer, /Acme Corp/);
  assert.match(answerQuestion("Eğitimi nedir?", pages).answer, /University of London/);
  assert.match(answerQuestion("Hangi becerileri var?", pages).answer, /Python.*SQL.*Power BI/);
  assert.match(answerQuestion("İletişim bilgileri ne?", pages).answer, /jane\.doe@example\.com/);
  assert.match(answerQuestion("Bu nedir?", pages).answer, /özgeçmiş/i);
  assert.match(answerQuestion("Bu belge ne belgesi?", pages).answer, /özgeçmiş/i);
  assert.deepEqual(suggestedQuestions(pages, "tr"), ["Bu CV kime ait?", "Adayın deneyimleri neler?", "Hangi becerilere sahip?"]);
  assert.deepEqual(suggestedQuestions(pages, "en"), ["Who is this résumé for?", "What is their work experience?", "What skills are listed?"]);
  assert.equal(answerQuestion("Who is this résumé for?", pages).citations?.length, 1);

  // Generic contract deduplication
  const genericPages = [{
    number: 1,
    text: "HİZMET SÖZLEŞMESİ\nAmaç: Bu sözleşme yerel belge analizi hizmetinin kapsamını düzenler.\nAmaç: Bu sözleşme yerel belge analizi hizmetinin kapsamını düzenler.\nYükümlülükler: Belgeler cihazın dışına çıkarılmaz.",
    lines: [
      "HİZMET SÖZLEŞMESİ",
      "Amaç: Bu sözleşme yerel belge analizi hizmetinin kapsamını düzenler.",
      "Amaç: Bu sözleşme yerel belge analizi hizmetinin kapsamını düzenler.",
      "Yükümlülükler: Belgeler cihazın dışına çıkarılmaz.",
    ],
    headings: ["HİZMET SÖZLEŞMESİ"],
  }];
  const genericAnswer = answerQuestion("Bu belge ne anlatıyor?", genericPages).answer;
  assert.equal((genericAnswer.match(/yerel belge analizi/g) ?? []).length, 1);

  // Multi-page IT Runbook / SOP tests (BM25 + runbook extractor + citations)
  const runbookPages = [
    {
      number: 1,
      text: "IT Operations Network Troubleshooting Runbook (SOP-NET-01)\nPrimary command: python3 netdoctor.py --dns-compare --jitter --clock --mtu\nDHCP 169.254.x.x remediation: run ipconfig /release && ipconfig /renew.",
      lines: [
        "IT Operations Network Troubleshooting Runbook (SOP-NET-01)",
        "Primary command: python3 netdoctor.py --dns-compare --jitter --clock --mtu",
        "DHCP 169.254.x.x remediation: run ipconfig /release && ipconfig /renew.",
      ],
      headings: ["IT Operations Network Troubleshooting Runbook (SOP-NET-01)"],
    },
    {
      number: 2,
      text: "Service Ports & VPN MTU\nReceipt Printer: TCP port 9100 (10.0.4.50:9100).\nPOS Payment Terminal: TCP port 8443.\nIf 1500 bytes fragments while 1400 passes, configure TCP MSS clamping to 1360 bytes.",
      lines: [
        "Service Ports & VPN MTU",
        "Receipt Printer: TCP port 9100 (10.0.4.50:9100).",
        "POS Payment Terminal: TCP port 8443.",
        "If 1500 bytes fragments while 1400 passes, configure TCP MSS clamping to 1360 bytes.",
      ],
      headings: ["Service Ports & VPN MTU"],
    },
    {
      number: 3,
      text: "Escalation Matrix & SLA Targets\nP1 Critical (Full site outage): SLA target 60 minutes. Escalate to Tier-2 Network Ops within 15 minutes.",
      lines: [
        "Escalation Matrix & SLA Targets",
        "P1 Critical (Full site outage): SLA target 60 minutes. Escalate to Tier-2 Network Ops within 15 minutes.",
      ],
      headings: ["Escalation Matrix & SLA Targets"],
    },
  ];

  assert.equal(looksLikeRunbook(runbookPages), true);
  assert.equal(looksLikeRunbook(pages), false);
  assert.match(suggestedQuestions(runbookPages, "en")[0], /ports/i);
  assert.match(suggestedQuestions(runbookPages, "tr")[0], /portlar/i);

  const portAns = answerQuestion("What ports and commands are used?", runbookPages);
  assert.match(portAns.answer, /9100/);
  assert.match(portAns.answer, /netdoctor/);
  assert.ok((portAns.citations ?? []).length >= 1);

  const mtuAns = answerQuestion("What MSS clamping value fixes MTU fragmentation?", runbookPages);
  assert.equal(mtuAns.page, 2);
  assert.match(mtuAns.answer, /1360/);

  const slaAns = answerQuestion("What is the P1 Critical SLA target?", runbookPages);
  assert.equal(slaAns.page, 3);
  assert.match(slaAns.answer, /60 minutes/);

  const topPassages = retrieveTopPassages("TCP 9100 receipt printer", runbookPages, 3);
  assert.equal(topPassages[0].page, 2);

  // Markdown / plain-text parser
  const mdText = `# Intro\nWelcome to Folio local documentation guide with searchable markdown sections.\n${"Extra detail line. ".repeat(18)}\n## Firewall Policy\nOutbound HTTPS uses TCP 443 and DNS uses UDP 53 across branch routers.\n## Backup Schedule\nNightly SQLite backups run at 02:00 UTC and retain 30 daily snapshots.`;
  const mdPages = parsePlainTextDocument(mdText);
  assert.ok(mdPages.length >= 2);
  assert.equal(mdPages[0].number, 1);
  assert.equal(mdPages[1].headings?.[0], "Firewall Policy");

  // Multi-document library BM25 search with cross-file citations
  const libDocs = [
    { id: "doc-runbook", name: "it-network-runbook.pdf", pages: runbookPages },
    { id: "doc-policy", name: "backup-policy.md", pages: mdPages },
  ];
  const libAns = answerAcrossLibrary("When do nightly SQLite backups run?", libDocs);
  assert.equal(libAns.scope, "library");
  assert.match(libAns.answer, /02:00 UTC/);
  assert.equal(libAns.citations?.[0].docId, "doc-policy");
  assert.equal(libAns.citations?.[0].docName, "backup-policy.md");

  // Grounded Ollama RAG prompt (single-doc & multi-doc)
  const ragSingle = buildGroundedRagPrompt("Which port does the receipt printer use?", topPassages, "it-network-runbook.pdf");
  assert.match(ragSingle, /You are Folio/);
  assert.match(ragSingle, /\[Page 2\]/);
  assert.match(ragSingle, /ONLY using the provided excerpts/);

  const ragMulti = buildGroundedRagPrompt(
    "Backup schedule?",
    [{ docName: "backup-policy.md", page: 2, text: "Nightly backups run at 02:00 UTC.", score: 5 }],
    "All Library",
  );
  assert.match(ragMulti, /\[backup-policy\.md · Page 2\]/);

  // Markdown conversation export
  const exported = formatConversationMarkdown("it-network-runbook.pdf", "Short overview.", [
    { id: 1, question: "What is the P1 SLA?", ...slaAns },
  ]);
  assert.match(exported, /^# it-network-runbook\.pdf/);
  assert.match(exported, /Exported from \*\*Folio\*\*/);
  assert.match(exported, /## Summary/);
  assert.match(exported, /## Q&A Notes/);
  assert.match(exported, /`p\. 3`/);

  console.log("Folio chat engine: 26/26 checks passed");
} finally {
  await server.close();
}
