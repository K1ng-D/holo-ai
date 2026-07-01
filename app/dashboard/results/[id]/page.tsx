"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { db } from "@/lib/firebase";
import { doc, onSnapshot } from "firebase/firestore";
import Sidebar from "@/components/Sidebar";
import { motion } from "framer-motion";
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
  return (
    text
      // ANSI CSI sequences (common)
      .replace(/\x1B\[[0-9;]*[A-Za-z]/g, "")
      .replace(/\u001b\[[0-9;]*[A-Za-z]/g, "")
      .replace(/\x1b\[[0-9;]*m/g, "")
      .replace(/\u001b\[[0-9;]*m/g, "")
      // literal remnants sometimes stored
      .replace(/\[\d+m/g, "")
      .replace(/\[0m/g, "")
      .replace(/\r/g, "")
  );
}

/** Strip most markdown while keeping text readable */
function stripMarkdown(text?: string) {
  if (!text) return "";
  return (
    text
      // bold/italic markers
      .replace(/\*\*/g, "")
      .replace(/__/g, "")
      .replace(/\*/g, "")
      // headings like ### Title
      .replace(/^#{1,6}\s+/gm, "")
      // blockquotes
      .replace(/^\>\s?/gm, "")
      // inline code
      .replace(/`([^`]+)`/g, "$1")
      // list markers "- " / "* " / "• "
      .replace(/^\s*[-*•]\s+/gm, "• ")
      // normalize extra blank lines
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}

/**
 * Clean AI:
 * - remove ANSI
 * - remove common preface lines ("As a Cybersecurity Analyst...")
 * - turn **Heading** -> Heading
 * - strip markdown
 */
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

  // **Ringkas hasil scanning** -> Ringkas hasil scanning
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
    "rounded-full border px-2.5 py-1 text-xs inline-flex items-center gap-1";

  switch (sev) {
    case "critical":
      return (
        <span
          className={`${base} border-red-300/25 bg-red-500/15 text-red-200`}
        >
          <FiXCircle /> CRITICAL
        </span>
      );
    case "high":
      return (
        <span
          className={`${base} border-orange-300/25 bg-orange-500/15 text-orange-200`}
        >
          <FiAlertTriangle /> HIGH
        </span>
      );
    case "medium":
      return (
        <span
          className={`${base} border-yellow-300/25 bg-yellow-500/15 text-yellow-200`}
        >
          <FiAlertTriangle /> MEDIUM
        </span>
      );
    case "low":
      return (
        <span
          className={`${base} border-cyan-300/20 bg-cyan-300/10 text-cyan-200`}
        >
          <FiActivity /> LOW
        </span>
      );
    case "info":
      return (
        <span className={`${base} border-white/10 bg-white/5 text-white/65`}>
          <FiCheckCircle /> INFO
        </span>
      );
    default:
      return (
        <span className={`${base} border-white/10 bg-white/5 text-white/60`}>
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

/** AI sections plotting */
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

    // switch by heading-like lines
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

    // keyword-based routing even if no headings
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

    // default keep current mode
    push(mode, l);
  }

  // auto keyword extract if empty
  if (out.keywords.length === 0) {
    const kws = extractKeywordsFromText(aiClean);
    if (kws.length) out.keywords = kws.map((k) => `#${k}`);
  }

  // cap verbosity per section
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
  accent = "cyan",
}: {
  title: string;
  icon: React.ReactNode;
  lines: string[];
  accent?: "cyan" | "fuchsia" | "emerald" | "orange";
}) {
  const accentClass =
    accent === "fuchsia"
      ? "border-fuchsia-300/15 bg-fuchsia-400/5"
      : accent === "emerald"
        ? "border-emerald-300/15 bg-emerald-400/5"
        : accent === "orange"
          ? "border-orange-300/15 bg-orange-400/5"
          : "border-cyan-300/15 bg-cyan-300/5";

  return (
    <div className={`rounded-2xl border ${accentClass} p-4`}>
      <div className="flex items-center gap-2">
        <div className="text-cyan-200">{icon}</div>
        <p className="font-semibold text-white">{title}</p>
      </div>

      {lines.length === 0 ? (
        <p className="mt-2 text-sm text-white/60">Tidak ada data.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {lines.map((l, idx) => (
            <p
              key={idx}
              className="text-sm text-white/80 leading-relaxed whitespace-pre-wrap break-words"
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
    <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-xs text-cyan-200">
      {text}
    </span>
  );

  const progress = useMemo(() => {
    if (!scan) return 0;

    const status = (scan.status || "").toLowerCase();

    const hasWhatweb = !!scan.whatwebResult;
    const hasNuclei = scan.scanType === "full" ? !!scan.nucleiResult : true;
    const hasAI = !!scan.llmAnalysis;

    // tahap scan awal
    if (status === "running") {
      if (!hasWhatweb) return 10;
      if (hasWhatweb && !hasNuclei) return 40;
      if (hasWhatweb && hasNuclei) return 70;
    }

    // scan selesai → masuk AI
    if (status === "completed") {
      return 80;
    }

    // AI sedang proses
    if (status === "analyzing holo ai") {
      return 90;
    }

    // semua selesai
    if (status === "analyzed") {
      return 100;
    }

    // fallback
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

  // AI plotted into 5 titled sections
  const aiText = useMemo(() => cleanAI(scan?.llmAnalysis), [scan?.llmAnalysis]);
  const aiSectionsBase = useMemo(() => splitAISections(aiText), [aiText]);

  // Inject severity classification from Nuclei if AI didn’t provide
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

  // Simple severity distribution plot bars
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
    const base = "rounded-full border px-2.5 py-1 text-xs";

    if (s === "running")
      return (
        <span
          className={`${base} border-cyan-300/20 bg-cyan-300/10 text-cyan-200`}
        >
          RUNNING
        </span>
      );
    if (s === "done" || s === "completed" || s === "success")
      return (
        <span
          className={`${base} border-emerald-300/20 bg-emerald-300/10 text-emerald-200`}
        >
          DONE
        </span>
      );
    if (s === "failed" || s === "error")
      return (
        <span
          className={`${base} border-red-300/20 bg-red-500/10 text-red-200`}
        >
          FAILED
        </span>
      );
    return (
      <span className={`${base} border-white/10 bg-white/5 text-white/60`}>
        {(statusRaw ?? "UNKNOWN").toUpperCase()}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-[#05070f] text-white">
        <Sidebar />
        <div className="flex-1 p-10">Loading...</div>
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="flex min-h-screen bg-[#05070f] text-white">
        <Sidebar />
        <div className="flex-1 p-10">Scan not found</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#05070f] text-white">
      <Sidebar />

      <div className="relative flex-1 overflow-hidden">
        {/* glow blobs */}
        <div className="pointer-events-none absolute -top-40 -left-40 h-[420px] w-[420px] rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -right-40 h-[520px] w-[520px] rounded-full bg-fuchsia-500/20 blur-3xl" />

        {/* grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.25]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(34,211,238,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.08) 1px, transparent 1px)",
            backgroundSize: "42px 42px",
          }}
        />

        <div className="relative p-8 md:p-10">
          {/* Header */}
          <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-white/5 px-3 py-1 text-cyan-200">
                <FiShield />
                <span className="text-sm">Scan Detail</span>
              </div>

              <h1 className="mt-3 text-3xl md:text-4xl font-bold tracking-tight">
                Detail <span className="text-cyan-300">Console</span>
              </h1>

              <p className="mt-2 text-sm md:text-base text-white/60">
                Highlight penting dari WhatWeb, Nuclei, dan AI Notes — rapi
                tanpa dump mentah.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-white/70">
                <FiTarget />
                <span className="text-sm break-all">{scan.targetUrl}</span>
              </span>

              <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-white/70">
                <FiActivity />
                <span className="text-sm">Type: {scan.scanType}</span>
              </span>

              <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2">
                {statusChip(scan.status)}
                <span className="text-sm text-white/70">{progress}%</span>
              </span>
            </div>
          </div>

          {/* Layout */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
            {/* LEFT */}
            <div className="xl:col-span-3 space-y-6">
              {/* Overview */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur shadow-[0_0_0_1px_rgba(255,255,255,0.04)]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm text-white/60">Target</p>
                    <p className="mt-1 break-all text-lg font-semibold">
                      {scan.targetUrl}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/60">
                        Scan ID: {id as string}
                      </span>
                      <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-xs text-cyan-200">
                        {scan.scanType === "full" ? "DEEP" : "FAST"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-cyan-200">
                    <FiZap />
                    <span className="text-sm">{scan.status}</span>
                  </div>
                </div>

                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs text-white/50">
                    <span>Progress</span>
                    <span className="text-white/70">{progress}%</span>
                  </div>
                  <div className="mt-2 h-3 w-full overflow-hidden rounded-full border border-white/10 bg-white/5">
                    <div
                      className="h-3 rounded-full bg-gradient-to-r from-cyan-500/90 to-fuchsia-500/80 transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </motion.div>

              {/* WhatWeb Highlights */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FiCpu className="text-cyan-200" />
                    <h2 className="text-xl font-semibold">
                      WhatWeb Highlights
                    </h2>
                  </div>
                  {badge("FINGERPRINT")}
                </div>

                <p className="mt-2 text-sm text-white/60">
                  Teknologi/komponen terdeteksi (ringkas).
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {(ww.techTop.length ? ww.techTop : ["(no parsed tech)"]).map(
                    (t) => (
                      <span
                        key={t}
                        className="rounded-full border border-cyan-300/15 bg-cyan-300/5 px-2.5 py-1 text-xs text-cyan-100/90"
                      >
                        {t}
                      </span>
                    ),
                  )}
                </div>

                {ww.hints.length > 0 && (
                  <div className="mt-5 rounded-2xl border border-white/10 bg-[#070a14]/55 p-4">
                    <p className="text-sm font-semibold text-white/80">
                      Security header hints
                    </p>
                    <ul className="mt-2 space-y-1 text-xs text-white/70">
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
                    className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/75 hover:bg-white/10"
                  >
                    {showRawWhatweb ? <FiChevronUp /> : <FiChevronDown />}
                    {showRawWhatweb ? "Hide raw WhatWeb" : "Show raw WhatWeb"}
                  </button>
                )}

                {showRawWhatweb && (
                  <pre className="mt-4 rounded-2xl border border-white/10 bg-[#070a14]/75 p-4 text-xs text-emerald-200/90 overflow-x-auto whitespace-pre-wrap">
                    {cleanWhatweb}
                  </pre>
                )}
              </motion.div>

              {/* Nuclei Highlights */}
              {scan.scanType === "full" && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FiLayers className="text-cyan-200" />
                      <h2 className="text-xl font-semibold">
                        Nuclei Highlights
                      </h2>
                    </div>
                    {badge("FINDINGS")}
                  </div>

                  <p className="mt-2 text-sm text-white/60">
                    Severity distribution + temuan paling penting (top).
                  </p>

                  <div className="mt-5 rounded-2xl border border-white/10 bg-[#070a14]/55 p-4">
                    <p className="text-sm font-semibold text-white/80">
                      Severity distribution
                    </p>

                    <div className="mt-3 space-y-2">
                      {sevOrder.map((sev) => {
                        const val = nuclei.counts[sev] ?? 0;
                        const w = Math.round((val / maxSev) * 100);
                        return (
                          <div key={sev} className="flex items-center gap-3">
                            <div className="w-28">{severityBadge(sev)}</div>
                            <div className="flex-1 h-3 rounded-full border border-white/10 bg-white/5 overflow-hidden">
                              <div
                                className="h-3 rounded-full bg-gradient-to-r from-cyan-500/80 to-fuchsia-500/70"
                                style={{ width: `${w}%` }}
                              />
                            </div>
                            <div className="w-10 text-right text-xs text-white/70">
                              {val}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-3 text-xs text-white/50">
                      Parsed lines:{" "}
                      <span className="text-white/70">{nuclei.totalLines}</span>
                    </div>
                  </div>

                  <div className="mt-5">
                    <p className="text-sm font-semibold text-white/80">
                      Top findings
                    </p>

                    {nuclei.topFindings.length === 0 ? (
                      <div className="mt-3 rounded-2xl border border-white/10 bg-[#070a14]/55 p-4 text-sm text-white/70">
                        (No findings parsed. Kamu bisa buka raw output untuk cek
                        detail.)
                      </div>
                    ) : (
                      <div className="mt-3 grid grid-cols-1 gap-3">
                        {nuclei.topFindings.map((f, idx) => (
                          <div
                            key={`${f.template}_${f.severity}_${idx}`}
                            className="rounded-2xl border border-white/10 bg-[#070a14]/55 p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-semibold text-white break-all">
                                  {f.template}
                                </p>
                                <p className="mt-1 text-xs text-white/55">
                                  occurrences:{" "}
                                  <span className="text-white/75">
                                    {f.count}
                                  </span>
                                </p>
                              </div>
                              {severityBadge(f.severity)}
                            </div>

                            {f.sample && (
                              <p className="mt-3 text-xs font-mono text-white/60 break-all">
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
                      className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/75 hover:bg-white/10"
                    >
                      {showRawNuclei ? <FiChevronUp /> : <FiChevronDown />}
                      {showRawNuclei ? "Hide raw Nuclei" : "Show raw Nuclei"}
                    </button>
                  )}

                  {showRawNuclei && (
                    <pre className="mt-4 rounded-2xl border border-white/10 bg-[#070a14]/75 p-4 text-xs text-yellow-200/90 overflow-x-auto whitespace-pre-wrap">
                      {cleanNuclei}
                    </pre>
                  )}

                  {!hasNuclei && (
                    <div className="mt-4 rounded-2xl border border-white/10 bg-[#070a14]/55 p-4 text-sm text-white/70">
                      Nuclei output belum tersedia.
                    </div>
                  )}
                </motion.div>
              )}

              {/* Recommendations (optional, ringkas) */}
              {Array.isArray(scan.recommendations) &&
                scan.recommendations.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-xl font-semibold">
                        Mitigation Recommendations
                      </h2>
                      {badge("CBF")}
                    </div>

                    <p className="mt-2 text-sm text-white/60">
                      Menampilkan yang paling relevan saja.
                    </p>

                    <div className="mt-4 grid grid-cols-1 gap-3">
                      {scan.recommendations
                        .slice(0, 6)
                        .map((rec: any, index: number) => (
                          <div
                            key={index}
                            className="rounded-2xl border border-white/10 bg-[#070a14]/55 p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <p className="font-semibold text-white">
                                {rec.title}
                              </p>
                              {typeof rec.score === "number" && (
                                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/60">
                                  score: {rec.score.toFixed(4)}
                                </span>
                              )}
                            </div>
                            <p className="mt-2 text-sm text-white/70">
                              {rec.description}
                            </p>
                          </div>
                        ))}
                    </div>

                    {scan.recommendations.length > 6 && (
                      <p className="mt-3 text-xs text-white/50">
                        Menampilkan 6 teratas dari {scan.recommendations.length}
                        .
                      </p>
                    )}
                  </motion.div>
                )}
            </div>

            {/* RIGHT */}
            <div className="xl:col-span-2 space-y-6">
              {/* AI Notes — 5 titled cards */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FiFileText className="text-cyan-200" />
                    <h2 className="text-xl font-semibold">AI Notes</h2>
                  </div>
                  {badge("CLEAN + PLOTTED")}
                </div>

                <p className="mt-2 text-sm text-white/60">
                  Output AI dibersihkan (tanpa preface/markdown) dan dipetakan
                  ke 5 section.
                </p>

                {!aiText ? (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-[#070a14]/55 p-4 text-sm text-white/70">
                    Belum ada AI analysis untuk scan ini.
                  </div>
                ) : (
                  <div className="mt-5 grid grid-cols-1 gap-4">
                    <AISectionCard
                      title="Ringkas hasil scanning"
                      icon={<FiShield />}
                      lines={aiSections.summary}
                      accent="cyan"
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
                      accent="fuchsia"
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
                      accent="cyan"
                    />
                  </div>
                )}
              </motion.div>

              {/* Reading guide */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
                <div className="flex items-center gap-2 text-cyan-200">
                  <FiShield />
                  <h3 className="font-semibold">How to read</h3>
                </div>
                <ul className="mt-3 space-y-2 text-sm text-white/65">
                  <li>
                    • WhatWeb: fokus ke tech stack + security header hints.
                  </li>
                  <li>
                    • Nuclei: lihat severity distribution & top templates.
                  </li>
                  <li>• AI Notes: 5 section agar rapi dan mudah dibaca.</li>
                </ul>

                <div className="mt-4 rounded-2xl border border-white/10 bg-[#070a14]/55 p-4 text-xs text-white/55">
                  Agar output makin bersih sejak awal, jalankan tool dengan:
                  <span className="text-white/75">
                    {" "}
                    whatweb --no-colour
                  </span>{" "}
                  dan
                  <span className="text-white/75"> nuclei -no-color</span>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-white/35">
            © {new Date().getFullYear()} • Detail Console
          </p>
        </div>
      </div>
    </div>
  );
}
