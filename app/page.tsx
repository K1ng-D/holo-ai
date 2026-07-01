"use client";

import Link from "next/link";
import {
  FiShield,
  FiTarget,
  FiActivity,
  FiDatabase,
  FiArrowRight,
  FiCheckCircle,
  FiZap,
  FiLock,
  FiFileText,
} from "react-icons/fi";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#f6f8fb] text-slate-900">
      {/* NAVBAR */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl border border-blue-100 bg-blue-50 text-blue-600">
              <FiShield size={20} />
            </div>

            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-wide text-slate-950">
                NEXTY LABS
              </p>
              <p className="text-xs text-slate-400">Cyber Security Suite</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-500 md:flex">
            <a href="#features" className="transition hover:text-slate-950">
              Features
            </a>
            <a href="#workflow" className="transition hover:text-slate-950">
              Workflow
            </a>
            <a href="#benefits" className="transition hover:text-slate-950">
              Benefits
            </a>
          </nav>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            Admin Login
            <FiArrowRight />
          </Link>
        </div>
      </header>

      {/* HERO */}
      <section className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-6 py-16 md:py-20 lg:grid-cols-2 lg:items-center">
        {/* LEFT */}
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-3 py-1 text-sm font-medium text-blue-700 shadow-sm">
            <FiZap />
            Security Monitoring Dashboard
          </div>

          <h1 className="mt-6 max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-slate-950 md:text-5xl">
            Kelola target, scan, dan rekomendasi mitigasi dalam satu dashboard.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-500">
            Platform sederhana untuk membantu admin melakukan pemantauan hasil
            scan, mengelola target, melihat detail vulnerability, dan menyimpan
            database rekomendasi mitigasi secara realtime.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Masuk Dashboard
              <FiArrowRight />
            </Link>

            <a
              href="#features"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              Lihat Fitur
            </a>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3 max-w-lg">
            <MiniStat label="Mode" value="Live" />
            <MiniStat label="Access" value="Admin" />
            <MiniStat label="Data" value="Realtime" />
          </div>
        </div>

        {/* RIGHT */}
        <div className="relative">
          <div className="rounded-[2rem] border border-slate-200 bg-white p-4 shadow-sm">
            <div className="overflow-hidden rounded-[1.5rem] bg-slate-950">
              <div
                className="min-h-[430px] bg-cover bg-center"
                style={{
                  backgroundImage:
                    "url('https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1400&q=80')",
                }}
              >
                <div className="flex min-h-[430px] flex-col justify-end bg-gradient-to-br from-slate-950/90 via-slate-950/55 to-blue-950/80 p-6">
                  <div className="rounded-3xl border border-white/10 bg-white/10 p-5 backdrop-blur">
                    <div className="flex items-center gap-3">
                      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-500 text-white">
                        <FiShield />
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-white">
                          Secure Admin Console
                        </p>
                        <p className="text-xs text-white/60">
                          Scan • Monitor • Mitigate
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 space-y-3">
                      <ProgressRow label="Target Analysis" value="85%" />
                      <ProgressRow label="Scan Monitoring" value="72%" />
                      <ProgressRow label="Mitigation Mapping" value="94%" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="absolute -bottom-6 -left-4 hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:block">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                <FiCheckCircle />
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-950">
                  System Ready
                </p>
                <p className="text-xs text-slate-400">
                  Realtime monitoring enabled
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-14">
        <div className="mb-8 max-w-2xl">
          <p className="text-sm font-semibold text-blue-600">Features</p>

          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Fitur utama yang dibuat sederhana.
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-slate-500">
            Semua fitur fokus ke kebutuhan admin agar lebih mudah mengelola
            proses scanning dan rekomendasi keamanan.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          <FeatureCard
            icon={<FiTarget />}
            title="Target Management"
            desc="Tambah, edit, hapus, filter, dan pilih target yang ingin dipindai."
          />

          <FeatureCard
            icon={<FiActivity />}
            title="Scan Monitoring"
            desc="Pantau status scan, progress, dan hasil terbaru secara realtime."
          />

          <FeatureCard
            icon={<FiFileText />}
            title="Detail Results"
            desc="Lihat highlight WhatWeb, Nuclei, AI Notes, dan severity distribution."
          />

          <FeatureCard
            icon={<FiDatabase />}
            title="Mitigation Database"
            desc="Kelola database rekomendasi mitigasi berdasarkan keyword vulnerability."
          />
        </div>
      </section>

      {/* WORKFLOW */}
      <section id="workflow" className="mx-auto max-w-7xl px-6 py-14">
        <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm md:p-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-sm font-semibold text-blue-600">Workflow</p>

              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                Alur kerja singkat dan mudah dipahami.
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-slate-500">
                Sistem dibuat agar admin tidak perlu berpindah terlalu banyak
                proses. Mulai dari input target sampai membaca rekomendasi bisa
                dilakukan dalam satu ekosistem dashboard.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <WorkflowItem
                number="01"
                title="Tambahkan Target"
                desc="Admin memasukkan URL target dan deskripsi singkat."
              />

              <WorkflowItem
                number="02"
                title="Jalankan Scan"
                desc="Pilih mode fingerprint atau full scan sesuai kebutuhan."
              />

              <WorkflowItem
                number="03"
                title="Pantau Results"
                desc="Lihat status, progress, dan detail hasil scan."
              />

              <WorkflowItem
                number="04"
                title="Baca Mitigasi"
                desc="Gunakan AI notes dan database mitigasi untuk rekomendasi perbaikan."
              />
            </div>
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section id="benefits" className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-1">
            <p className="text-sm font-semibold text-blue-600">Benefits</p>

            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
              Cocok untuk admin dan monitoring internal.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:col-span-2 md:grid-cols-2">
            <BenefitItem text="Tampilan ringan dan mudah digunakan." />
            <BenefitItem text="Data terhubung realtime dengan Firestore." />
            <BenefitItem text="Hasil scan bisa dipantau dari dashboard." />
            <BenefitItem text="Rekomendasi mitigasi dapat dikelola sendiri." />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-6 py-14">
        <div className="rounded-[2rem] border border-blue-100 bg-blue-600 p-8 text-white shadow-sm md:p-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">
                Siap masuk ke command center?
              </h2>

              <p className="mt-2 max-w-xl text-sm leading-relaxed text-blue-100">
                Login sebagai admin untuk mengelola target, menjalankan scan,
                membaca hasil, dan memperbarui database mitigasi.
              </p>
            </div>

            <Link
              href="/login"
              className="inline-flex w-fit items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold text-blue-700 transition hover:bg-blue-50"
            >
              Login Admin
              <FiArrowRight />
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-6 text-sm text-slate-400 md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} • Nexty Labs • Cyber Security Suite
          </p>

          <div className="flex items-center gap-4">
            <span>Admin Dashboard</span>
            <span>Scan Console</span>
            <span>Mitigation DB</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function ProgressRow({ label, value }: { label: string; value: string }) {
  const width = value;

  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-white/70">{label}</span>
        <span className="font-medium text-white">{value}</span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-blue-400" style={{ width }} />
      </div>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-200 hover:bg-blue-50/30">
      <div className="grid h-12 w-12 place-items-center rounded-2xl border border-blue-100 bg-blue-50 text-blue-600">
        {icon}
      </div>

      <h3 className="mt-5 text-lg font-semibold text-slate-950">{title}</h3>

      <p className="mt-2 text-sm leading-relaxed text-slate-500">{desc}</p>
    </div>
  );
}

function WorkflowItem({
  number,
  title,
  desc,
}: {
  number: string;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-600 text-sm font-semibold text-white">
        {number}
      </div>

      <div>
        <p className="font-semibold text-slate-950">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">{desc}</p>
      </div>
    </div>
  );
}

function BenefitItem({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600">
        <FiCheckCircle size={14} />
      </div>

      <p className="text-sm leading-relaxed text-slate-600">{text}</p>
    </div>
  );
}
