"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  User,
  Save,
  Loader2,
  CheckCircle2,
  LogOut,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { ORDER_STATUS_META, formatIDR } from "@/lib/format";

interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
}

interface OrderRow {
  id: string;
  trackingCode: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string;
  deviceBrand: string;
  deviceModel: string;
  status: string;
  finalQuote: number | null;
  estimatedMin: number;
  warrantyCode: string | null;
  partner: { shopName: string };
}

export default function CustomerProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [myOrders, setMyOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const loadProfile = useCallback(async () => {
    const [sRes, oRes] = await Promise.all([
      fetch("/api/auth/session?portal=CUSTOMER").then((r) => r.json()),
      fetch("/api/orders").then((r) => r.json()),
    ]);
    if (!sRes.user) {
      setLoading(false);
      return;
    }
    const u: UserProfile = sRes.user;
    setUser(u);
    setName(u.name);
    setPhone(u.phone || "");
    setAddress(u.address || "");

    const allOrders: OrderRow[] = oRes.orders || [];
    const matched = allOrders.filter(
      (o) =>
        (o.customerEmail && o.customerEmail.toLowerCase() === u.email.toLowerCase()) ||
        o.customerName.toLowerCase() === u.name.toLowerCase() ||
        (u.phone && o.customerPhone === u.phone)
    );
    setMyOrders(matched);
    setLoading(false);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadProfile());
  }, [loadProfile]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    try {
      const res = await fetch("/api/auth/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portal: "CUSTOMER",
          name,
          phone,
          address,
          newPassword: newPassword || undefined,
        }),
      });
      if (res.ok) {
        setNewPassword("");
        setSavedMsg("Profil pelanggan berhasil diperbarui!");
        await loadProfile();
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
      body: JSON.stringify({ portal: "CUSTOMER" }),
    });
    router.push("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-400">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-emerald-400 mb-2" />
        Memuat profil pelanggan...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <User className="mx-auto h-12 w-12 text-slate-600" />
        <h1 className="text-xl font-bold text-white">Anda Belum Masuk ke FixHub</h1>
        <p className="text-xs text-slate-400">
          Silakan masuk atau daftar akun pelanggan untuk melihat profil, alamat tersimpan, dan daftar servis Anda.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            href="/login"
            className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            Masuk Pelanggan
          </Link>
          <Link
            href="/register"
            className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Daftar Baru
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Akun Pelanggan FixHub
          </span>
          <h1 className="mt-2 text-3xl font-bold text-white">Profil Saya</h1>
          <p className="text-xs text-slate-400">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
        >
          <LogOut className="h-4 w-4" /> Keluar Akun
        </button>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {savedMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="lg:col-span-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-white">Pengaturan Data Diri &amp; Alamat</h2>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Nama Lengkap</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">No. WhatsApp / HP</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">
              Alamat Rumah Default (Otomatis terisi saat Booking)
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">
              Ganti Kata Sandi Baru (Kosongkan jika tidak diubah)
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
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            Simpan Perubahan Profil
          </button>
        </form>

        <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">
              Riwayat Servis &amp; E-Warranty Saya ({myOrders.length})
            </h2>
            <Link
              href="/diagnose"
              className="text-xs font-semibold text-emerald-400 hover:underline"
            >
              + Booking Servis Baru
            </Link>
          </div>

          {myOrders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
              Belum ada riwayat pesanan servis atas nama akun ini.
            </div>
          ) : (
            <div className="space-y-3">
              {myOrders.map((o) => {
                const st = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.DIAGNOSED;
                return (
                  <Link
                    key={o.id}
                    href={`/track/${o.trackingCode}`}
                    className="block rounded-xl border border-slate-800 bg-slate-950/70 p-4 hover:border-emerald-500/40 transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-emerald-400">
                        {o.trackingCode}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] ${st.badgeClass}`}>
                        {st.label}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-semibold text-white">
                      {o.deviceBrand} {o.deviceModel}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
                      <span>{o.partner.shopName}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-white">
                        {formatIDR(o.finalQuote || o.estimatedMin)}
                        <ArrowRight className="h-3.5 w-3.5 text-emerald-400" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
