"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  ShieldCheck,
  Cpu,
  Search,
  Wrench,
  Package,
  BarChart3,
  Menu,
  X,
  User,
  LogOut,
  Bell,
  Lock,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { PortalRole } from "@/lib/auth-curation";

interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: PortalRole;
}

interface SessionPartner {
  id: string;
  shopName: string;
  curationStatus: string;
  isPro: boolean;
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [partner, setPartner] = useState<SessionPartner | null>(null);
  const [pendingMitraCount, setPendingMitraCount] = useState(0);

  const activePortal: PortalRole =
    pathname.startsWith("/partner") || pathname.startsWith("/spareparts")
      ? "PARTNER"
      : pathname.startsWith("/admin")
      ? "ADMIN"
      : "CUSTOMER";

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch(`/api/auth/session?portal=${activePortal}`);
      const data = await res.json();
      setUser(data.user || null);
      setPartner(data.partner || null);

      if (activePortal === "ADMIN" && data.user) {
        const st = await fetch("/api/admin/stats").then((r) => r.json());
        setPendingMitraCount(st?.kpis?.pendingApplicantsCount || 0);
      }
    } catch {
      // ignore
    }
  }, [activePortal]);

  useEffect(() => {
    void Promise.resolve().then(() => loadSession());
  }, [loadSession, pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ portal: activePortal }),
    });
    setUser(null);
    setPartner(null);
    if (activePortal === "PARTNER") router.push("/partner/login");
    else if (activePortal === "ADMIN") router.push("/admin/login");
    else router.push("/login");
    router.refresh();
  }

  // Distinct per-portal navigation & branding
  const navItems =
    activePortal === "PARTNER"
      ? [
          { href: "/partner", label: "Workspace Servis", icon: Wrench },
          { href: "/spareparts", label: "Sparepart B2B", icon: Package },
          { href: "/partner/profile", label: "Profil Bengkel", icon: User },
        ]
      : activePortal === "ADMIN"
      ? [
          { href: "/admin", label: "Analitik & Kurasi Mitra", icon: BarChart3 },
          { href: "/admin/profile", label: "Profil Admin", icon: User },
        ]
      : [
          { href: "/", label: "Beranda", icon: ShieldCheck },
          { href: "/diagnose", label: "Diagnosa AI & Booking", icon: Cpu },
          { href: "/track", label: "Pesanan & Escrow", icon: Search },
          { href: "/profile", label: "Profil Saya", icon: User },
        ];

  const brandHome =
    activePortal === "PARTNER"
      ? "/partner"
      : activePortal === "ADMIN"
      ? "/admin"
      : "/";

  const loginHref =
    activePortal === "PARTNER"
      ? "/partner/login"
      : activePortal === "ADMIN"
      ? "/admin/login"
      : "/login";

  const registerHref =
    activePortal === "PARTNER"
      ? "/partner/register"
      : activePortal === "ADMIN"
      ? "/admin/register"
      : "/register";

  const profileHref =
    activePortal === "PARTNER"
      ? "/partner/profile"
      : activePortal === "ADMIN"
      ? "/admin/profile"
      : "/profile";

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#060b16]/90 backdrop-blur-xl">
      {/* Ecosystem Top Bar Switcher */}
      <div className="border-b border-slate-800/70 bg-slate-950/90 px-4 py-1.5 text-[11px] text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 sm:px-2 lg:px-4">
          <div className="flex items-center gap-3">
            {process.env.NEXT_PUBLIC_FIXHUB_PORTAL &&
            process.env.NEXT_PUBLIC_FIXHUB_PORTAL !== "ALL" ? (
              <span
                className={`font-bold ${
                  activePortal === "PARTNER"
                    ? "text-sky-400"
                    : activePortal === "ADMIN"
                    ? "text-amber-400"
                    : "text-emerald-400"
                }`}
              >
                {activePortal === "PARTNER"
                  ? "FixHub Mitra (Bengkel & B2B)"
                  : activePortal === "ADMIN"
                  ? "FixHub Admin"
                  : "FixHub (Pelanggan)"}
              </span>
            ) : (
              <>
                <Link
                  href="/"
                  className={`transition ${
                    activePortal === "CUSTOMER"
                      ? "font-bold text-emerald-400"
                      : "hover:text-white"
                  }`}
                >
                  FixHub (Pelanggan)
                </Link>
                <span className="text-slate-700">|</span>
                <Link
                  href="/partner"
                  className={`transition ${
                    activePortal === "PARTNER"
                      ? "font-bold text-sky-400"
                      : "hover:text-white"
                  }`}
                >
                  FixHub Mitra (Bengkel &amp; B2B)
                </Link>
                <span className="text-slate-700">|</span>
                <Link
                  href="/admin"
                  className={`transition ${
                    activePortal === "ADMIN"
                      ? "font-bold text-amber-400"
                      : "hover:text-white"
                  }`}
                >
                  FixHub Admin
                </Link>
              </>
            )}
          </div>

          <div className="hidden sm:block text-[10px] text-slate-500">
            {activePortal === "PARTNER"
              ? "Portal Resmi Bengkel Mitra & Supply Chain B2B"
              : activePortal === "ADMIN"
              ? "Portal Tata Kelola, Escrow & Kurasi Mitra"
              : "Servis Gadget Tanpa Was-Was • Proteksi Escrow & Digital Seal"}
          </div>
        </div>
      </div>

      {/* Main Portal Header */}
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link href={brandHome} className="flex items-center gap-2.5">
          {activePortal === "PARTNER" ? (
            <>
              <Image
                src="/icons/partner-192.png"
                alt="FixHub Mitra Logo"
                width={38}
                height={38}
                className="h-9.5 w-9.5 rounded-xl object-cover shadow-lg shadow-emerald-500/20"
              />
              <div>
                <span className="text-lg font-bold tracking-tight text-white">
                  FixHub <span className="text-sky-400">Mitra</span>
                </span>
                <span className="hidden sm:block text-[10px] font-medium uppercase tracking-wider text-sky-300/80">
                  Partner &amp; B2B Workspace
                </span>
              </div>
            </>
          ) : activePortal === "ADMIN" ? (
            <>
              <Image
                src="/icons/admin-192.png"
                alt="FixHub Admin Logo"
                width={38}
                height={38}
                className="h-9.5 w-9.5 rounded-xl object-cover shadow-lg shadow-amber-500/20"
              />
              <div>
                <span className="text-lg font-bold tracking-tight text-white">
                  FixHub <span className="text-amber-400">Admin</span>
                </span>
                <span className="hidden sm:block text-[10px] font-medium uppercase tracking-wider text-amber-300/80">
                  Curation &amp; Governance
                </span>
              </div>
            </>
          ) : (
            <>
              <Image
                src="/icons/customer-192.png"
                alt="FixHub Logo"
                width={38}
                height={38}
                className="h-9.5 w-9.5 rounded-xl object-cover shadow-lg shadow-blue-500/20"
              />
              <div>
                <span className="text-lg font-bold tracking-tight text-white">
                  Fix<span className="text-emerald-400">Hub</span>
                </span>
                <span className="hidden sm:block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Smart Repair Ecosystem
                </span>
              </div>
            </>
          )}
        </Link>

        {/* Desktop Nav — only visible when authenticated */}
        <nav className="hidden md:flex items-center gap-1">
          {user &&
            navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" || item.href === "/partner" || item.href === "/admin"
                ? pathname === item.href
                : pathname.startsWith(item.href);

            const activeClass =
              activePortal === "PARTNER"
                ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                : activePortal === "ADMIN"
                ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30";

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? activeClass
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
                {activePortal === "ADMIN" &&
                  item.href === "/admin" &&
                  pendingMitraCount > 0 && (
                    <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                      <Bell className="h-2.5 w-2.5" />
                      {pendingMitraCount}
                    </span>
                  )}
              </Link>
            );
          })}
        </nav>

        {/* Auth / Profile Area */}
        <div className="hidden md:flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href={profileHref}
                className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs hover:border-slate-700 transition"
              >
                <User className="h-3.5 w-3.5 text-emerald-400" />
                <div className="text-left">
                  <div className="font-bold text-white leading-tight">
                    {partner ? partner.shopName : user.name}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {partner
                      ? partner.curationStatus === "APPROVED"
                        ? partner.isPro
                          ? "Mitra PRO Terverifikasi"
                          : "Mitra Terverifikasi"
                        : partner.curationStatus === "REJECTED"
                        ? "Perlu Revisi Berkas"
                        : "Menunggu Kurasi Admin"
                      : user.email}
                  </div>
                </div>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Keluar"
                className="rounded-xl border border-slate-800 bg-slate-900/80 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <Link
                href={loginHref}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
              >
                Masuk
              </Link>
              <Link
                href={registerHref}
                className={`rounded-xl px-4 py-2 text-xs font-bold text-slate-950 transition ${
                  activePortal === "PARTNER"
                    ? "bg-sky-400 hover:bg-sky-300"
                    : activePortal === "ADMIN"
                    ? "bg-amber-400 hover:bg-amber-300"
                    : "bg-emerald-500 hover:bg-emerald-400"
                }`}
              >
                {activePortal === "PARTNER"
                  ? "Daftar Jadi Mitra"
                  : activePortal === "ADMIN"
                  ? "Daftar Admin"
                  : "Daftar Akun"}
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          onClick={() => setOpen(!open)}
          className="md:hidden rounded-lg border border-slate-800 p-2 text-slate-300 hover:bg-slate-800"
          aria-label="Toggle Menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Nav */}
      {open && (
        <div className="md:hidden border-t border-slate-800 bg-[#080f1e] px-4 py-3 space-y-1.5">
          {user &&
            navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800/70"
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}

          <div className="border-t border-slate-800 pt-2 flex items-center gap-2">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  handleLogout();
                }}
                className="w-full rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300"
              >
                Keluar ({user.name})
              </button>
            ) : (
              <>
                <Link
                  href={loginHref}
                  onClick={() => setOpen(false)}
                  className="flex-1 text-center rounded-xl border border-slate-700 py-2 text-xs font-semibold text-white"
                >
                  Masuk
                </Link>
                <Link
                  href={registerHref}
                  onClick={() => setOpen(false)}
                  className="flex-1 text-center rounded-xl bg-emerald-500 py-2 text-xs font-bold text-slate-950"
                >
                  Daftar
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
