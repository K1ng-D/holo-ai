"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import Sidebar from "@/components/Sidebar";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  FiShield,
  FiActivity,
  FiTarget,
  FiFileText,
  FiZap,
  FiLock,
  FiArrowRight,
} from "react-icons/fi";

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.push("/login");
      return;
    }

    const checkRole = async () => {
      setChecking(true);
      try {
        const userDoc = await getDoc(doc(db, "users", user.uid));

        if (!userDoc.exists()) {
          setAuthorized(false);
          router.push("/login");
          return;
        }

        const data = userDoc.data() as any;

        if (data?.role !== "admin") {
          setAuthorized(false);
          router.push("/login");
          return;
        }

        setAuthorized(true);
      } catch (error) {
        console.error("Authorization error:", error);
        setAuthorized(false);
      } finally {
        setChecking(false);
      }
    };

    checkRole();
  }, [user, loading, router]);

  const heroSubtitle = useMemo(() => {
    if (!user?.email) return "Realtime monitoring & vulnerability workflow.";
    return `Signed in as ${user.email}`;
  }, [user?.email]);

  // Loading / checking state
  if (loading || authorized === null || checking) {
    return (
      <div className="flex min-h-screen bg-transparent text-white">
        <Sidebar />
        <div className="flex-1 p-8 md:p-10">
          <div className="max-w-4xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-cyan-200">
              <FiLock />
              <span className="text-sm">Authorization</span>
            </div>

            <h1 className="mt-4 text-3xl md:text-4xl font-bold tracking-tight">
              Checking <span className="text-cyan-300">access</span>
            </h1>

            <p className="mt-2 text-sm md:text-base text-white/60">
              Verifying your role and permissions…
            </p>

            <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-2xl border border-white/10 bg-white/5"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!authorized) return null;

  return (
    <div className="flex min-h-screen bg-black text-white">
      <Sidebar />

      <div className="flex-1 p-8 md:p-10">
        {/* Header */}
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-white/5 px-3 py-1 text-cyan-200">
              <FiShield />
              <span className="text-sm">Admin Dashboard</span>
            </div>

            <h1 className="mt-3 text-3xl md:text-4xl font-bold tracking-tight">
              Security <span className="text-cyan-300">Command Center</span>
            </h1>

            <p className="mt-2 text-sm md:text-base text-white/60">
              {heroSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur">
              <p className="text-xs text-white/60">Role</p>
              <p className="mt-1 text-lg font-semibold text-white">Admin</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur">
              <p className="text-xs text-white/60">Mode</p>
              <p className="mt-1 text-lg font-semibold text-cyan-200">Live</p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="xl:col-span-2 rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Quick Actions</h2>
              <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-xs text-cyan-200">
                SHORTCUTS
              </span>
            </div>

            <p className="mt-2 text-sm text-white/60">
              Jalankan workflow utama dari sini.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <ActionCard
                title="Scan Console"
                desc="Tambah target dan mulai scan langsung."
                href="/dashboard/scan"
                icon={<FiZap />}
              />
              <ActionCard
                title="View Results"
                desc="Pantau scan terbaru dan progress realtime."
                href="/dashboard/results"
                icon={<FiFileText />}
              />
              <ActionCard
                title="Manage Targets"
                desc="Kelola target (edit/hapus) dari console."
                href="/dashboard/scan"
                icon={<FiTarget />}
              />
              <ActionCard
                title="Mitigation DB"
                desc="Kelola database rekomendasi mitigasi."
                href="/dashboard/rekomendasi"
                icon={<FiShield />}
              />
            </div>
          </motion.div>

          {/* System Overview */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">System Overview</h2>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/60">
                STATUS
              </span>
            </div>

            <p className="mt-2 text-sm text-white/60">
              Ringkasan status aplikasi (placeholder).
            </p>

            <div className="mt-5 space-y-3">
              <OverviewRow
                label="Realtime Firestore"
                value="Connected"
                tone="good"
                icon={<FiActivity />}
              />
              <OverviewRow
                label="Scan Engine"
                value="Ready"
                tone="good"
                icon={<FiZap />}
              />
              <OverviewRow
                label="Policy"
                value="Admin-only"
                tone="neutral"
                icon={<FiLock />}
              />
            </div>

            <div className="mt-6 rounded-2xl border border-white/10 bg-[#070a14]/55 p-4">
              <p className="text-sm font-semibold text-white">Tips</p>
              <p className="mt-2 text-sm text-white/65 leading-relaxed">
                Untuk output tool lebih bersih, jalankan{" "}
                <span className="text-white/80">whatweb --no-colour</span> dan{" "}
                <span className="text-white/80">nuclei -no-color</span>.
              </p>
            </div>
          </motion.div>
        </div>

        {/* Footer */}
        <p className="mt-8 text-center text-xs text-white/35">
          © {new Date().getFullYear()} • Nexty Labs • Command Center
        </p>
      </div>
    </div>
  );
}

function ActionCard({
  title,
  desc,
  href,
  icon,
}: {
  title: string;
  desc: string;
  href: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-white/10 bg-[#070a14]/55 p-5 transition hover:border-cyan-300/20 hover:bg-[#080c18]/70"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-base font-semibold text-white">{title}</p>
          <p className="mt-1 text-sm text-white/60">{desc}</p>
        </div>

        <div className="grid h-11 w-11 place-items-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-200 transition group-hover:bg-cyan-300/15">
          {icon}
        </div>
      </div>

      <div className="mt-4 inline-flex items-center gap-2 text-sm text-cyan-200">
        Open <FiArrowRight className="transition group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}

function OverviewRow({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string;
  tone: "good" | "warn" | "bad" | "neutral";
  icon: React.ReactNode;
}) {
  const toneClass =
    tone === "good"
      ? "border-emerald-300/20 bg-emerald-300/10 text-emerald-200"
      : tone === "warn"
        ? "border-yellow-300/20 bg-yellow-300/10 text-yellow-200"
        : tone === "bad"
          ? "border-red-300/20 bg-red-300/10 text-red-200"
          : "border-white/10 bg-white/5 text-white/70";

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#070a14]/55 p-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/5 text-white/70">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{label}</p>
          <p className="truncate text-xs text-white/45">Service state</p>
        </div>
      </div>

      <span
        className={`shrink-0 rounded-full border px-2.5 py-1 text-xs ${toneClass}`}
      >
        {value}
      </span>
    </div>
  );
}
