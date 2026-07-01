"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  onSnapshot,
  serverTimestamp,
  doc,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";
import Sidebar from "@/components/Sidebar";
import {
  FiShield,
  FiTarget,
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiSave,
  FiX,
  FiSearch,
  FiPlay,
  FiLoader,
  FiZap,
  FiActivity,
} from "react-icons/fi";
import { useAuth } from "@/context/AuthContext";

type TargetStatus = "active" | "inactive";

interface Target {
  id: string;
  url: string;
  description?: string;
  status: TargetStatus;
  createdAt?: any;
  createdBy?: string | null;
  updatedAt?: any;
}

export default function TargetsAndScanPage() {
  const { user } = useAuth();

  // --- Targets data (realtime)
  const [targets, setTargets] = useState<Target[]>([]);
  const [loadingTargets, setLoadingTargets] = useState(true);

  // --- Target form (create/edit)
  const [editingId, setEditingId] = useState<string | null>(null);
  const isEditing = useMemo(() => editingId !== null, [editingId]);

  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TargetStatus>("active");
  const [submittingTarget, setSubmittingTarget] = useState(false);

  // --- Targets UI
  const [query, setQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | TargetStatus>("all");
  const [sortMode, setSortMode] = useState<"newest" | "az">("newest");

  // --- Scan state
  const [selectedTargetId, setSelectedTargetId] = useState("");
  const [scanType, setScanType] = useState<"fingerprint" | "full">(
    "fingerprint",
  );
  const [scanLoading, setScanLoading] = useState(false);
  const [scanMessage, setScanMessage] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "targets"), (snapshot) => {
      const data: Target[] = [];
      snapshot.forEach((d) => data.push({ id: d.id, ...(d.data() as any) }));
      setTargets(data);
      setLoadingTargets(false);
    });

    return () => unsub();
  }, []);

  const resetTargetForm = () => {
    setEditingId(null);
    setUrl("");
    setDescription("");
    setStatus("active");
  };

  const handleSubmitTarget = async (e: FormEvent) => {
    e.preventDefault();

    if (!url.trim()) {
      alert("URL wajib diisi");
      return;
    }

    try {
      setSubmittingTarget(true);

      if (editingId) {
        await updateDoc(doc(db, "targets", editingId), {
          url: url.trim(),
          description: description.trim(),
          status,
          updatedAt: serverTimestamp(),
        });
        alert("Target berhasil diperbarui!");
      } else {
        await addDoc(collection(db, "targets"), {
          url: url.trim(),
          description: description.trim(),
          status,
          createdAt: serverTimestamp(),
          createdBy: user?.uid ?? null,
        });
        alert("Target berhasil ditambahkan!");
      }

      resetTargetForm();
    } catch (err) {
      console.error(err);
      alert(editingId ? "Gagal mengupdate target" : "Gagal menambahkan target");
    } finally {
      setSubmittingTarget(false);
    }
  };

  const handleEditTarget = (t: Target) => {
    setEditingId(t.id);
    setUrl(t.url ?? "");
    setDescription(t.description ?? "");
    setStatus((t.status as TargetStatus) ?? "active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteTarget = async (id: string) => {
    const ok = confirm("Yakin mau hapus target ini?");
    if (!ok) return;

    try {
      await deleteDoc(doc(db, "targets", id));

      if (editingId === id) resetTargetForm();
      if (selectedTargetId === id) setSelectedTargetId("");

      alert("Target berhasil dihapus!");
    } catch (err) {
      console.error(err);
      alert("Gagal menghapus target");
    }
  };

  const filteredTargets = useMemo(() => {
    const q = query.trim().toLowerCase();

    let list = targets.filter((t) => {
      const matchQuery = !q
        ? true
        : `${t.url ?? ""} ${t.description ?? ""} ${t.status ?? ""}`
            .toLowerCase()
            .includes(q);

      const matchStatus =
        filterStatus === "all" ? true : (t.status ?? "active") === filterStatus;

      return matchQuery && matchStatus;
    });

    if (sortMode === "az") {
      list = [...list].sort((a, b) =>
        (a.url ?? "").localeCompare(b.url ?? "", "id", { sensitivity: "base" }),
      );
    } else {
      list = [...list].sort((a, b) => {
        const ta = a.createdAt?.seconds ?? 0;
        const tb = b.createdAt?.seconds ?? 0;
        return tb - ta;
      });
    }

    return list;
  }, [targets, query, filterStatus, sortMode]);

  const activeCount = useMemo(
    () => targets.filter((t) => (t.status ?? "active") === "active").length,
    [targets],
  );

  const selectedTarget = useMemo(
    () => targets.find((t) => t.id === selectedTargetId) ?? null,
    [targets, selectedTargetId],
  );

  const handleScan = async () => {
    if (!selectedTarget) {
      setScanMessage("⚠️ Please select a target first.");
      return;
    }

    setScanLoading(true);
    setScanMessage("⏳ Initializing scan...");

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetId: selectedTarget.id,
          targetUrl: selectedTarget.url,
          scanType,
        }),
      });

      if (!res.ok) throw new Error("Scan failed");

      setScanMessage("✅ Scan started. Open Results page to monitor progress.");
    } catch (err) {
      console.error(err);
      setScanMessage("❌ Error starting scan. Please try again.");
    } finally {
      setScanLoading(false);
    }
  };

  const badge = (text: string) => (
    <span className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
      {text}
    </span>
  );

  const statusBadge = (s: TargetStatus) =>
    s === "active" ? (
      <span className="rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
        ACTIVE
      </span>
    ) : (
      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-500">
        INACTIVE
      </span>
    );

  return (
    <div className="flex min-h-screen bg-[#f6f8fb] text-slate-900">
      <Sidebar />

      <main className="flex-1 p-6 md:p-10">
        {/* HEADER */}
        <section className="mb-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700">
                <FiShield />
                <span>Recon & Scan Console</span>
              </div>

              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
                Targets + Scanner
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500 md:text-base">
                Kelola target dan jalankan vulnerability scan dalam satu halaman
                yang lebih sederhana dan mudah digunakan.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 xl:min-w-[420px]">
              <StatCard label="Total Targets" value={targets.length} />
              <StatCard label="Active" value={activeCount} tone="blue" />
              <StatCard label="Filtered" value={filteredTargets.length} />
            </div>
          </div>
        </section>

        {/* GRID: left Targets, right Scan */}
        <section className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          {/* LEFT: Targets */}
          <div className="space-y-6 xl:col-span-3">
            {/* TARGET FORM */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-slate-950">
                    {isEditing ? "Edit Target" : "Add Target"}
                  </h2>

                  <p className="mt-1 text-sm leading-relaxed text-slate-500">
                    {isEditing
                      ? "Perbarui target lalu simpan perubahan."
                      : "Tambahkan target baru untuk dipindai."}
                  </p>
                </div>

                <div className="flex gap-2">
                  {isEditing && (
                    <button
                      type="button"
                      onClick={resetTargetForm}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
                    >
                      <FiX />
                      Batal
                    </button>
                  )}

                  <div className="hidden items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 md:flex">
                    <FiTarget />
                    <span>Targets</span>
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleSubmitTarget}
                className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2"
              >
                <div className="md:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Target URL
                  </label>
                  <input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Description
                  </label>
                  <input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Contoh: Checkout page / API gateway / Admin panel"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TargetStatus)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
                  >
                    <option value="active">active</option>
                    <option value="inactive">inactive</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={submittingTarget}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isEditing ? <FiSave /> : <FiPlus />}
                    {submittingTarget
                      ? "Menyimpan..."
                      : isEditing
                        ? "Simpan Perubahan"
                        : "Add Target"}
                  </button>
                </div>
              </form>
            </div>

            {/* TARGET TOOLBAR */}
            <div className="flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
              <div className="relative w-full md:max-w-md">
                <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari URL / deskripsi / status..."
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as any)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 outline-none transition hover:bg-slate-50 focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
                >
                  <option value="all">all</option>
                  <option value="active">active</option>
                  <option value="inactive">inactive</option>
                </select>

                <button
                  type="button"
                  onClick={() => setSortMode("newest")}
                  className={[
                    "rounded-xl border px-4 py-2 text-sm font-medium transition",
                    sortMode === "newest"
                      ? "border-blue-100 bg-blue-50 text-blue-700"
                      : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50",
                  ].join(" ")}
                >
                  Terbaru
                </button>

                <button
                  type="button"
                  onClick={() => setSortMode("az")}
                  className={[
                    "rounded-xl border px-4 py-2 text-sm font-medium transition",
                    sortMode === "az"
                      ? "border-blue-100 bg-blue-50 text-blue-700"
                      : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50",
                  ].join(" ")}
                >
                  A–Z
                </button>
              </div>
            </div>

            {/* TARGET LIST */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-950">
                    Target List
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Daftar target yang tersimpan di Firestore.
                  </p>
                </div>

                <div className="text-xs font-medium text-slate-400">
                  {loadingTargets ? "Memuat..." : "Realtime"}
                </div>
              </div>

              <div className="mt-5">
                {loadingTargets && (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-24 rounded-2xl border border-slate-200 bg-slate-50"
                      />
                    ))}
                  </div>
                )}

                {!loadingTargets && filteredTargets.length === 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
                    <p className="font-medium text-slate-700">
                      No targets found.
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Coba ubah filter atau tambah target baru.
                    </p>
                  </div>
                )}

                {!loadingTargets && filteredTargets.length > 0 && (
                  <div className="grid grid-cols-1 gap-4">
                    {filteredTargets.map((t) => (
                      <div
                        key={t.id}
                        className={[
                          "rounded-2xl border p-5 shadow-sm transition",
                          selectedTargetId === t.id
                            ? "border-blue-200 bg-blue-50/60"
                            : "border-slate-200 bg-white hover:border-blue-200 hover:bg-blue-50/30",
                        ].join(" ")}
                      >
                        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="break-all font-semibold tracking-tight text-slate-950">
                                {t.url}
                              </p>

                              {statusBadge(
                                (t.status as TargetStatus) ?? "active",
                              )}

                              {selectedTargetId === t.id && (
                                <span className="rounded-full border border-blue-100 bg-white px-2.5 py-1 text-xs font-medium text-blue-700">
                                  SELECTED
                                </span>
                              )}
                            </div>

                            {t.description && (
                              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                                {t.description}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 flex-wrap gap-2 md:flex-col md:items-stretch">
                            <button
                              type="button"
                              onClick={() => setSelectedTargetId(t.id)}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 transition hover:bg-blue-100"
                            >
                              <FiTarget />
                              Select
                            </button>

                            <button
                              type="button"
                              onClick={() => handleEditTarget(t)}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                            >
                              <FiEdit2 />
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteTarget(t.id)}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-100"
                            >
                              <FiTrash2 />
                              Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: Scan */}
          <div className="space-y-6 xl:col-span-2">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold text-slate-950">
                    Scan Console
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-500">
                    Jalankan scan untuk target terpilih.
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700">
                  <FiActivity />
                  <span>API Live</span>
                </div>
              </div>

              {/* Selected target */}
              <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  {badge("TARGET")}
                  <span className="text-sm text-slate-500">
                    {selectedTarget ? "Selected" : "None"}
                  </span>
                </div>

                <p className="mt-2 break-words font-semibold text-slate-950">
                  {selectedTarget?.url ?? "— pilih target dari list —"}
                </p>

                {selectedTarget?.description && (
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    {selectedTarget.description}
                  </p>
                )}
              </div>

              {/* Scan Type */}
              <div className="mt-5">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Scan Type
                </label>

                <select
                  value={scanType}
                  onChange={(e) => setScanType(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
                >
                  <option value="fingerprint">
                    Fingerprint Scan (WhatWeb)
                  </option>
                  <option value="full">Full Scan (WhatWeb + Nuclei)</option>
                </select>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {badge(
                    scanType === "fingerprint" ? "WHATWEB" : "WHATWEB + NUCLEI",
                  )}

                  <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-400">
                    <FiZap />
                    Mode: {scanType === "fingerprint" ? "FAST" : "DEEP"}
                  </span>
                </div>
              </div>

              {/* Run */}
              <div className="mt-6">
                <button
                  onClick={handleScan}
                  disabled={scanLoading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {scanLoading ? (
                    <>
                      <FiLoader className="animate-spin" />
                      Scanning...
                    </>
                  ) : (
                    <>
                      <FiPlay />
                      Start Scan
                    </>
                  )}
                </button>

                <p className="mt-3 text-xs leading-relaxed text-slate-400">
                  Tip: Gunakan Fingerprint untuk cek cepat, Full untuk deteksi
                  lebih luas.
                </p>
              </div>

              {/* Message console */}
              {scanMessage && (
                <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="font-mono text-sm text-slate-700">
                    {scanMessage}
                  </p>
                </div>
              )}
            </div>

            {/* Helper panel */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
              <div className="flex items-center gap-2 text-blue-700">
                <FiShield />
                <h3 className="font-semibold">Operational Notes</h3>
              </div>

              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-500">
                <li>
                  • Pastikan target berstatus{" "}
                  <span className="font-medium text-slate-700">active</span>{" "}
                  untuk diprioritaskan.
                </li>
                <li>
                  • Hasil scan dapat kamu lihat di halaman Results sesuai
                  implementasi kamu.
                </li>
                <li>
                  • Jika API menolak, cek logs atau rule auth di endpoint{" "}
                  <span className="font-medium text-slate-700">/api/scan</span>.
                </li>
              </ul>
            </div>
          </div>
        </section>

        <p className="mt-8 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} • Recon & Scan Console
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
