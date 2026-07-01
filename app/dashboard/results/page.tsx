"use client";

import { useEffect, useMemo, useState } from "react";
import { db } from "@/lib/firebase";
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  deleteDoc,
  doc,
} from "firebase/firestore";
import Sidebar from "@/components/Sidebar";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  FiShield,
  FiSearch,
  FiTrash2,
  FiExternalLink,
  FiActivity,
} from "react-icons/fi";

interface Scan {
  id: string;
  targetUrl: string;
  status: string; // e.g. queued/running/done/failed
  progress: number; // 0..100
  createdAt?: any;
}

export default function ResultsPage() {
  const [scans, setScans] = useState<Scan[]>([]);
  const [loading, setLoading] = useState(true);

  // UI controls
  const [qText, setQText] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "queued" | "running" | "done" | "failed"
  >("all");

  useEffect(() => {
    const q = query(collection(db, "scans"), orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as any),
      })) as Scan[];

      setScans(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const filtered = useMemo(() => {
    const t = qText.trim().toLowerCase();

    return scans.filter((s) => {
      const matchText = !t
        ? true
        : `${s.targetUrl ?? ""} ${s.status ?? ""}`.toLowerCase().includes(t);

      const matchStatus =
        statusFilter === "all"
          ? true
          : (s.status ?? "").toLowerCase() === statusFilter;

      return matchText && matchStatus;
    });
  }, [scans, qText, statusFilter]);

  const handleDelete = async (id: string) => {
    const ok = confirm("Yakin mau hapus scan ini?");
    if (!ok) return;

    try {
      await deleteDoc(doc(db, "scans", id));
      // realtime snapshot bakal update sendiri
    } catch (err) {
      console.error(err);
      alert("Gagal menghapus scan");
    }
  };

  const statusBadge = (statusRaw: string) => {
    const s = (statusRaw ?? "").toLowerCase();

    if (s === "running") {
      return (
        <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-xs text-cyan-200">
          RUNNING
        </span>
      );
    }
    if (s === "done" || s === "completed" || s === "success") {
      return (
        <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2.5 py-1 text-xs text-emerald-200">
          DONE
        </span>
      );
    }
    if (s === "failed" || s === "error") {
      return (
        <span className="rounded-full border border-red-300/20 bg-red-500/10 px-2.5 py-1 text-xs text-red-200">
          FAILED
        </span>
      );
    }
    if (s === "queued" || s === "pending") {
      return (
        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/60">
          QUEUED
        </span>
      );
    }
    return (
      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/60">
        {statusRaw?.toUpperCase?.() ?? "UNKNOWN"}
      </span>
    );
  };

  const progressText = (p: number) => {
    const n = Number.isFinite(p) ? Math.max(0, Math.min(100, p)) : 0;
    return `${n}%`;
  };

  return (
    <div className="flex min-h-screen bg-[#05070f] text-white">
      <Sidebar />

      <div className="relative flex-1 overflow-hidden">
        {/* glow */}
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
                <span className="text-sm">Scan Results</span>
              </div>

              <h1 className="mt-3 text-3xl md:text-4xl font-bold tracking-tight">
                Results <span className="text-cyan-300">Console</span>
              </h1>
              <p className="mt-2 text-sm md:text-base text-white/60">
                Pantau progres scan secara realtime dan buka detail hasilnya.
              </p>
            </div>

            <div className="flex gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs text-white/60">Total Scans</p>
                <p className="mt-1 text-xl font-semibold">{scans.length}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs text-white/60">Filtered</p>
                <p className="mt-1 text-xl font-semibold">{filtered.length}</p>
              </div>
            </div>
          </div>

          {/* Toolbar */}
          <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-md">
              <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                placeholder="Cari targetUrl atau status..."
                className="w-full rounded-2xl border border-white/10 bg-white/5 py-3 pl-11 pr-4 text-white placeholder:text-white/30 outline-none focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-white/70">
                <FiActivity />
                <span className="text-sm">
                  {loading ? "Loading..." : "Live"}
                </span>
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/80 outline-none hover:bg-white/10"
              >
                <option value="all">all</option>
                <option value="queued">queued</option>
                <option value="running">running</option>
                <option value="done">done</option>
                <option value="failed">failed</option>
              </select>
            </div>
          </div>

          {/* List */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Latest Scans</h2>
              <div className="text-xs text-white/50">Realtime Firestore</div>
            </div>

            <div className="mt-5">
              {loading && (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/5"
                    />
                  ))}
                </div>
              )}

              {!loading && filtered.length === 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#070a14]/50 p-6 text-center">
                  <p className="text-white/70">Tidak ada scan.</p>
                  <p className="mt-1 text-sm text-white/50">
                    Jalankan scan terlebih dahulu atau ubah filter pencarian.
                  </p>
                </div>
              )}

              {!loading && filtered.length > 0 && (
                <div className="grid grid-cols-1 gap-4">
                  {filtered.map((scan) => {
                    const prog = Number.isFinite(scan.progress)
                      ? Math.max(0, Math.min(100, scan.progress))
                      : 0;

                    return (
                      <motion.div
                        key={scan.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileHover={{ scale: 1.01 }}
                        className="rounded-2xl border border-white/10 bg-[#070a14]/60 p-5 shadow-[0_0_0_1px_rgba(255,255,255,0.03)] transition hover:border-cyan-300/20 hover:bg-[#080c18]/70"
                      >
                        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold tracking-tight text-white break-all">
                                {scan.targetUrl}
                              </p>
                              {statusBadge(scan.status)}
                              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/60">
                                {progressText(prog)}
                              </span>
                            </div>

                            <p className="mt-2 text-sm text-white/60">
                              Scan ID:{" "}
                              <span className="text-white/80">{scan.id}</span>
                            </p>

                            {/* Progress bar */}
                            <div className="mt-4 w-full rounded-full border border-white/10 bg-white/5 h-3 overflow-hidden">
                              <div
                                className="h-3 rounded-full bg-gradient-to-r from-cyan-500/90 to-fuchsia-500/80 transition-all"
                                style={{ width: `${prog}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-wrap gap-2 md:flex-col md:items-stretch">
                            <Link
                              href={`/dashboard/results/${scan.id}`}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-sm text-cyan-200 hover:bg-cyan-300/15"
                            >
                              <FiExternalLink />
                              View Details
                            </Link>

                            <button
                              type="button"
                              onClick={() => handleDelete(scan.id)}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-300/20 bg-red-500/10 px-4 py-2 text-sm text-red-200 hover:bg-red-500/15"
                            >
                              <FiTrash2 />
                              Hapus
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-white/35">
            © {new Date().getFullYear()} • Results Console
          </p>
        </div>
      </div>
    </div>
  );
}
