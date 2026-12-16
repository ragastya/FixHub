"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { LogIn, Loader2, AlertTriangle, Lock, Eye, EyeOff, ShieldCheck, Cpu, Wallet } from "lucide-react";

function CustomerLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const required = searchParams.get("required") === "1";
  const nextPath = searchParams.get("next");
  const safeNext = nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/profile";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portal: "CUSTOMER", email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal masuk.");
      router.replace(safeNext);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative overflow-hidden px-4 py-12 sm:py-16">
      <div className="pointer-events-none absolute left-1/2 top-8 -translate-x-1/2 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />
      <div className="relative mx-auto max-w-md glass-card rounded-3xl border border-slate-700/70 p-7 sm:p-8 space-y-6 animate-fade-up">
        <div className="text-center space-y-2">
          <Image
            src="/icons/logo-customer.jpg"
            alt="FixHub Logo"
            width={64}
            height={64}
            className="mx-auto h-16 w-16 rounded-2xl object-cover shadow-lg shadow-blue-500/20"
          />
          <h1 className="text-2xl font-bold text-white">Masuk ke FixHub</h1>
          <p className="text-xs text-slate-400">
            Portal Pelanggan — Booking Servis, Pantau Digital Seal &amp; E-Warranty
          </p>
        </div>

        {process.env.NEXT_PUBLIC_FIXHUB_PORTAL !== "CUSTOMER" && (
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 p-1 text-xs">
            <span className="rounded-lg bg-emerald-500/20 border border-emerald-500/40 py-1.5 text-center font-semibold text-emerald-300">
              Pelanggan
            </span>
            <Link
              href="/partner/login"
              className="rounded-lg py-1.5 text-center font-medium text-slate-400 hover:bg-slate-800/70 hover:text-sky-300 transition"
            >
              Mitra Bengkel
            </Link>
            <Link
              href="/admin/login"
              className="rounded-lg py-1.5 text-center font-medium text-slate-400 hover:bg-slate-800/70 hover:text-amber-300 transition"
            >
              Admin
            </Link>
          </div>
        )}

        {required && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            <Lock className="h-4 w-4 shrink-0 text-amber-400" />
            Anda harus memiliki akun dan masuk (login) terlebih dahulu untuk menggunakan fitur FixHub.
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Email Pelanggan
            </label>
            <input
              type="email"
              required
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Kata Sandi
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 pr-10 text-sm text-white transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Sembunyikan sandi" : "Lihat sandi"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-emerald-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/25 hover:brightness-110 active:scale-[0.99] disabled:opacity-50 transition"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            Masuk Pelanggan
          </button>
        </form>

        <div className="grid grid-cols-3 gap-2 pt-1 text-[10px] text-slate-400">
          <div className="flex items-center justify-center gap-1 rounded-lg border border-slate-800/80 bg-slate-950/60 py-1.5">
            <Cpu className="h-3 w-3 text-sky-400" />
            AI Diagnosa
          </div>
          <div className="flex items-center justify-center gap-1 rounded-lg border border-slate-800/80 bg-slate-950/60 py-1.5">
            <ShieldCheck className="h-3 w-3 text-emerald-400" />
            Digital Seal
          </div>
          <div className="flex items-center justify-center gap-1 rounded-lg border border-slate-800/80 bg-slate-950/60 py-1.5">
            <Wallet className="h-3 w-3 text-amber-400" />
            Escrow Aman
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs space-y-2">
          <div className="font-semibold text-slate-300">Akun Demo Cepat:</div>
          <button
            type="button"
            onClick={() => {
              setEmail("nadia.putri@jgu.ac.id");
              setPassword("123456");
            }}
            className="w-full rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-left text-[11px] text-emerald-300 hover:bg-emerald-500/20"
          >
            Isi Demo Pelanggan: <strong>nadia.putri@jgu.ac.id</strong> (Sandi: 123456)
          </button>
        </div>

        <p className="text-center text-xs text-slate-400">
          Belum punya akun pelanggan?{" "}
          <Link href="/register" className="font-semibold text-emerald-400 hover:underline">
            Daftar Sekarang
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={null}>
      <CustomerLoginForm />
    </Suspense>
  );
}
