"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { UserPlus, Loader2, AlertTriangle } from "lucide-react";

export default function AdminRegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("Partner Curator & Escrow Supervisor");
  const [inviteCode, setInviteCode] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portal: "ADMIN",
          name,
          email,
          phone,
          jobTitle,
          inviteCode,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mendaftar Admin.");
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-14">
      <div className="rounded-2xl border border-amber-500/30 bg-slate-900/80 p-7 space-y-6">
        <div className="text-center space-y-2">
          <Image
            src="/icons/logo-admin.jpg"
            alt="FixHub Admin Logo"
            width={64}
            height={64}
            className="mx-auto h-16 w-16 rounded-2xl object-cover shadow-lg shadow-amber-500/20"
          />
          <h1 className="text-2xl font-bold text-white">Registrasi FixHub Admin</h1>
          <p className="text-xs text-slate-400">
            Khusus tim operasional &amp; kurator mitra FixHub (memerlukan Kode Otorisasi).
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Jabatan / Divisi</label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Email Admin *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">No. Telepon</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center justify-between text-xs text-slate-300 mb-1">
              <span>Kode Otorisasi Admin *</span>
              <button
                type="button"
                onClick={() => setInviteCode("FIXHUB-ADMIN-2026")}
                className="text-[10px] font-bold text-amber-400 hover:underline"
              >
                Isi Kode Demo (FIXHUB-ADMIN-2026)
              </button>
            </label>
            <input
              type="text"
              required
              placeholder="FIXHUB-ADMIN-2026"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              className="w-full rounded-xl border border-amber-500/40 bg-slate-950 px-3.5 py-2 font-mono text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">
              Kata Sandi (Minimal 6 Karakter) *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50 transition"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            Daftarkan Akun Admin
          </button>
        </form>

        <p className="text-center text-xs text-slate-400">
          Sudah punya akun Admin?{" "}
          <Link href="/admin/login" className="font-semibold text-amber-400 hover:underline">
            Masuk di Sini
          </Link>
        </p>
      </div>
    </div>
  );
}
