import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });

try {
  const { answerQuestion, looksLikeRunbook, retrieveTopPassages, suggestedQuestions } =
    await server.ssrLoadModule("/src/chatEngine.ts");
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

  assert.match(answerQuestion("CV kime ait?", pages).answer, /JANE DOE/);
  assert.match(answerQuestion("Bu CV’nin içeriği ne?", pages).answer, /özgeçmiş/i);
  assert.match(answerQuestion("Nerede çalışmış?", pages).answer, /Acme Corp/);
  assert.match(answerQuestion("Eğitimi nedir?", pages).answer, /University of London/);
  assert.match(answerQuestion("Hangi becerileri var?", pages).answer, /Python.*SQL.*Power BI/);
  assert.match(answerQuestion("İletişim bilgileri ne?", pages).answer, /jane\.doe@example\.com/);
  assert.match(answerQuestion("Bu nedir?", pages).answer, /özgeçmiş/i);
  assert.match(answerQuestion("Bu belge ne belgesi?", pages).answer, /özgeçmiş/i);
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
  assert.deepEqual(suggestedQuestions(pages), ["Bu CV kime ait?", "Adayın deneyimleri neler?", "Hangi becerilere sahip?"]);

  // Multi-page IT Runbook / SOP tests (BM25 + runbook extractor + Ollama prompt)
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
  assert.match(suggestedQuestions(runbookPages)[0], /portlar/i);

  const portAns = answerQuestion("Hangi portlar ve komutlar kullanılıyor?", runbookPages);
  assert.match(portAns.answer, /9100/);
  assert.match(portAns.answer, /netdoctor/);

  const mtuAns = answerQuestion("What MSS clamping value fixes MTU fragmentation?", runbookPages);
  assert.equal(mtuAns.page, 2);
  assert.match(mtuAns.answer, /1360/);

  const slaAns = answerQuestion("What is the P1 Critical SLA target?", runbookPages);
  assert.equal(slaAns.page, 3);
  assert.match(slaAns.answer, /60 minutes/);

  const topPassages = retrieveTopPassages("TCP 9100 receipt printer", runbookPages, 3);
  assert.equal(topPassages[0].page, 2);
  const ragPrompt = buildGroundedRagPrompt("Which port does the receipt printer use?", topPassages, "it-network-runbook.pdf");
  assert.match(ragPrompt, /\[Page 2\]/);
  assert.match(ragPrompt, /ONLY using the provided excerpts/);

  console.log("Chat engine: 18/18 checks passed");
} finally {
  await server.close();
}
