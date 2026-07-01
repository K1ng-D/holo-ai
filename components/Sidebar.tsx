"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { motion } from "framer-motion";
import {
  FiHome,
  FiShield,
  FiFileText,
  FiSettings,
  FiLogOut,
  FiMenu,
  FiChevronLeft,
} from "react-icons/fi";
import { useMemo, useState } from "react";

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/login");
  };

  const menuItems = useMemo(
    () => [
      { name: "Dashboard", href: "/dashboard", icon: <FiHome size={18} /> },
      {
        name: "Scan Console",
        href: "/dashboard/scan",
        icon: <FiShield size={18} />,
      },
      {
        name: "Results",
        href: "/dashboard/results",
        icon: <FiFileText size={18} />,
      },
      {
        name: "Rekomendasi",
        href: "/dashboard/rekomendasi",
        icon: <FiSettings size={18} />,
      },
    ],
    [],
  );

  const isActivePath = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname?.startsWith(href);
  };

  return (
    <motion.aside
      animate={{ width: collapsed ? 88 : 280 }}
      className="sticky top-0 h-screen shrink-0 border-r border-white/10 bg-white/5 backdrop-blur-xl"
      style={{
        boxShadow: "0 0 0 1px rgba(255,255,255,0.04) inset",
      }}
    >
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4">
        <div className="flex items-center gap-3">
          {/* Logo */}
          <div className="grid h-10 w-10 place-items-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-200">
            <FiShield />
          </div>

          {!collapsed && (
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-wide">NEXTY LABS</p>
              <p className="text-xs text-white/50">Cyber Security Suite</p>
            </div>
          )}
        </div>

        <button
          onClick={() => setCollapsed((v) => !v)}
          className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <FiMenu /> : <FiChevronLeft />}
        </button>
      </div>

      {/* MENU */}
      <nav className="px-3 py-4">
        <p
          className={`mb-3 px-3 text-xs text-white/40 ${collapsed ? "hidden" : "block"}`}
        >
          NAVIGATION
        </p>

        <div className="space-y-2">
          {menuItems.map((item) => {
            const active = isActivePath(item.href);

            return (
              <Link key={item.name} href={item.href} className="block">
                <motion.div
                  whileHover={{ scale: 1.01 }}
                  className={[
                    "group relative flex items-center gap-3 rounded-2xl px-3 py-3 transition",
                    active
                      ? "border border-cyan-300/20 bg-cyan-300/10 text-cyan-100"
                      : "border border-transparent text-white/70 hover:border-white/10 hover:bg-white/5 hover:text-white",
                  ].join(" ")}
                >
                  {/* Neon active bar */}
                  {active && (
                    <span className="absolute left-0 top-1/2 h-7 w-1 -translate-y-1/2 rounded-full bg-gradient-to-b from-cyan-400 to-fuchsia-400" />
                  )}

                  <div
                    className={[
                      "grid h-10 w-10 place-items-center rounded-2xl transition",
                      active
                        ? "border border-cyan-300/20 bg-cyan-300/10 text-cyan-200"
                        : "border border-white/10 bg-white/5 text-white/70 group-hover:text-white",
                    ].join(" ")}
                  >
                    {item.icon}
                  </div>

                  {!collapsed && (
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {item.name}
                      </p>
                      <p className="truncate text-xs text-white/45">
                        {active ? "Active" : "Open module"}
                      </p>
                    </div>
                  )}
                </motion.div>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* FOOTER */}
      <div className="mt-auto border-t border-white/10 p-4">
        <button
          onClick={handleLogout}
          className="group flex w-full items-center justify-center gap-3 rounded-2xl border border-red-300/20 bg-red-500/10 px-4 py-3 text-red-200 transition hover:bg-red-500/15"
        >
          <FiLogOut />
          {!collapsed && <span className="text-sm font-semibold">Logout</span>}
        </button>

        {!collapsed && (
          <div className="mt-3 rounded-2xl border border-white/10 bg-[#070a14]/55 p-3">
            <p className="text-xs text-white/50">Status</p>
            <p className="mt-1 text-sm text-white/80">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 align-middle" />{" "}
              Ready
            </p>
            <p className="mt-1 text-[11px] text-white/45">
              Realtime monitoring enabled
            </p>
          </div>
        )}
      </div>
    </motion.aside>
  );
}
