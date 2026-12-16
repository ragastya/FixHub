"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { LogIn, Loader2, AlertTriangle, Eye, EyeOff, ShieldCheck, Wallet, UserCheck } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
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
        body: JSON.stringify({ portal: "ADMIN", email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal masuk Admin.");
      router.replace("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative overflow-hidden px-4 py-12 sm:py-16">
      <div className="pointer-events-none absolute left-1/2 top-8 -translate-x-1/2 h-72 w-72 rounded-full bg-amber-500/20 blur-3xl" />
      <div className="relative mx-auto max-w-md glass-card rounded-3xl border border-amber-500/30 p-7 sm:p-8 space-y-6 animate-fade-up">
        <div className="text-center space-y-2">
          <Image
            src="/icons/logo-admin.jpg"
            alt="FixHub Admin Logo"
            width={64}
            height={64}
            className="mx-auto h-16 w-16 rounded-2xl object-cover shadow-lg shadow-amber-500/20"
          />
          <h1 className="text-2xl font-bold text-white">
            Masuk ke FixHub <span className="text-amber-400">Admin</span>
          </h1>
          <p className="text-xs text-slate-400">
            Portal Tata Kelola, Kurasi Pendaftar Mitra &amp; Buku Besar Escrow
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Email Admin
            </label>
            <input
              type="email"
              required
              placeholder="admin@fixhub.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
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
                className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 pr-10 text-sm text-white transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 focus:outline-none"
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
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-110 active:scale-[0.99] disabled:opacity-50 transition"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            Masuk FixHub Admin
          </button>
        </form>

        <div className="grid grid-cols-3 gap-2 pt-1 text-[10px] text-slate-400">
          <div className="flex items-center justify-center gap-1 rounded-lg border border-slate-800/80 bg-slate-950/60 py-1.5">
            <UserCheck className="h-3 w-3 text-amber-400" />
            Kurasi Mitra
          </div>
          <div className="flex items-center justify-center gap-1 rounded-lg border border-slate-800/80 bg-slate-950/60 py-1.5">
            <Wallet className="h-3 w-3 text-emerald-400" />
            Escrow Ledger
          </div>
          <div className="flex items-center justify-center gap-1 rounded-lg border border-slate-800/80 bg-slate-950/60 py-1.5">
            <ShieldCheck className="h-3 w-3 text-sky-400" />
            Audit Aman
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs space-y-2">
          <div className="font-semibold text-slate-300">Akun Demo Admin:</div>
          <button
            type="button"
            onClick={() => {
              setEmail("admin@fixhub.id");
              setPassword("admin123");
            }}
            className="w-full rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-left text-[11px] text-amber-300 hover:bg-amber-500/20"
          >
            Isi Demo Admin: <strong>admin@fixhub.id</strong> (Sandi: admin123)
          </button>
        </div>

        <p className="text-center text-xs text-slate-400">
          Tambah akun kurator/admin baru?{" "}
          <Link href="/admin/register" className="font-semibold text-amber-400 hover:underline">
            Daftar Admin Baru
          </Link>
        </p>
      </div>
    </div>
  );
}
