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
    } catch (err) {
      console.error(err);
      alert("Gagal menghapus scan");
    }
  };

  const statusBadge = (statusRaw: string) => {
    const s = (statusRaw ?? "").toLowerCase();

    if (s === "running") {
      return (
        <span className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
          RUNNING
        </span>
      );
    }

    if (s === "done" || s === "completed" || s === "success") {
      return (
        <span className="rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
          DONE
        </span>
      );
    }

    if (s === "failed" || s === "error") {
      return (
        <span className="rounded-full border border-red-100 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600">
          FAILED
        </span>
      );
    }

    if (s === "queued" || s === "pending") {
      return (
        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-500">
          QUEUED
        </span>
      );
    }

    return (
      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-500">
        {statusRaw?.toUpperCase?.() ?? "UNKNOWN"}
      </span>
    );
  };

  const progressText = (p: number) => {
    const n = Number.isFinite(p) ? Math.max(0, Math.min(100, p)) : 0;
    return `${n}%`;
  };

  return (
    <div className="flex min-h-screen bg-[#f6f8fb] text-slate-900">
      <Sidebar />

      <main className="flex-1 p-6 md:p-10">
        {/* Header */}
        <section className="mb-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700">
                <FiShield />
                <span>Scan Results</span>
              </div>

              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
                Results Console
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500 md:text-base">
                Pantau progres scan secara realtime dan buka detail hasilnya
                dengan tampilan yang lebih sederhana.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:min-w-[280px]">
              <StatCard label="Total Scans" value={scans.length} />
              <StatCard label="Filtered" value={filtered.length} tone="blue" />
            </div>
          </div>
        </section>

        {/* Toolbar */}
        <section className="mb-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-md">
              <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />

              <input
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                placeholder="Cari targetUrl atau status..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700">
                <FiActivity />
                <span>{loading ? "Loading..." : "Live"}</span>
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 outline-none transition hover:bg-slate-50 focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
              >
                <option value="all">all</option>
                <option value="queued">queued</option>
                <option value="running">running</option>
                <option value="done">done</option>
                <option value="failed">failed</option>
              </select>
            </div>
          </div>
        </section>

        {/* List */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-950">
                Latest Scans
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Daftar hasil scan terbaru dari Firestore.
              </p>
            </div>

            <div className="text-xs font-medium text-slate-400">
              Realtime Firestore
            </div>
          </div>

          <div className="mt-5">
            {loading && (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-24 rounded-2xl border border-slate-200 bg-slate-50"
                  />
                ))}
              </div>
            )}

            {!loading && filtered.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
                <p className="font-medium text-slate-700">Tidak ada scan.</p>
                <p className="mt-1 text-sm text-slate-500">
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
                    <div
                      key={scan.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:bg-blue-50/30"
                    >
                      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="break-all font-semibold tracking-tight text-slate-950">
                              {scan.targetUrl}
                            </p>

                            {statusBadge(scan.status)}

                            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-500">
                              {progressText(prog)}
                            </span>
                          </div>

                          <p className="mt-2 text-sm text-slate-500">
                            Scan ID:{" "}
                            <span className="font-medium text-slate-700">
                              {scan.id}
                            </span>
                          </p>

                          {/* Progress bar */}
                          <div className="mt-4 h-3 w-full overflow-hidden rounded-full border border-slate-200 bg-slate-100">
                            <div
                              className={[
                                "h-full rounded-full transition-all",
                                prog >= 100
                                  ? "bg-emerald-500"
                                  : scan.status?.toLowerCase() === "failed"
                                    ? "bg-red-500"
                                    : "bg-blue-600",
                              ].join(" ")}
                              style={{ width: `${prog}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap gap-2 md:flex-col md:items-stretch">
                          <Link
                            href={`/dashboard/results/${scan.id}`}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 transition hover:bg-blue-100"
                          >
                            <FiExternalLink />
                            View Details
                          </Link>

                          <button
                            type="button"
                            onClick={() => handleDelete(scan.id)}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-100"
                          >
                            <FiTrash2 />
                            Hapus
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <p className="mt-8 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} • Results Console
        </p>
      </main>
    </div>
  );
}

function StatCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  tone?: "default" | "blue";
}) {
  return (
    <div
      className={[
        "rounded-2xl border px-4 py-3",
        tone === "blue"
          ? "border-blue-100 bg-blue-50"
          : "border-slate-200 bg-slate-50",
      ].join(" ")}
    >
      <p
        className={[
          "text-xs font-medium uppercase tracking-wide",
          tone === "blue" ? "text-blue-400" : "text-slate-400",
        ].join(" ")}
      >
        {label}
      </p>

      <p
        className={[
          "mt-1 text-xl font-semibold",
          tone === "blue" ? "text-blue-700" : "text-slate-950",
        ].join(" ")}
      >
        {value}
      </p>
    </div>
  );
}
