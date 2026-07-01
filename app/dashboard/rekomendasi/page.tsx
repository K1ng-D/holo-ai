"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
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

  const handleSubmit = async (e: FormEvent) => {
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
      list = [...list].sort((a, b) => {
        const ta = a.createdAt?.seconds ?? 0;
        const tb = b.createdAt?.seconds ?? 0;
        return tb - ta;
      });
    }

    return list;
  }, [mitigations, query, sortMode]);

  return (
    <div className="flex min-h-screen bg-[#f6f8fb] text-slate-900">
      <Sidebar />

      <main className="flex-1 p-6 md:p-10">
        {/* HEADER */}
        <section className="mb-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700">
                <FiShield />
                <span>Cyber Mitigation Knowledge Base</span>
              </div>

              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
                Database Rekomendasi Mitigasi
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500 md:text-base">
                Kelola mitigasi keamanan aplikasi: tambah, edit, hapus, dan cari
                rekomendasi dengan cepat.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:min-w-[280px]">
              <StatCard label="Total Mitigasi" value={mitigations.length} />
              <StatCard
                label="Hasil Filter"
                value={filtered.length}
                tone="blue"
              />
            </div>
          </div>
        </section>

        {/* FORM CARD */}
        <section className="mb-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-950">
                {isEditing ? "Edit Mitigasi" : "Tambah Mitigasi Baru"}
              </h2>

              <p className="mt-1 text-sm leading-relaxed text-slate-500">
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
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
                >
                  <FiX />
                  Batal
                </button>
              )}

              <div className="hidden items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 md:flex">
                <FiZap />
                <span>Secure Ops</span>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Judul Mitigasi
              </label>

              <input
                type="text"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Cross Site Scripting (XSS) Prevention"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Deskripsi Mitigasi
              </label>

              <textarea
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan langkah teknis mitigasi..."
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Keywords
              </label>

              <input
                type="text"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="xss cross site scripting input validation csp"
              />

              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Tips: pisahkan keyword dengan spasi, misalnya{" "}
                <span className="font-medium text-slate-600">
                  xss csp sanitize
                </span>
                .
              </p>
            </div>

            <div className="flex flex-col gap-3 md:col-span-2 md:flex-row md:items-center md:justify-between">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isEditing ? <FiSave /> : <FiPlus />}
                {submitting
                  ? "Menyimpan..."
                  : isEditing
                    ? "Simpan Perubahan"
                    : "Tambah Mitigasi"}
              </button>

              <div className="text-xs text-slate-400">
                Status:{" "}
                <span className="font-medium text-slate-600">
                  {isEditing ? "Editing Mode" : "Create Mode"}
                </span>
              </div>
            </div>
          </form>
        </section>

        {/* TOOLBAR LIST */}
        <section className="mb-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-md">
              <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />

              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari mitigasi, deskripsi, atau keyword..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50"
              />
            </div>

            <div className="flex gap-2">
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
        </section>

        {/* LIST CARD */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-950">
                Daftar Mitigasi
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Data rekomendasi mitigasi yang tersimpan di Firestore.
              </p>
            </div>

            <div className="text-xs font-medium text-slate-400">
              {loading ? "Memuat data..." : "Realtime"}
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
                <p className="font-medium text-slate-700">
                  Tidak ada data yang cocok.
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Coba ubah kata kunci pencarian atau tambah mitigasi baru.
                </p>
              </div>
            )}

            {!loading && filtered.length > 0 && (
              <div className="grid grid-cols-1 gap-4">
                {filtered.map((item) => {
                  const chips = splitKeywords(item.keywords);

                  return (
                    <div
                      key={item.id}
                      className={[
                        "rounded-2xl border p-5 shadow-sm transition",
                        editingId === item.id
                          ? "border-blue-200 bg-blue-50/60"
                          : "border-slate-200 bg-white hover:border-blue-200 hover:bg-blue-50/30",
                      ].join(" ")}
                    >
                      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-lg font-semibold tracking-tight text-slate-950">
                              {item.title}
                            </p>

                            {editingId === item.id && (
                              <span className="rounded-full border border-blue-100 bg-white px-2.5 py-1 text-xs font-medium text-blue-700">
                                SEDANG DIEDIT
                              </span>
                            )}
                          </div>

                          <p className="mt-2 text-sm leading-relaxed text-slate-500">
                            {item.description}
                          </p>

                          {chips.length > 0 && (
                            <div className="mt-4 flex flex-wrap gap-2">
                              {chips.map((k) => (
                                <span
                                  key={k}
                                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600"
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
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                          >
                            <FiEdit2 />
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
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
          © {new Date().getFullYear()} • Cyber Mitigation Console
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
