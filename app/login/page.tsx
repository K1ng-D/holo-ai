"use client";

import { useState, type FormEvent } from "react";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { FiShield, FiMail, FiLock } from "react-icons/fi";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      const res = await signInWithEmailAndPassword(auth, email, password);

      const uid = res.user.uid;

      // 🔎 CEK ROLE DI FIRESTORE
      const userDoc = await getDoc(doc(db, "users", uid));

      if (!userDoc.exists()) {
        await signOut(auth);
        setError("Access denied.");
        return;
      }

      const userData = userDoc.data();

      if (userData.role !== "admin") {
        await signOut(auth);
        setError("Access denied. Admin only.");
        return;
      }

      router.push("/dashboard");
    } catch (err) {
      setError("Invalid credentials.");
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f8fb] text-slate-900">
      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
        {/* LEFT: LOGIN FORM */}
        <div className="flex items-center justify-center px-6 py-10 md:px-10">
          <div className="w-full max-w-md">
            {/* Brand */}
            <div className="mb-8">
              <div className="inline-flex items-center gap-3 rounded-2xl border border-blue-100 bg-white px-4 py-3 shadow-sm">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-600">
                  <FiShield size={20} />
                </div>

                <div>
                  <p className="text-sm font-semibold tracking-wide text-slate-950">
                    NEXTY LABS
                  </p>
                  <p className="text-xs text-slate-400">Cyber Security Suite</p>
                </div>
              </div>
            </div>

            {/* Card */}
            <form
              onSubmit={handleLogin}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8"
            >
              <div>
                <p className="text-sm font-medium text-blue-600">
                  Admin Access
                </p>

                <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                  Welcome back
                </h1>

                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  Login untuk masuk ke dashboard monitoring dan scan console.
                </p>
              </div>

              {error && (
                <div className="mt-6 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                  {error}
                </div>
              )}

              <div className="mt-6 space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Email
                  </label>

                  <div className="relative">
                    <FiMail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />

                    <input
                      type="email"
                      placeholder="admin@example.com"
                      className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Password
                  </label>

                  <div className="relative">
                    <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />

                    <input
                      type="password"
                      placeholder="Masukkan password"
                      className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="mt-6 w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                Login
              </button>

              <p className="mt-5 text-center text-xs leading-relaxed text-slate-400">
                Admin only. Unauthorized users will be automatically rejected.
              </p>
            </form>

            <p className="mt-6 text-center text-xs text-slate-400">
              © {new Date().getFullYear()} • Nexty Labs • Command Center
            </p>
          </div>
        </div>

        {/* RIGHT: IMAGE */}
        <div className="relative hidden overflow-hidden bg-slate-950 lg:block">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage:
                "url('https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1400&q=80')",
            }}
          />

          {/* Overlay */}
          <div className="absolute inset-0 bg-gradient-to-br from-slate-950/90 via-slate-950/55 to-blue-950/75" />

          {/* Content on image */}
          <div className="relative z-10 flex h-full flex-col justify-between p-10 xl:p-14">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-white backdrop-blur">
              <FiShield />
              Secure Admin Portal
            </div>

            <div className="max-w-xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-300/20 bg-blue-400/10 px-3 py-1 text-sm font-medium text-blue-100">
                Realtime Security Monitoring
              </div>

              <h2 className="text-4xl font-semibold leading-tight tracking-tight text-white xl:text-5xl">
                Manage scans, targets, and mitigations in one place.
              </h2>

              <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/70 xl:text-base">
                Dashboard ringan untuk membantu admin memantau hasil scan,
                mengelola target, dan menyusun rekomendasi mitigasi keamanan.
              </p>

              <div className="mt-8 grid grid-cols-3 gap-3">
                <InfoBox label="Mode" value="Live" />
                <InfoBox label="Access" value="Admin" />
                <InfoBox label="Status" value="Ready" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur">
      <p className="text-xs text-white/50">{label}</p>
      <p className="mt-1 text-sm font-semibold text-white">{value}</p>
    </div>
  );
}
