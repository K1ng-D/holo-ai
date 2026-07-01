"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { db } from "@/lib/firebase";
import { doc, onSnapshot } from "firebase/firestore";
import Sidebar from "@/components/Sidebar";
import {
  FiShield,
  FiTarget,
  FiActivity,
  FiZap,
  FiAlertTriangle,
  FiCheckCircle,
  FiXCircle,
  FiChevronDown,
  FiChevronUp,
  FiCpu,
  FiLayers,
  FiFileText,
} from "react-icons/fi";

type Severity = "critical" | "high" | "medium" | "low" | "info" | "unknown";

function clamp(n: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, n));
}

/** Remove ANSI escape sequences + leftover artifacts */
function cleanAnsi(text?: string) {
  if (!text) return "";
  return text
    .replace(/\x1B\[[0-9;]*[A-Za-z]/g, "")
    .replace(/\u001b\[[0-9;]*[A-Za-z]/g, "")
    .replace(/\x1b\[[0-9;]*m/g, "")
    .replace(/\u001b\[[0-9;]*m/g, "")
    .replace(/\[\d+m/g, "")
    .replace(/\[0m/g, "")
    .replace(/\r/g, "");
}

/** Strip most markdown while keeping text readable */
function stripMarkdown(text?: string) {
  if (!text) return "";
  return text
    .replace(/\*\*/g, "")
    .replace(/__/g, "")
    .replace(/\*/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\>\s?/gm, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*[-*•]\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function cleanAI(text?: string) {
  if (!text) return "";

  let t = cleanAnsi(text);

  const prefacePatterns: RegExp[] = [
    /^As a Cybersecurity Analyst.*?\n+/i,
    /^As an? (AI|assistant).*?\n+/i,
    /^Sure,?.*?\n+/i,
    /^I will provide.*?\n+/i,
    /^Based on the scan results.*?\n+/i,
  ];

  for (const re of prefacePatterns) t = t.replace(re, "");

  t = t.replace(/^\s*\*\*([^*]+)\*\*\s*$/gm, "$1");

  t = stripMarkdown(t);
  t = t.replace(/\n{3,}/g, "\n\n").trim();

  return t;
}

function normSeverity(s?: string): Severity {
  const v = (s ?? "").toLowerCase();
  if (v.includes("critical")) return "critical";
  if (v.includes("high")) return "high";
  if (v.includes("medium")) return "medium";
  if (v.includes("low")) return "low";
  if (v.includes("info")) return "info";
  return "unknown";
}

function severityBadge(sev: Severity) {
  const base =
    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium";

  switch (sev) {
    case "critical":
      return (
        <span className={`${base} border-red-100 bg-red-50 text-red-600`}>
          <FiXCircle /> CRITICAL
        </span>
      );
    case "high":
      return (
        <span
          className={`${base} border-orange-100 bg-orange-50 text-orange-600`}
        >
          <FiAlertTriangle /> HIGH
        </span>
      );
    case "medium":
      return (
        <span
          className={`${base} border-yellow-100 bg-yellow-50 text-yellow-700`}
        >
          <FiAlertTriangle /> MEDIUM
        </span>
      );
    case "low":
      return (
        <span className={`${base} border-blue-100 bg-blue-50 text-blue-700`}>
          <FiActivity /> LOW
        </span>
      );
    case "info":
      return (
        <span
          className={`${base} border-emerald-100 bg-emerald-50 text-emerald-700`}
        >
          <FiCheckCircle /> INFO
        </span>
      );
    default:
      return (
        <span className={`${base} border-slate-200 bg-slate-50 text-slate-500`}>
          UNKNOWN
        </span>
      );
  }
}

/**
 * WhatWeb parser:
 * - Collect bracket tokens like [Apache], [PHP], [WordPress]
 * - Collect security header hints if present
 */
function parseWhatWeb(raw?: string) {
  const text = cleanAnsi(raw ?? "");
  const tech = new Map<string, number>();

  const bracketMatches = text.match(/\[[^\]]+\]/g) ?? [];
  for (const m of bracketMatches) {
    const token = m.replace(/^\[|\]$/g, "").trim();
    if (!token) continue;
    tech.set(token, (tech.get(token) ?? 0) + 1);
  }

  const techTop = [...tech.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([name]) => name);

  const hints: string[] = [];
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const headerKeys = [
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
    const lower = line.toLowerCase();
    if (headerKeys.some((k) => lower.startsWith(k))) {
      hints.push(line);
    }
    if (hints.length >= 8) break;
  }

  return { techTop, hints };
}

/**
 * Nuclei parser:
 * - Detect severity from [critical|high|medium|low|info]
 * - Use first bracket token as template-ish label
 * - Aggregate counts + top findings
 */
function parseNuclei(raw?: string) {
  const text = cleanAnsi(raw ?? "");
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

  const counts: Record<Severity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
    unknown: 0,
  };

  type Finding = {
    template: string;
    severity: Severity;
    count: number;
    sample?: string;
  };

  const byKey = new Map<string, Finding>();

  for (const line of lines) {
    const brackets = line.match(/\[[^\]]+\]/g) ?? [];
    const template =
      (brackets[0] ?? "[unknown]").replace(/^\[|\]$/g, "").trim() || "unknown";

    const sevToken = brackets.find((b) =>
      /\[(critical|high|medium|low|info)\]/i.test(b),
    );

    const severity = normSeverity(sevToken?.replace(/^\[|\]$/g, ""));

    counts[severity] = (counts[severity] ?? 0) + 1;

    const key = `${template}__${severity}`;
    const existing = byKey.get(key);

    if (existing) existing.count += 1;
    else
      byKey.set(key, {
        template,
        severity,
        count: 1,
        sample: line.slice(0, 180),
      });
  }

  const sevWeight = (s: Severity) =>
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

  const topFindings = [...byKey.values()]
    .sort((a, b) => {
      const dw = sevWeight(b.severity) - sevWeight(a.severity);
      if (dw !== 0) return dw;
      return b.count - a.count;
    })
    .slice(0, 10);

  return { counts, topFindings, totalLines: lines.length };
}

type AISections = {
  summary: string[];
  severity: string[];
  impact: string[];
  mitigation: string[];
  keywords: string[];
};

function extractKeywordsFromText(text: string) {
  const stop = new Set([
    "dan",
    "atau",
    "yang",
    "dari",
    "untuk",
    "pada",
    "dengan",
    "agar",
    "ini",
    "itu",
    "the",
    "and",
    "or",
    "to",
    "of",
    "in",
    "on",
    "a",
    "an",
    "is",
    "are",
    "was",
    "were",
    "be",
    "as",
    "by",
    "at",
    "it",
    "its",
    "their",
    "your",
    "hasil",
    "scan",
    "scanning",
    "ringkas",
    "rekomendasi",
    "mitigasi",
    "risiko",
    "dampak",
    "severity",
  ]);

  const tokens = (text.toLowerCase().match(/[a-z0-9\-_.]{3,}/g) ?? [])
    .filter((t) => !stop.has(t))
    .filter((t) => !/^\d+$/.test(t));

  const freq = new Map<string, number>();
  for (const t of tokens) freq.set(t, (freq.get(t) ?? 0) + 1);

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k)
    .slice(0, 18);
}

function splitAISections(aiClean: string): AISections {
  const out: AISections = {
    summary: [],
    severity: [],
    impact: [],
    mitigation: [],
    keywords: [],
  };

  if (!aiClean?.trim()) return out;

  const lines = aiClean
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const isHeading = (l: string) => {
    const s = l.toLowerCase();
    return (
      s.startsWith("ringkas") ||
      s.includes("severity") ||
      s.includes("klasifikasi") ||
      s.startsWith("dampak") ||
      s.includes("risiko") ||
      s.startsWith("mitigasi") ||
      s.includes("rekomendasi") ||
      s.includes("kata kunci") ||
      s.includes("keyword")
    );
  };

  let mode: keyof AISections = "summary";

  const push = (m: keyof AISections, l: string) => {
    if (!l) return;
    out[m].push(l);
  };

  for (const raw of lines) {
    const l = raw.replace(/^•\s*/, "• ").trim();
    const low = l.toLowerCase();

    if (isHeading(l) && l.length <= 70) {
      if (low.startsWith("ringkas")) mode = "summary";
      else if (low.includes("severity") || low.includes("klasifikasi"))
        mode = "severity";
      else if (low.startsWith("dampak") || low.includes("risiko"))
        mode = "impact";
      else if (low.startsWith("mitigasi") || low.includes("rekomendasi"))
        mode = "mitigation";
      else if (low.includes("kata kunci") || low.includes("keyword"))
        mode = "keywords";
      continue;
    }

    if (
      low.includes("critical") ||
      low.includes("high") ||
      low.includes("medium") ||
      low.includes("low") ||
      low.includes("info") ||
      low.includes("severity")
    ) {
      push("severity", l);
      continue;
    }

    if (
      low.includes("dampak") ||
      low.includes("impact") ||
      low.includes("risiko") ||
      low.includes("risk") ||
      low.includes("eksploit") ||
      low.includes("kerugian")
    ) {
      push("impact", l);
      continue;
    }

    if (
      low.includes("mitigasi") ||
      low.includes("rekomendasi") ||
      low.includes("perbaiki") ||
      low.includes("patch") ||
      low.includes("konfigur") ||
      low.includes("hardening") ||
      low.includes("validasi") ||
      low.includes("sanitize")
    ) {
      push("mitigation", l);
      continue;
    }

    if (low.includes("kata kunci") || low.includes("keyword")) {
      push("keywords", l);
      continue;
    }

    push(mode, l);
  }

  if (out.keywords.length === 0) {
    const kws = extractKeywordsFromText(aiClean);
    if (kws.length) out.keywords = kws.map((k) => `#${k}`);
  }

  out.summary = out.summary.slice(0, 10);
  out.severity = out.severity.slice(0, 12);
  out.impact = out.impact.slice(0, 10);
  out.mitigation = out.mitigation.slice(0, 14);
  out.keywords = out.keywords.slice(0, 24);

  return out;
}

function AISectionCard({
  title,
  icon,
  lines,
  accent = "blue",
}: {
  title: string;
  icon: ReactNode;
  lines: string[];
  accent?: "blue" | "emerald" | "orange" | "red";
}) {
  const accentClass =
    accent === "emerald"
      ? "border-emerald-100 bg-emerald-50/60"
      : accent === "orange"
        ? "border-orange-100 bg-orange-50/60"
        : accent === "red"
          ? "border-red-100 bg-red-50/60"
          : "border-blue-100 bg-blue-50/60";

  const iconClass =
    accent === "emerald"
      ? "text-emerald-700"
      : accent === "orange"
        ? "text-orange-700"
        : accent === "red"
          ? "text-red-600"
          : "text-blue-700";

  return (
    <div className={`rounded-2xl border ${accentClass} p-4`}>
      <div className="flex items-center gap-2">
        <div className={iconClass}>{icon}</div>
        <p className="font-semibold text-slate-950">{title}</p>
      </div>

      {lines.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">Tidak ada data.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {lines.map((l, idx) => (
            <p
              key={idx}
              className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600"
            >
              {l}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ScanDetailPage() {
  const { id } = useParams();

  const [scan, setScan] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [showRawWhatweb, setShowRawWhatweb] = useState(false);
  const [showRawNuclei, setShowRawNuclei] = useState(false);

  useEffect(() => {
    if (!id) return;

    const unsub = onSnapshot(doc(db, "scans", id as string), (snap) => {
      if (snap.exists()) setScan(snap.data());
      else setScan(null);
      setLoading(false);
    });

    return () => unsub();
  }, [id]);

  const badge = (text: string) => (
    <span className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
      {text}
    </span>
  );

  const progress = useMemo(() => {
    if (!scan) return 0;

    const status = (scan.status || "").toLowerCase();

    const hasWhatweb = !!scan.whatwebResult;
    const hasNuclei = scan.scanType === "full" ? !!scan.nucleiResult : true;
    const hasAI = !!scan.llmAnalysis;

    if (status === "running") {
      if (!hasWhatweb) return 10;
      if (hasWhatweb && !hasNuclei) return 40;
      if (hasWhatweb && hasNuclei) return 70;
    }

    if (status === "completed") {
      return 80;
    }

    if (status === "analyzing holo ai") {
      return 90;
    }

    if (status === "analyzed") {
      return 100;
    }

    if (hasAI) return 100;
    if (hasWhatweb && hasNuclei) return 80;
    if (hasWhatweb) return 40;

    return 0;
  }, [scan]);

  const cleanWhatweb = useMemo(
    () => cleanAnsi(scan?.whatwebResult),
    [scan?.whatwebResult],
  );

  const cleanNuclei = useMemo(
    () => cleanAnsi(scan?.nucleiResult),
    [scan?.nucleiResult],
  );

  const ww = useMemo(() => parseWhatWeb(cleanWhatweb), [cleanWhatweb]);
  const nuclei = useMemo(() => parseNuclei(cleanNuclei), [cleanNuclei]);
  const hasNuclei = scan?.scanType === "full" && !!cleanNuclei;

  const aiText = useMemo(() => cleanAI(scan?.llmAnalysis), [scan?.llmAnalysis]);
  const aiSectionsBase = useMemo(() => splitAISections(aiText), [aiText]);

  const aiSections = useMemo(() => {
    const s = { ...aiSectionsBase };

    if (s.severity.length === 0 && hasNuclei) {
      s.severity = [
        `Critical: ${nuclei.counts.critical ?? 0}`,
        `High: ${nuclei.counts.high ?? 0}`,
        `Medium: ${nuclei.counts.medium ?? 0}`,
        `Low: ${nuclei.counts.low ?? 0}`,
        `Info: ${nuclei.counts.info ?? 0}`,
      ];
    }

    return s;
  }, [aiSectionsBase, hasNuclei, nuclei.counts]);

  const sevOrder: Severity[] = [
    "critical",
    "high",
    "medium",
    "low",
    "info",
    "unknown",
  ];

  const maxSev = useMemo(() => {
    const v = Math.max(...sevOrder.map((k) => nuclei.counts[k] ?? 0), 1);
    return v;
  }, [nuclei.counts]);

  const statusChip = (statusRaw: string) => {
    const s = (statusRaw ?? "").toLowerCase();
    const base = "rounded-full border px-2.5 py-1 text-xs font-medium";

    if (s === "running")
      return (
        <span className={`${base} border-blue-100 bg-blue-50 text-blue-700`}>
          RUNNING
        </span>
      );

    if (s === "done" || s === "completed" || s === "success")
      return (
        <span
          className={`${base} border-emerald-100 bg-emerald-50 text-emerald-700`}
        >
          DONE
        </span>
      );

    if (s === "failed" || s === "error")
      return (
        <span className={`${base} border-red-100 bg-red-50 text-red-600`}>
          FAILED
        </span>
      );

    if (s === "analyzed")
      return (
        <span
          className={`${base} border-emerald-100 bg-emerald-50 text-emerald-700`}
        >
          ANALYZED
        </span>
      );

    return (
      <span className={`${base} border-slate-200 bg-slate-50 text-slate-500`}>
        {(statusRaw ?? "UNKNOWN").toUpperCase()}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-[#f6f8fb] text-slate-900">
        <Sidebar />

        <main className="flex-1 p-6 md:p-10">
          <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700">
              <FiActivity />
              <span>Loading</span>
            </div>

            <h1 className="mt-4 text-2xl font-semibold text-slate-950">
              Loading scan detail...
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Mengambil data scan dari Firestore.
            </p>
          </div>
        </main>
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="flex min-h-screen bg-[#f6f8fb] text-slate-900">
        <Sidebar />

        <main className="flex-1 p-6 md:p-10">
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-red-100 bg-red-50 text-red-600">
              <FiXCircle />
            </div>

            <h1 className="mt-4 text-2xl font-semibold text-slate-950">
              Scan not found
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Data scan tidak ditemukan atau sudah dihapus.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const safeProgress = clamp(progress);

  return (
    <div className="flex min-h-screen bg-[#f6f8fb] text-slate-900">
      <Sidebar />

      <main className="flex-1 p-6 md:p-10">
        {/* Header */}
        <section className="mb-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700">
                <FiShield />
                <span>Scan Detail</span>
              </div>

              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
                Detail Console
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500 md:text-base">
                Highlight penting dari WhatWeb, Nuclei, dan AI Notes dalam
                tampilan yang rapi dan mudah dibaca.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600">
                <FiTarget />
                <span className="break-all">{scan.targetUrl}</span>
              </span>

              <span className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600">
                <FiActivity />
                Type: {scan.scanType}
              </span>

              <span className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2">
                {statusChip(scan.status)}
                <span className="text-sm font-medium text-slate-600">
                  {safeProgress}%
                </span>
              </span>
            </div>
          </div>
        </section>

        {/* Layout */}
        <section className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          {/* LEFT */}
          <div className="space-y-6 xl:col-span-3">
            {/* Overview */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-400">Target</p>

                  <p className="mt-1 break-all text-lg font-semibold text-slate-950">
                    {scan.targetUrl}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-500">
                      Scan ID: {id as string}
                    </span>

                    <span className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                      {scan.scanType === "full" ? "DEEP" : "FAST"}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700">
                  <FiZap />
                  <span>{scan.status}</span>
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                  <span>Progress</span>
                  <span className="text-slate-600">{safeProgress}%</span>
                </div>

                <div className="mt-2 h-3 w-full overflow-hidden rounded-full border border-slate-200 bg-slate-100">
                  <div
                    className={[
                      "h-full rounded-full transition-all",
                      safeProgress >= 100 ? "bg-emerald-500" : "bg-blue-600",
                    ].join(" ")}
                    style={{ width: `${safeProgress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* WhatWeb Highlights */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <FiCpu className="text-blue-700" />
                  <h2 className="text-xl font-semibold text-slate-950">
                    WhatWeb Highlights
                  </h2>
                </div>

                {badge("FINGERPRINT")}
              </div>

              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Teknologi atau komponen yang terdeteksi dari hasil fingerprint.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {(ww.techTop.length ? ww.techTop : ["(no parsed tech)"]).map(
                  (t) => (
                    <span
                      key={t}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600"
                    >
                      {t}
                    </span>
                  ),
                )}
              </div>

              {ww.hints.length > 0 && (
                <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-950">
                    Security header hints
                  </p>

                  <ul className="mt-2 space-y-1 text-xs text-slate-600">
                    {ww.hints.map((h, i) => (
                      <li key={i} className="break-all font-mono">
                        {h}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!!cleanWhatweb && (
                <button
                  type="button"
                  onClick={() => setShowRawWhatweb((v) => !v)}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
                >
                  {showRawWhatweb ? <FiChevronUp /> : <FiChevronDown />}
                  {showRawWhatweb ? "Hide raw WhatWeb" : "Show raw WhatWeb"}
                </button>
              )}

              {showRawWhatweb && (
                <pre className="mt-4 overflow-x-auto whitespace-pre-wrap rounded-2xl border border-slate-200 bg-slate-950 p-4 text-xs text-slate-100">
                  {cleanWhatweb}
                </pre>
              )}
            </div>

            {/* Nuclei Highlights */}
            {scan.scanType === "full" && (
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <FiLayers className="text-blue-700" />
                    <h2 className="text-xl font-semibold text-slate-950">
                      Nuclei Highlights
                    </h2>
                  </div>

                  {badge("FINDINGS")}
                </div>

                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  Severity distribution dan temuan paling penting dari output
                  Nuclei.
                </p>

                <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-950">
                    Severity distribution
                  </p>

                  <div className="mt-3 space-y-3">
                    {sevOrder.map((sev) => {
                      const val = nuclei.counts[sev] ?? 0;
                      const w = Math.round((val / maxSev) * 100);

                      return (
                        <div key={sev} className="flex items-center gap-3">
                          <div className="w-28 shrink-0">
                            {severityBadge(sev)}
                          </div>

                          <div className="h-3 flex-1 overflow-hidden rounded-full border border-slate-200 bg-white">
                            <div
                              className="h-full rounded-full bg-blue-600"
                              style={{ width: `${w}%` }}
                            />
                          </div>

                          <div className="w-10 text-right text-xs font-medium text-slate-500">
                            {val}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-3 text-xs text-slate-400">
                    Parsed lines:{" "}
                    <span className="font-medium text-slate-600">
                      {nuclei.totalLines}
                    </span>
                  </div>
                </div>

                <div className="mt-5">
                  <p className="text-sm font-semibold text-slate-950">
                    Top findings
                  </p>

                  {nuclei.topFindings.length === 0 ? (
                    <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                      No findings parsed. Kamu bisa buka raw output untuk cek
                      detail.
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 gap-3">
                      {nuclei.topFindings.map((f, idx) => (
                        <div
                          key={`${f.template}_${f.severity}_${idx}`}
                          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="break-all font-semibold text-slate-950">
                                {f.template}
                              </p>

                              <p className="mt-1 text-xs text-slate-400">
                                occurrences:{" "}
                                <span className="font-medium text-slate-600">
                                  {f.count}
                                </span>
                              </p>
                            </div>

                            {severityBadge(f.severity)}
                          </div>

                          {f.sample && (
                            <p className="mt-3 break-all font-mono text-xs leading-relaxed text-slate-500">
                              {f.sample}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {!!cleanNuclei && (
                  <button
                    type="button"
                    onClick={() => setShowRawNuclei((v) => !v)}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
                  >
                    {showRawNuclei ? <FiChevronUp /> : <FiChevronDown />}
                    {showRawNuclei ? "Hide raw Nuclei" : "Show raw Nuclei"}
                  </button>
                )}

                {showRawNuclei && (
                  <pre className="mt-4 overflow-x-auto whitespace-pre-wrap rounded-2xl border border-slate-200 bg-slate-950 p-4 text-xs text-slate-100">
                    {cleanNuclei}
                  </pre>
                )}

                {!hasNuclei && (
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                    Nuclei output belum tersedia.
                  </div>
                )}
              </div>
            )}

            {/* Recommendations */}
            {Array.isArray(scan.recommendations) &&
              scan.recommendations.length > 0 && (
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="text-xl font-semibold text-slate-950">
                      Mitigation Recommendations
                    </h2>

                    {badge("CBF")}
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Rekomendasi mitigasi yang paling relevan untuk hasil scan.
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-3">
                    {scan.recommendations
                      .slice(0, 6)
                      .map((rec: any, index: number) => (
                        <div
                          key={index}
                          className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="font-semibold text-slate-950">
                              {rec.title}
                            </p>

                            {typeof rec.score === "number" && (
                              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-500">
                                score: {rec.score.toFixed(4)}
                              </span>
                            )}
                          </div>

                          <p className="mt-2 text-sm leading-relaxed text-slate-500">
                            {rec.description}
                          </p>
                        </div>
                      ))}
                  </div>

                  {scan.recommendations.length > 6 && (
                    <p className="mt-3 text-xs text-slate-400">
                      Menampilkan 6 teratas dari {scan.recommendations.length}.
                    </p>
                  )}
                </div>
              )}
          </div>

          {/* RIGHT */}
          <div className="space-y-6 xl:col-span-2">
            {/* AI Notes */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <FiFileText className="text-blue-700" />

                  <h2 className="text-xl font-semibold text-slate-950">
                    AI Notes
                  </h2>
                </div>

                {badge("CLEAN")}
              </div>

              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Output AI dibersihkan dan dipetakan ke beberapa section agar
                mudah dibaca.
              </p>

              {!aiText ? (
                <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                  Belum ada AI analysis untuk scan ini.
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-1 gap-4">
                  <AISectionCard
                    title="Ringkas hasil scanning"
                    icon={<FiShield />}
                    lines={aiSections.summary}
                    accent="blue"
                  />

                  <AISectionCard
                    title="Klasifikasikan severity"
                    icon={<FiActivity />}
                    lines={aiSections.severity}
                    accent="orange"
                  />

                  <AISectionCard
                    title="Jelaskan dampak risiko"
                    icon={<FiAlertTriangle />}
                    lines={aiSections.impact}
                    accent="red"
                  />

                  <AISectionCard
                    title="Berikan rekomendasi mitigasi"
                    icon={<FiCheckCircle />}
                    lines={aiSections.mitigation}
                    accent="emerald"
                  />

                  <AISectionCard
                    title="Ekstrak kata kunci vulnerability"
                    icon={<FiZap />}
                    lines={aiSections.keywords}
                    accent="blue"
                  />
                </div>
              )}
            </div>

            {/* Reading guide */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
              <div className="flex items-center gap-2 text-blue-700">
                <FiShield />
                <h3 className="font-semibold">How to read</h3>
              </div>

              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-500">
                <li>
                  • WhatWeb: fokus ke tech stack dan security header hints.
                </li>
                <li>
                  • Nuclei: lihat severity distribution dan top templates.
                </li>
                <li>• AI Notes: ringkasan dibagi section agar lebih rapi.</li>
              </ul>

              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">
                Agar output makin bersih sejak awal, jalankan tool dengan{" "}
                <span className="font-medium text-slate-700">
                  whatweb --no-colour
                </span>{" "}
                dan{" "}
                <span className="font-medium text-slate-700">
                  nuclei -no-color
                </span>
                .
              </div>
            </div>
          </div>
        </section>

        <p className="mt-8 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} • Detail Console
        </p>
      </main>
    </div>
  );
}
