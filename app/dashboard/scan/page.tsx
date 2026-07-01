"use client";

import { useEffect, useMemo, useState } from "react";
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
import { motion } from "framer-motion";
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

  const handleSubmitTarget = async (e: React.FormEvent) => {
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
    // biar UX enak
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteTarget = async (id: string) => {
    const ok = confirm("Yakin mau hapus target ini?");
    if (!ok) return;

    try {
      await deleteDoc(doc(db, "targets", id));

      // kalau target yang sedang dipilih / diedit dihapus, reset state terkait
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
    <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-xs text-cyan-200">
      {text}
    </span>
  );

  const statusBadge = (s: TargetStatus) =>
    s === "active" ? (
      <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-xs text-cyan-200">
        ACTIVE
      </span>
    ) : (
      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/60">
        INACTIVE
      </span>
    );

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
          {/* HEADER */}
          <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-white/5 px-3 py-1 text-cyan-200">
                <FiShield />
                <span className="text-sm">Recon & Scan Console</span>
              </div>

              <h1 className="mt-3 text-3xl md:text-4xl font-bold tracking-tight">
                Targets <span className="text-cyan-300">+</span> Scanner
              </h1>
              <p className="mt-2 text-sm md:text-base text-white/60">
                Kelola target dan jalankan vulnerability scan dalam satu
                halaman.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs text-white/60">Total Targets</p>
                <p className="mt-1 text-xl font-semibold">{targets.length}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs text-white/60">Active</p>
                <p className="mt-1 text-xl font-semibold">{activeCount}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs text-white/60">Filtered</p>
                <p className="mt-1 text-xl font-semibold">
                  {filteredTargets.length}
                </p>
              </div>
            </div>
          </div>

          {/* GRID: left Targets, right Scan */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
            {/* LEFT: Targets (xl: 3/5) */}
            <div className="xl:col-span-3 space-y-6">
              {/* TARGET FORM */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-white/10 bg-white/5 p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] backdrop-blur"
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">
                      {isEditing ? "Edit Target" : "Add Target"}
                    </h2>
                    <p className="mt-1 text-sm text-white/60">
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
                        className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-white/80 hover:bg-white/10"
                      >
                        <FiX />
                        Batal
                      </button>
                    )}
                    <div className="hidden md:flex items-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-cyan-200">
                      <FiTarget />
                      <span className="text-sm">Targets</span>
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={handleSubmitTarget}
                  className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2"
                >
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-sm font-medium text-white/80">
                      Target URL
                    </label>
                    <input
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://example.com"
                      className="w-full rounded-xl border border-white/10 bg-[#070a14]/70 px-4 py-3 text-white placeholder:text-white/30 outline-none focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="mb-1 block text-sm font-medium text-white/80">
                      Description
                    </label>
                    <input
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Contoh: Checkout page / API gateway / Admin panel"
                      className="w-full rounded-xl border border-white/10 bg-[#070a14]/70 px-4 py-3 text-white placeholder:text-white/30 outline-none focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-white/80">
                      Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) =>
                        setStatus(e.target.value as TargetStatus)
                      }
                      className="w-full rounded-xl border border-white/10 bg-[#070a14]/70 px-4 py-3 text-white outline-none focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
                    >
                      <option value="active">active</option>
                      <option value="inactive">inactive</option>
                    </select>
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={submittingTarget}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500/90 to-fuchsia-500/80 px-5 py-3 font-semibold text-white shadow-lg shadow-cyan-500/10 hover:opacity-95 disabled:opacity-60"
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
              </motion.div>

              {/* TARGET TOOLBAR */}
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="relative w-full md:max-w-md">
                  <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari URL / deskripsi / status..."
                    className="w-full rounded-2xl border border-white/10 bg-white/5 py-3 pl-11 pr-4 text-white placeholder:text-white/30 outline-none focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value as any)}
                    className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/80 outline-none hover:bg-white/10"
                  >
                    <option value="all">all</option>
                    <option value="active">active</option>
                    <option value="inactive">inactive</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setSortMode("newest")}
                    className={`rounded-xl border px-4 py-2 text-sm ${
                      sortMode === "newest"
                        ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-200"
                        : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                    }`}
                  >
                    Terbaru
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortMode("az")}
                    className={`rounded-xl border px-4 py-2 text-sm ${
                      sortMode === "az"
                        ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-200"
                        : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                    }`}
                  >
                    A–Z
                  </button>
                </div>
              </div>

              {/* TARGET LIST */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-semibold">Target List</h2>
                  <div className="text-xs text-white/50">
                    {loadingTargets ? "Memuat..." : "Realtime Firestore"}
                  </div>
                </div>

                <div className="mt-5">
                  {loadingTargets && (
                    <div className="space-y-3">
                      {[1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/5"
                        />
                      ))}
                    </div>
                  )}

                  {!loadingTargets && filteredTargets.length === 0 && (
                    <div className="rounded-2xl border border-white/10 bg-[#070a14]/50 p-6 text-center">
                      <p className="text-white/70">No targets found.</p>
                      <p className="mt-1 text-sm text-white/50">
                        Coba ubah filter atau tambah target baru.
                      </p>
                    </div>
                  )}

                  {!loadingTargets && filteredTargets.length > 0 && (
                    <div className="grid grid-cols-1 gap-4">
                      {filteredTargets.map((t) => (
                        <motion.div
                          key={t.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`group rounded-2xl border p-5 shadow-[0_0_0_1px_rgba(255,255,255,0.03)] transition ${
                            selectedTargetId === t.id
                              ? "border-cyan-300/25 bg-[#080c18]/75"
                              : "border-white/10 bg-[#070a14]/60 hover:border-cyan-300/20 hover:bg-[#080c18]/70"
                          }`}
                        >
                          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-semibold tracking-tight text-white">
                                  {t.url}
                                </p>
                                {statusBadge(
                                  (t.status as TargetStatus) ?? "active",
                                )}
                                {selectedTargetId === t.id && (
                                  <span className="rounded-full border border-fuchsia-400/30 bg-fuchsia-400/10 px-2.5 py-1 text-xs text-fuchsia-200">
                                    selected
                                  </span>
                                )}
                              </div>

                              {t.description && (
                                <p className="mt-2 text-sm text-white/70">
                                  {t.description}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 flex-wrap gap-2 md:flex-col md:items-stretch">
                              <button
                                type="button"
                                onClick={() => setSelectedTargetId(t.id)}
                                className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-sm text-cyan-200 hover:bg-cyan-300/15"
                              >
                                <FiTarget />
                                Select
                              </button>

                              <button
                                type="button"
                                onClick={() => handleEditTarget(t)}
                                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/80 hover:bg-white/10"
                              >
                                <FiEdit2 />
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteTarget(t.id)}
                                className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-300/20 bg-red-500/10 px-4 py-2 text-sm text-red-200 hover:bg-red-500/15"
                              >
                                <FiTrash2 />
                                Hapus
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT: Scan (xl: 2/5) */}
            <div className="xl:col-span-2 space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-white/10 bg-white/5 p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] backdrop-blur"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-semibold">Scan Console</h2>
                    <p className="mt-1 text-sm text-white/60">
                      Jalankan scan untuk target terpilih.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-cyan-200">
                    <FiActivity />
                    <span className="text-sm">API Live</span>
                  </div>
                </div>

                {/* Selected target */}
                <div className="mt-5 rounded-2xl border border-white/10 bg-[#070a14]/50 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {badge("TARGET")}
                    <span className="text-sm text-white/70">
                      {selectedTarget ? "Selected" : "None"}
                    </span>
                  </div>

                  <p className="mt-2 break-words font-semibold text-white">
                    {selectedTarget?.url ?? "— pilih target dari list —"}
                  </p>

                  {selectedTarget?.description && (
                    <p className="mt-2 text-sm text-white/70">
                      {selectedTarget.description}
                    </p>
                  )}
                </div>

                {/* Scan Type */}
                <div className="mt-5">
                  <label className="mb-2 block text-sm font-medium text-white/80">
                    Scan Type
                  </label>

                  <select
                    value={scanType}
                    onChange={(e) => setScanType(e.target.value as any)}
                    className="w-full rounded-xl border border-white/10 bg-[#070a14]/70 px-4 py-3 text-white outline-none focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
                  >
                    <option value="fingerprint">
                      Fingerprint Scan (WhatWeb)
                    </option>
                    <option value="full">Full Scan (WhatWeb + Nuclei)</option>
                  </select>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {badge(
                      scanType === "fingerprint"
                        ? "WHATWEB"
                        : "WHATWEB + NUCLEI",
                    )}
                    <span className="inline-flex items-center gap-2 text-xs text-white/55">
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
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500/90 to-fuchsia-500/80 px-6 py-3 font-semibold text-white shadow-lg shadow-cyan-500/10 hover:opacity-95 disabled:opacity-60"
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

                  <p className="mt-3 text-xs text-white/50">
                    Tip: Gunakan Fingerprint untuk cek cepat, Full untuk deteksi
                    lebih luas.
                  </p>
                </div>

                {/* Message console */}
                {scanMessage && (
                  <div className="mt-5 rounded-2xl border border-white/10 bg-[#070a14]/70 p-4">
                    <p className="font-mono text-sm text-white/80">
                      {scanMessage}
                    </p>
                  </div>
                )}
              </motion.div>

              {/* Optional helper panel */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
                <div className="flex items-center gap-2 text-cyan-200">
                  <FiShield />
                  <h3 className="font-semibold">Operational Notes</h3>
                </div>
                <ul className="mt-3 space-y-2 text-sm text-white/65">
                  <li>
                    • Pastikan target berstatus{" "}
                    <span className="text-white/80">active</span> untuk
                    diprioritaskan.
                  </li>
                  <li>
                    • Hasil scan dapat kamu lihat di halaman Results (sesuai
                    implementasi kamu).
                  </li>
                  <li>
                    • Jika API menolak, cek logs / rule auth di endpoint{" "}
                    <span className="text-white/80">/api/scan</span>.
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-white/35">
            © {new Date().getFullYear()} • Recon & Scan Console
          </p>
        </div>
      </div>
    </div>
  );
}
