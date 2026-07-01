"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import Sidebar from "@/components/Sidebar";
import Link from "next/link";
import type { ReactNode } from "react";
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
      <div className="flex min-h-screen bg-[#f6f8fb] text-slate-900">
        <Sidebar />

        <main className="flex-1 p-6 md:p-10">
          <div className="max-w-5xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-sm text-slate-600 shadow-sm">
              <FiLock className="text-blue-600" />
              <span>Authorization</span>
            </div>

            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
              Checking access
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-500 md:text-base">
              Verifying your role and permissions before opening the admin
              dashboard.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-2xl border border-slate-200 bg-white shadow-sm"
                />
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!authorized) return null;

  return (
    <div className="flex min-h-screen bg-[#f6f8fb] text-slate-900">
      <Sidebar />

      <main className="flex-1 p-6 md:p-10">
        {/* Header */}
        <section className="mb-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700">
                <FiShield />
                <span>Admin Dashboard</span>
              </div>

              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
                Security Command Center
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500 md:text-base">
                {heroSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:min-w-[260px]">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Role
                </p>
                <p className="mt-1 text-lg font-semibold text-slate-950">
                  Admin
                </p>
              </div>

              <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3">
                <p className="text-xs font-medium uppercase tracking-wide text-blue-400">
                  Mode
                </p>
                <p className="mt-1 text-lg font-semibold text-blue-700">Live</p>
              </div>
            </div>
          </div>
        </section>

        {/* Content */}
        <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Quick Actions */}
          <div className="xl:col-span-2 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold text-slate-950">
                  Quick Actions
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Jalankan workflow utama dari sini.
                </p>
              </div>

              <span className="w-fit rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium uppercase tracking-wide text-slate-500">
                Shortcuts
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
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
                desc="Kelola target edit atau hapus dari console."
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
          </div>

          {/* System Overview */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-950">
                  System Overview
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Ringkasan status aplikasi.
                </p>
              </div>

              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium uppercase tracking-wide text-slate-500">
                Status
              </span>
            </div>

            <div className="mt-6 space-y-3">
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

            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-semibold text-slate-950">Tips</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Untuk output tool lebih bersih, jalankan{" "}
                <span className="font-medium text-slate-700">
                  whatweb --no-colour
                </span>{" "}
                dan{" "}
                <span className="font-medium text-slate-700">
                  nuclei -no-color
                </span>
                .
              </p>
            </div>
          </div>
        </section>

        {/* Footer */}
        <p className="mt-8 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} • Nexty Labs • Command Center
        </p>
      </main>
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
  icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:bg-blue-50/40 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-base font-semibold text-slate-950">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-500">{desc}</p>
        </div>

        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-blue-100 bg-blue-50 text-blue-600">
          {icon}
        </div>
      </div>

      <div className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-blue-600">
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
  icon: ReactNode;
}) {
  const toneClass =
    tone === "good"
      ? "border-emerald-100 bg-emerald-50 text-emerald-700"
      : tone === "warn"
        ? "border-yellow-100 bg-yellow-50 text-yellow-700"
        : tone === "bad"
          ? "border-red-100 bg-red-50 text-red-700"
          : "border-slate-200 bg-slate-50 text-slate-600";

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-500">
          {icon}
        </div>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-950">
            {label}
          </p>
          <p className="truncate text-xs text-slate-400">Service state</p>
        </div>
      </div>

      <span
        className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium ${toneClass}`}
      >
        {value}
      </span>
    </div>
  );
}
