export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { db } from "@/lib/firebase";
import {
  doc,
  getDoc,
  updateDoc,
  collection,
  getDocs,
} from "firebase/firestore";

import {
  tokenize,
  computeTF,
  computeIDF,
  computeTFIDF,
  cosineSimilarity,
} from "@/lib/cbf";

/* Fetch with timeout */
async function fetchWithTimeout(url: string, options: any, timeout = 300000) {
  return Promise.race([
    fetch(url, options),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("LLM Timeout")), timeout),
    ),
  ]);
}

function stripAnsi(text: string) {
  return (text || "")
    .replace(/\x1B\[[0-9;]*[A-Za-z]/g, "")
    .replace(/\u001b\[[0-9;]*[A-Za-z]/g, "")
    .replace(/\x1b\[[0-9;]*m/g, "")
    .replace(/\u001b\[[0-9;]*m/g, "")
    .replace(/\[\d+m/g, "")
    .replace(/\[0m/g, "")
    .replace(/\r/g, "");
}

function summarizeWhatweb(raw: string) {
  const text = stripAnsi(raw || "");
  const bracketMatches = text.match(/\[[^\]]+\]/g) ?? [];
  const freq = new Map<string, number>();
  for (const b of bracketMatches) {
    const token = b.replace(/^\[|\]$/g, "").trim();
    if (!token) continue;
    freq.set(token, (freq.get(token) ?? 0) + 1);
  }
  const techTop = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([k]) => k);

  const hints: string[] = [];
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const keys = [
    "server:",
    "x-powered-by:",
    "strict-transport-security:",
    "content-security-policy:",
    "x-frame-options:",
    "x-content-type-options:",
    "referrer-policy:",
    "permissions-policy:",
  ];
  for (const line of lines) {
    const low = line.toLowerCase();
    if (keys.some((k) => low.startsWith(k))) hints.push(line);
    if (hints.length >= 8) break;
  }

  return { techTop, hints };
}

function summarizeNuclei(raw: string) {
  const text = stripAnsi(raw || "");
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

  const counts = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
    unknown: 0,
  };

  const byTemplate = new Map<
    string,
    { template: string; severity: string; count: number }
  >();

  for (const line of lines) {
    const br = line.match(/\[[^\]]+\]/g) ?? [];
    const template =
      (br[0] ?? "[unknown]").replace(/^\[|\]$/g, "").trim() || "unknown";
    const sevToken = br.find((b) =>
      /\[(critical|high|medium|low|info)\]/i.test(b),
    );
    const sev = (sevToken ?? "[unknown]").replace(/^\[|\]$/g, "").toLowerCase();

    const keySev =
      sev === "critical"
        ? "critical"
        : sev === "high"
          ? "high"
          : sev === "medium"
            ? "medium"
            : sev === "low"
              ? "low"
              : sev === "info"
                ? "info"
                : "unknown";

    (counts as any)[keySev]++;

    const key = `${template}__${keySev}`;
    const ex = byTemplate.get(key);
    if (ex) ex.count++;
    else byTemplate.set(key, { template, severity: keySev, count: 1 });
  }

  const weight = (s: string) =>
    s === "critical"
      ? 5
      : s === "high"
        ? 4
        : s === "medium"
          ? 3
          : s === "low"
            ? 2
            : s === "info"
              ? 1
              : 0;

  const top = [...byTemplate.values()]
    .sort((a, b) => {
      const dw = weight(b.severity) - weight(a.severity);
      return dw !== 0 ? dw : b.count - a.count;
    })
    .slice(0, 10);

  return { counts, top, totalLines: lines.length };
}

export async function POST(req: Request) {
  try {
    const { scanId } = await req.json();

    const scanRef = doc(db, "scans", scanId);
    const scanSnap = await getDoc(scanRef);

    if (!scanSnap.exists()) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }

    const scanData: any = scanSnap.data();

    // status -> analyzing
    await updateDoc(scanRef, { status: "analyzing Holo AI" });

    // Ringkas output untuk LLM (biar cepat)
    const ww = summarizeWhatweb(scanData.whatwebResult || "");
    const nu = summarizeNuclei(scanData.nucleiResult || "");

    const combinedResult = `
WHATWEB (Ringkas):
- Tech terdeteksi: ${ww.techTop.join(", ") || "(tidak terdeteksi)"}
- Security header hints:
${ww.hints.length ? ww.hints.map((h) => `  - ${h}`).join("\n") : "  - (tidak ada)"}

NUCLEI (Ringkas):
- Total baris hasil: ${nu.totalLines}
- Severity counts:
  - Critical: ${nu.counts.critical}
  - High: ${nu.counts.high}
  - Medium: ${nu.counts.medium}
  - Low: ${nu.counts.low}
  - Info: ${nu.counts.info}
- Top templates:
${nu.top.length ? nu.top.map((t) => `  - [${t.severity}] ${t.template} (x${t.count})`).join("\n") : "  - (tidak ada)"}

Catatan: Jangan tampilkan karakter ANSI/escape code.
`;

    const prompt = `
Gunakan bahasa Indonesia sepenuhnya.

Format output HARUS seperti ini (tanpa markdown tebal ** dan tanpa kalimat pembuka seperti "As a Cybersecurity Analyst"):

Ringkas hasil scanning
- ...

Klasifikasikan severity
- Critical: ...
- High: ...
- Medium: ...
- Low: ...
- Info: ...

Jelaskan dampak risiko
- ...

Berikan rekomendasi mitigasi
- ...

Ekstrak kata kunci vulnerability
- Tulis 10 sampai 20 keyword teknis yang paling relevan.
- Gunakan istilah pendek dan spesifik.
- Prioritaskan nama vulnerability, teknologi, protokol, header, severity, dan dampak teknis.
- Format wajib menggunakan hashtag.
- Jangan gunakan kata umum seperti scanning, hasil, sistem, risiko, data, keamanan.

Contoh format:
- #tls #ssl #weak_cipher #deprecated_protocol #security_header #missing_header #hsts #csp #x_frame_options #clickjacking

Data ringkas:
${combinedResult}
`.trim();

    // Call Ollama with limits
    const ollamaResponse: any = await fetchWithTimeout(
      "http://localhost:11434/api/generate",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "llama3",
          prompt,
          stream: false,
          options: {
            num_predict: 450,
            temperature: 0.2,
          },
        }),
      },
      300000, // 5 minutes
    );

    const data = await ollamaResponse.json();

    if (!data.response) {
      throw new Error("LLM tidak mengembalikan response");
    }

    const llmText = String(data.response || "").trim();

    // Get mitigations
    const mitigationsSnap = await getDocs(collection(db, "mitigations"));

    const mitigationDocs: any[] = [];
    const docsTokens: string[][] = [];

    mitigationsSnap.forEach((docItem) => {
      const mData: any = docItem.data();

      const title = mData.title || "";
      const description = mData.description || "";
      const category = mData.category || "";
      const severity = mData.severity || "";

      const keywords = Array.isArray(mData.keywords)
        ? mData.keywords.join(" ")
        : mData.keywords || "";

      const aliases = Array.isArray(mData.aliases)
        ? mData.aliases.join(" ")
        : mData.aliases || "";

      const vulnerabilityTypes = Array.isArray(mData.vulnerabilityTypes)
        ? mData.vulnerabilityTypes.join(" ")
        : mData.vulnerabilityTypes || "";

      const solutionSteps = Array.isArray(mData.solutionSteps)
        ? mData.solutionSteps.join(" ")
        : mData.solutionSteps || "";

      const mitigationText = `
    ${title} ${title} ${title}
    ${keywords} ${keywords} ${keywords}
    ${aliases} ${aliases}
    ${vulnerabilityTypes} ${vulnerabilityTypes}
    ${category}
    ${severity}
    ${description}
    ${solutionSteps}
  `;

      const tokens = tokenize(mitigationText);

      mitigationDocs.push({
        title,
        description,
        category,
        severity,
        keywords,
        aliases,
        vulnerabilityTypes,
        solutionSteps,
        tokens,
      });

      docsTokens.push(tokens);
    });

    if (mitigationDocs.length === 0) {
      await updateDoc(scanRef, {
        llmAnalysis: llmText,
        recommendations: [],
        status: "analyzed",
        analyzedAt: new Date(),
      });

      return NextResponse.json({ success: true });
    }

    // CBF (TF-IDF + COSINE)
    const hashtagKeywords = (llmText.match(/#[a-zA-Z0-9_.-]+/g) || [])
      .map((k) => k.replace("#", ""))
      .join(" ");

    const topTemplates = nu.top
      .map((t) => `${t.template} ${t.severity}`)
      .join(" ");

    const severityText = `
critical ${nu.counts.critical}
high ${nu.counts.high}
medium ${nu.counts.medium}
low ${nu.counts.low}
info ${nu.counts.info}
`;

    const importantOnlyFromLLM = llmText
      .split("\n")
      .filter((line) => {
        const low = line.toLowerCase();

        return (
          low.includes("#") ||
          low.includes("tls") ||
          low.includes("ssl") ||
          low.includes("cipher") ||
          low.includes("header") ||
          low.includes("csp") ||
          low.includes("hsts") ||
          low.includes("x-frame") ||
          low.includes("x-content") ||
          low.includes("cookie") ||
          low.includes("csrf") ||
          low.includes("xss") ||
          low.includes("sql") ||
          low.includes("injection") ||
          low.includes("misconfiguration") ||
          low.includes("deprecated") ||
          low.includes("outdated") ||
          low.includes("weak")
        );
      })
      .join(" ");

    const queryText = `
  ${hashtagKeywords} ${hashtagKeywords} ${hashtagKeywords} ${hashtagKeywords} ${hashtagKeywords}
  ${topTemplates} ${topTemplates} ${topTemplates}
  ${severityText}
  ${importantOnlyFromLLM}
`;

    const queryTokens = tokenize(queryText);
    docsTokens.push(queryTokens);

    const idf = computeIDF(docsTokens);
    const queryTF = computeTF(queryTokens);
    const queryTFIDF = computeTFIDF(queryTF, idf);

    const scores = mitigationDocs.map((docData, index) => {
      const tf = computeTF(docsTokens[index]);
      const tfidf = computeTFIDF(tf, idf);
      const similarity = cosineSimilarity(queryTFIDF, tfidf);

      const querySet = new Set(queryTokens);
      const matchedTerms = [...new Set(docsTokens[index])]
        .filter((term) => querySet.has(term))
        .slice(0, 12);

      return {
        title: docData.title,
        description: docData.description,
        category: docData.category,
        severity: docData.severity,
        score: similarity,
        scorePercent: similarity * 100,
        matchedTerms,
      };
    });

    scores.sort((a, b) => b.score - a.score);
    const top3 = scores.slice(0, 3);

    await updateDoc(scanRef, {
      llmAnalysis: llmText,
      recommendations: top3,
      status: "analyzed",
      analyzedAt: new Date(),
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("🔥 ANALYZE ERROR:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
