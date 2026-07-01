"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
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
      {
        name: "Dashboard",
        href: "/dashboard",
        icon: <FiHome size={18} />,
      },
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
    <aside
      className={[
        "flex min-h-screen self-stretch shrink-0 flex-col border-r border-slate-200 bg-white text-slate-900 shadow-sm transition-all duration-200",
        collapsed ? "w-[88px]" : "w-[280px]",
      ].join(" ")}
    >
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-4">
        <div className="flex min-w-0 items-center gap-3">
          {/* Logo */}
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-blue-100 bg-blue-50 text-blue-600">
            <FiShield />
          </div>

          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold tracking-wide text-slate-950">
                NEXTY LABS
              </p>
              <p className="truncate text-xs text-slate-400">
                Cyber Security Suite
              </p>
            </div>
          )}
        </div>

        <button
          onClick={() => setCollapsed((v) => !v)}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          aria-label="Toggle sidebar"
          type="button"
        >
          {collapsed ? <FiMenu /> : <FiChevronLeft />}
        </button>
      </div>

      {/* MENU */}
      <nav className="flex-1 px-3 py-4">
        {!collapsed && (
          <p className="mb-3 px-3 text-xs font-medium uppercase tracking-wide text-slate-400">
            Navigation
          </p>
        )}

        <div className="space-y-2">
          {menuItems.map((item) => {
            const active = isActivePath(item.href);

            return (
              <Link key={item.name} href={item.href} className="block">
                <div
                  className={[
                    "group relative flex items-center gap-3 rounded-2xl border px-3 py-3 transition",
                    active
                      ? "border-blue-100 bg-blue-50 text-blue-700"
                      : "border-transparent text-slate-500 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900",
                  ].join(" ")}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r-full bg-blue-600" />
                  )}

                  <div
                    className={[
                      "grid h-10 w-10 shrink-0 place-items-center rounded-2xl border transition",
                      active
                        ? "border-blue-100 bg-white text-blue-600"
                        : "border-slate-200 bg-white text-slate-500 group-hover:text-slate-900",
                    ].join(" ")}
                  >
                    {item.icon}
                  </div>

                  {!collapsed && (
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {item.name}
                      </p>

                      <p
                        className={[
                          "truncate text-xs",
                          active ? "text-blue-500" : "text-slate-400",
                        ].join(" ")}
                      >
                        {active ? "Active page" : "Open module"}
                      </p>
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* FOOTER */}
      <div className="border-t border-slate-200 p-4">
        {!collapsed && (
          <div className="mb-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-400">Status</p>

            <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-slate-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Ready
            </p>

            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              Realtime monitoring enabled
            </p>
          </div>
        )}

        <button
          onClick={handleLogout}
          className={[
            "flex w-full items-center gap-3 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-red-600 transition hover:bg-red-100",
            collapsed ? "justify-center" : "justify-start",
          ].join(" ")}
          type="button"
        >
          <FiLogOut className="shrink-0" />
          {!collapsed && <span className="text-sm font-semibold">Logout</span>}
        </button>
      </div>
    </aside>
  );
}
