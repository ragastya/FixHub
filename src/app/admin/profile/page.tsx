"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, Save, Loader2, CheckCircle2, LogOut } from "lucide-react";

export default function AdminProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    phone: string | null;
    jobTitle: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/auth/session?portal=ADMIN").then((r) => r.json());
    if (res.user) {
      setUser(res.user);
      setName(res.user.name || "");
      setPhone(res.user.phone || "");
      setJobTitle(res.user.jobTitle || "");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    try {
      const res = await fetch("/api/auth/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portal: "ADMIN",
          name,
          phone,
          jobTitle,
          newPassword: newPassword || undefined,
        }),
      });
      if (res.ok) {
        setNewPassword("");
        setSavedMsg("Profil Admin berhasil disimpan!");
        await load();
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ portal: "ADMIN" }),
    });
    router.push("/admin/login");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-400">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-amber-400 mb-2" />
        Memuat profil Admin...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <Lock className="mx-auto h-12 w-12 text-amber-400" />
        <h1 className="text-xl font-bold text-white">Akses Khusus FixHub Admin</h1>
        <Link
          href="/admin/login"
          className="inline-block rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950"
        >
          Masuk FixHub Admin
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
            FixHub Admin Profile
          </span>
          <h1 className="text-2xl font-bold text-white">{user.name}</h1>
          <p className="text-xs text-slate-400">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300"
        >
          <LogOut className="h-4 w-4" /> Keluar
        </button>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {savedMsg}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
      >
        <div>
          <label className="block text-xs text-slate-300 mb-1">Nama Admin</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-300 mb-1">Jabatan / Peran Tata Kelola</label>
          <input
            type="text"
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-300 mb-1">No. Kontak Internal</label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-300 mb-1">
            Kata Sandi Baru (Opsional)
          </label>
          <input
            type="password"
            placeholder="Minimal 6 karakter"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
        >
          <Save className="h-4 w-4" /> Simpan Profil Admin
        </button>
      </form>
    </div>
  );
}
