"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";

export function AppSplash() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);

  const envPortal = process.env.NEXT_PUBLIC_FIXHUB_PORTAL;
  const portal =
    envPortal === "PARTNER" || envPortal === "ADMIN" || envPortal === "CUSTOMER"
      ? envPortal
      : pathname.startsWith("/partner") || pathname.startsWith("/spareparts")
      ? "PARTNER"
      : pathname.startsWith("/admin")
      ? "ADMIN"
      : "CUSTOMER";

  useEffect(() => {
    const key = `fixhub_splash_${portal}`;
    if (typeof window !== "undefined" && sessionStorage.getItem(key)) {
      const t = setTimeout(() => setVisible(false), 0);
      return () => clearTimeout(t);
    }

    const fadeTimer = setTimeout(() => setFading(true), 1000);
    const hideTimer = setTimeout(() => {
      setVisible(false);
      try {
        sessionStorage.setItem(key, "1");
      } catch {
        // ignore storage errors
      }
    }, 1350);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [portal]);

  if (!visible) return null;

  const meta =
    portal === "PARTNER"
      ? {
          logo: "/icons/partner-192.png",
          title: "FixHub Mitra",
          subtitle: "Partner & B2B Workspace",
          glow: "from-emerald-500/30 via-teal-500/15 to-transparent",
          bar: "from-emerald-400 to-teal-300",
          ring: "border-emerald-400/35",
          badge: "text-emerald-300",
        }
      : portal === "ADMIN"
      ? {
          logo: "/icons/admin-192.png",
          title: "FixHub Admin",
          subtitle: "Curation, Escrow & Governance",
          glow: "from-amber-500/30 via-orange-500/15 to-transparent",
          bar: "from-amber-400 to-orange-400",
          ring: "border-amber-400/35",
          badge: "text-amber-300",
        }
      : {
          logo: "/icons/customer-192.png",
          title: "FixHub",
          subtitle: "Smart Repair Ecosystem",
          glow: "from-blue-500/30 via-cyan-500/15 to-transparent",
          bar: "from-blue-400 via-cyan-400 to-emerald-400",
          ring: "border-blue-400/35",
          badge: "text-sky-300",
        };

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#060b16] transition-opacity duration-350 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div
        className={`pointer-events-none absolute h-80 w-80 rounded-full bg-radial ${meta.glow} blur-3xl`}
      />

      <div className="relative flex flex-col items-center gap-5 px-6 text-center animate-fade-up">
        <div
          className={`relative flex h-24 w-24 items-center justify-center rounded-3xl border ${meta.ring} bg-slate-900/80 p-1.5 shadow-2xl animate-float-slow`}
        >
          <Image
            src={meta.logo}
            alt={meta.title}
            width={88}
            height={88}
            priority
            className="h-full w-full rounded-2xl object-cover"
          />
        </div>

        <div className="space-y-1">
          <h2 className="text-2xl font-extrabold tracking-tight text-white">
            {meta.title}
          </h2>
          <p className={`text-xs font-medium uppercase tracking-[0.2em] ${meta.badge}`}>
            {meta.subtitle}
          </p>
        </div>

        <div className="mt-2 w-48 space-y-2">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${meta.bar} animate-splash-progress`}
            />
          </div>
          <p className="text-[11px] text-slate-400">Menyiapkan ruang kerja aman...</p>
        </div>
      </div>
    </div>
  );
}
