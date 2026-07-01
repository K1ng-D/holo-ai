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
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiX,
  FiSave,
  FiSearch,
  FiShield,
  FiZap,
} from "react-icons/fi";
import { motion } from "framer-motion";

type Mitigation = {
  id: string;
  title?: string;
  description?: string;
  keywords?: string; // dipisah spasi
  createdAt?: any;
  updatedAt?: any;
};

function splitKeywords(raw?: string) {
  if (!raw) return [];
  return raw
    .split(/\s+/)
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 20);
}

export default function RekomendasiPage() {
  const [mitigations, setMitigations] = useState<Mitigation[]>([]);
  const [loading, setLoading] = useState(true);

  // form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [keywords, setKeywords] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // edit state
  const [editingId, setEditingId] = useState<string | null>(null);

  // UI state
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<"newest" | "az">("newest");

  const isEditing = useMemo(() => editingId !== null, [editingId]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "mitigations"), (snapshot) => {
      const data: Mitigation[] = [];
      snapshot.forEach((d) => data.push({ id: d.id, ...(d.data() as any) }));
      setMitigations(data);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setKeywords("");
    setEditingId(null);
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();

    if (!title || !description || !keywords) {
      alert("Semua field wajib diisi");
      return;
    }

    try {
      setSubmitting(true);

      if (editingId) {
        await updateDoc(doc(db, "mitigations", editingId), {
          title,
          description,
          keywords,
          updatedAt: serverTimestamp(),
        });
        alert("Mitigasi berhasil diperbarui!");
      } else {
        await addDoc(collection(db, "mitigations"), {
          title,
          description,
          keywords,
          createdAt: serverTimestamp(),
        });
        alert("Mitigasi berhasil ditambahkan!");
      }

      resetForm();
    } catch (err) {
      console.error(err);
      alert(
        editingId ? "Gagal memperbarui mitigasi" : "Gagal menambahkan mitigasi",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (item: Mitigation) => {
    setEditingId(item.id);
    setTitle(item.title ?? "");
    setDescription(item.description ?? "");
    setKeywords(item.keywords ?? "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: string) => {
    const ok = confirm("Yakin mau hapus mitigasi ini?");
    if (!ok) return;

    try {
      await deleteDoc(doc(db, "mitigations", id));
      if (editingId === id) resetForm();
      alert("Mitigasi berhasil dihapus!");
    } catch (err) {
      console.error(err);
      alert("Gagal menghapus mitigasi");
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    let list = mitigations.filter((m) => {
      if (!q) return true;
      const hay =
        `${m.title ?? ""} ${m.description ?? ""} ${m.keywords ?? ""}`.toLowerCase();
      return hay.includes(q);
    });

    if (sortMode === "az") {
      list = [...list].sort((a, b) =>
        (a.title ?? "").localeCompare(b.title ?? "", "id", {
          sensitivity: "base",
        }),
      );
    } else {
      // fallback newest: jika tidak ada createdAt, tetap stabil
      list = [...list].sort((a, b) => {
        const ta = a.createdAt?.seconds ?? 0;
        const tb = b.createdAt?.seconds ?? 0;
        return tb - ta;
      });
    }

    return list;
  }, [mitigations, query, sortMode]);

  return (
    <div className="flex min-h-screen bg-[#05070f] text-white">
      <Sidebar />

      {/* BACKDROP */}
      <div className="relative flex-1 overflow-hidden">
        {/* glow blobs */}
        <div className="pointer-events-none absolute -top-40 -left-40 h-[420px] w-[420px] rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -right-40 h-[520px] w-[520px] rounded-full bg-fuchsia-500/20 blur-3xl" />

        {/* grid pattern */}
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
                <FiShield className="opacity-90" />
                <span className="text-sm">Cyber Mitigation Knowledge Base</span>
              </div>

              <h1 className="mt-3 text-3xl md:text-4xl font-bold tracking-tight">
                Database Rekomendasi{" "}
                <span className="text-cyan-300">(Mitigasi)</span>
              </h1>
              <p className="mt-2 text-sm md:text-base text-white/60">
                Kelola mitigasi keamanan aplikasi: tambah, edit, hapus, dan cari
                cepat.
              </p>
            </div>

            {/* Quick stats */}
            <div className="flex gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs text-white/60">Total Mitigasi</p>
                <p className="mt-1 text-xl font-semibold">
                  {mitigations.length}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs text-white/60">Hasil Filter</p>
                <p className="mt-1 text-xl font-semibold">{filtered.length}</p>
              </div>
            </div>
          </div>

          {/* FORM CARD */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 rounded-2xl border border-white/10 bg-white/5 p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] backdrop-blur"
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-xl font-semibold">
                  {isEditing ? "Edit Mitigasi" : "Tambah Mitigasi Baru"}
                </h2>
                <p className="mt-1 text-sm text-white/60">
                  {isEditing
                    ? "Perbarui informasi mitigasi lalu simpan perubahan."
                    : "Simpan mitigasi baru ke Firestore."}
                </p>
              </div>

              <div className="flex gap-2">
                {isEditing && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-white/80 hover:bg-white/10"
                  >
                    <FiX />
                    Batal
                  </button>
                )}

                <div className="hidden md:flex items-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-cyan-200">
                  <FiZap />
                  <span className="text-sm">Secure Ops</span>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2"
            >
              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-white/80">
                  Judul Mitigasi
                </label>
                <input
                  type="text"
                  className="w-full rounded-xl border border-white/10 bg-[#070a14]/70 px-4 py-3 text-white placeholder:text-white/30 outline-none focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Cross Site Scripting (XSS) Prevention"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-white/80">
                  Deskripsi Mitigasi
                </label>
                <textarea
                  className="w-full rounded-xl border border-white/10 bg-[#070a14]/70 px-4 py-3 text-white placeholder:text-white/30 outline-none focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan langkah teknis mitigasi..."
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-white/80">
                  Keywords (dipisahkan spasi)
                </label>
                <input
                  type="text"
                  className="w-full rounded-xl border border-white/10 bg-[#070a14]/70 px-4 py-3 text-white placeholder:text-white/30 outline-none focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  placeholder="xss cross site scripting input validation csp"
                />
                <p className="mt-2 text-xs text-white/50">
                  Tips: pakai kata kunci singkat agar mudah dicari (mis: xss csp
                  sanitize).
                </p>
              </div>

              <div className="md:col-span-2 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500/90 to-fuchsia-500/80 px-5 py-3 font-semibold text-white shadow-lg shadow-cyan-500/10 hover:opacity-95 disabled:opacity-60"
                >
                  {isEditing ? <FiSave /> : <FiPlus />}
                  {submitting
                    ? "Menyimpan..."
                    : isEditing
                      ? "Simpan Perubahan"
                      : "Tambah Mitigasi"}
                </button>

                <div className="text-xs text-white/50">
                  Status:{" "}
                  <span className="text-white/80">
                    {isEditing ? "Editing Mode" : "Create Mode"}
                  </span>
                </div>
              </div>
            </form>
          </motion.div>

          {/* TOOLBAR LIST */}
          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-md">
              <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari mitigasi, deskripsi, atau keyword..."
                className="w-full rounded-2xl border border-white/10 bg-white/5 py-3 pl-11 pr-4 text-white placeholder:text-white/30 outline-none focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
              />
            </div>

            <div className="flex gap-2">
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

          {/* LIST CARD */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Daftar Mitigasi</h2>
              <div className="text-xs text-white/50">
                {loading ? "Memuat data..." : "Realtime dari Firestore"}
              </div>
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
                  <p className="text-white/70">Tidak ada data yang cocok.</p>
                  <p className="mt-1 text-sm text-white/50">
                    Coba ubah kata kunci pencarian atau tambah mitigasi baru.
                  </p>
                </div>
              )}

              {!loading && filtered.length > 0 && (
                <div className="grid grid-cols-1 gap-4">
                  {filtered.map((item) => {
                    const chips = splitKeywords(item.keywords);
                    return (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="group rounded-2xl border border-white/10 bg-[#070a14]/60 p-5 shadow-[0_0_0_1px_rgba(255,255,255,0.03)] transition hover:border-cyan-300/20 hover:bg-[#080c18]/70"
                      >
                        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-lg font-semibold tracking-tight">
                                {item.title}
                              </p>
                              {editingId === item.id && (
                                <span className="rounded-full border border-fuchsia-400/30 bg-fuchsia-400/10 px-2.5 py-0.5 text-xs text-fuchsia-200">
                                  sedang diedit
                                </span>
                              )}
                            </div>

                            <p className="mt-2 text-sm leading-relaxed text-white/70">
                              {item.description}
                            </p>

                            {chips.length > 0 && (
                              <div className="mt-4 flex flex-wrap gap-2">
                                {chips.map((k) => (
                                  <span
                                    key={k}
                                    className="rounded-full border border-cyan-300/15 bg-cyan-300/5 px-2.5 py-1 text-xs text-cyan-100/90"
                                  >
                                    #{k}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex shrink-0 gap-2 md:flex-col md:items-stretch">
                            <button
                              type="button"
                              onClick={() => handleEdit(item)}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/80 hover:bg-white/10"
                            >
                              <FiEdit2 />
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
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
            © {new Date().getFullYear()} • Cyber Mitigation Console
          </p>
        </div>
      </div>
    </div>
  );
}
