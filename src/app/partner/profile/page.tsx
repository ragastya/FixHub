"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Wrench,
  Save,
  Loader2,
  CheckCircle2,
  LogOut,
  Clock,
  AlertTriangle,
  ShieldCheck,
} from "lucide-react";

interface PartnerSessionData {
  user: {
    name: string;
    email: string;
    phone: string | null;
    address: string | null;
  } | null;
  partner: {
    id: string;
    shopName: string;
    city: string;
    district: string;
    address: string;
    phone: string;
    specialty: string;
    rating: number;
    reviewCount: number;
    isPro: boolean;
    curationStatus: string;
    curationNote: string | null;
    nikKtp: string | null;
    nibNumber: string | null;
    experienceYears: number;
    certifications: string | null;
    toolsChecklist: string[];
    bankName: string | null;
    bankAccountNumber: string | null;
    bankAccountHolder: string | null;
  } | null;
}

export default function PartnerProfilePage() {
  const router = useRouter();
  const [data, setData] = useState<PartnerSessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const [name, setName] = useState("");
  const [shopName, setShopName] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [certifications, setCertifications] = useState("");
  const [bankName, setBankName] = useState("BCA");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountHolder, setBankAccountHolder] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const load = useCallback(async () => {
    const res: PartnerSessionData = await fetch(
      "/api/auth/session?portal=PARTNER"
    ).then((r) => r.json());
    setData(res);
    if (res.user && res.partner) {
      setName(res.user.name);
      setShopName(res.partner.shopName);
      setCity(res.partner.city);
      setDistrict(res.partner.district);
      setAddress(res.partner.address);
      setPhone(res.partner.phone);
      setSpecialty(res.partner.specialty);
      setCertifications(res.partner.certifications || "");
      setBankName(res.partner.bankName || "BCA");
      setBankAccountNumber(res.partner.bankAccountNumber || "");
      setBankAccountHolder(res.partner.bankAccountHolder || res.user.name);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  async function handleSave(e: React.FormEvent, resubmitCuration = false) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    try {
      const res = await fetch("/api/auth/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portal: "PARTNER",
          name,
          shopName,
          city,
          district,
          address,
          phone,
          specialty,
          certifications,
          bankName,
          bankAccountNumber,
          bankAccountHolder,
          newPassword: newPassword || undefined,
          resubmitCuration,
        }),
      });
      if (res.ok) {
        setNewPassword("");
        setSavedMsg(
          resubmitCuration
            ? "Berkas profil diperbarui & diajukan ulang ke antrean Kurasi Admin!"
            : "Profil Bengkel & Rekening Pencairan berhasil disimpan!"
        );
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
      body: JSON.stringify({ portal: "PARTNER" }),
    });
    router.push("/partner/login");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-400">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-sky-400 mb-2" />
        Memuat profil bengkel mitra...
      </div>
    );
  }

  if (!data?.user || !data?.partner) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <Wrench className="mx-auto h-12 w-12 text-sky-400" />
        <h1 className="text-xl font-bold text-white">Silakan Masuk ke FixHub Mitra</h1>
        <div className="flex justify-center gap-3">
          <Link
            href="/partner/login"
            className="rounded-xl bg-sky-400 px-5 py-2.5 text-xs font-bold text-slate-950"
          >
            Masuk Mitra
          </Link>
          <Link
            href="/partner/register"
            className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white"
          >
            Daftar Mitra Baru
          </Link>
        </div>
      </div>
    );
  }

  const { partner, user } = data;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
            Profil Bengkel FixHub Mitra
          </span>
          <h1 className="text-3xl font-bold text-white">{partner.shopName}</h1>
          <p className="text-xs text-slate-400">
            {user.email} • Rating ★ {partner.rating} ({partner.reviewCount} ulasan)
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300"
        >
          <LogOut className="h-4 w-4" /> Keluar Mitra
        </button>
      </div>

      {/* Curation Status Banner */}
      <div
        className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
          partner.curationStatus === "APPROVED"
            ? "border-emerald-500/40 bg-emerald-500/10"
            : partner.curationStatus === "REJECTED"
            ? "border-rose-500/40 bg-rose-500/10"
            : "border-amber-500/40 bg-amber-500/10"
        }`}
      >
        <div className="flex items-start gap-3 text-xs">
          {partner.curationStatus === "APPROVED" ? (
            <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          ) : partner.curationStatus === "REJECTED" ? (
            <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <Clock className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <div className="text-sm font-bold text-white">
              Status Kurasi Bengkel:{" "}
              {partner.curationStatus === "APPROVED"
                ? "TERVERIFIKASI & AKTIF MENERIMA ORDER"
                : partner.curationStatus === "REJECTED"
                ? "DITOLAK / PERLU REVISI BERKAS"
                : "MENUNGGU VERIFIKASI ADMIN FIXHUB"}
            </div>
            <div className="text-slate-300">
              NIK KTP: <span className="font-mono">{partner.nikKtp || "-"}</span> • NIB:{" "}
              <span className="font-mono">{partner.nibNumber || "-"}</span> • Pengalaman:{" "}
              {partner.experienceYears} Tahun
            </div>
            {partner.curationNote && (
              <div className="text-amber-200">Catatan Kurator Admin: &quot;{partner.curationNote}&quot;</div>
            )}
          </div>
        </div>

        {partner.curationStatus === "REJECTED" && (
          <button
            type="button"
            disabled={saving}
            onClick={(e) => handleSave(e, true)}
            className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
          >
            Simpan &amp; Ajukan Ulang Kurasi
          </button>
        )}
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {savedMsg}
        </div>
      )}

      <form
        onSubmit={(e) => handleSave(e, false)}
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5"
      >
        <h2 className="text-base font-bold text-white">
          Data Operasional Bengkel &amp; Rekening Cash Out Default
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Nama Pemilik / Teknisi Utama</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Nama Bengkel</label>
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Kota</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Kecamatan / Area</label>
            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">No. WhatsApp Bengkel</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Spesialisasi</label>
            <input
              type="text"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">Alamat Lengkap Bengkel</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">Sertifikasi &amp; Portofolio</label>
          <input
            type="text"
            value={certifications}
            onChange={(e) => setCertifications(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3 border-t border-slate-800 pt-4">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Bank / E-Wallet Cash Out</label>
            <select
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              <option value="BCA">Bank BCA</option>
              <option value="Mandiri">Bank Mandiri</option>
              <option value="BRI">Bank BRI</option>
              <option value="BNI">Bank BNI</option>
              <option value="GoPay">GoPay Mitra</option>
              <option value="DANA">DANA Bisnis</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Nomor Rekening</label>
            <input
              type="text"
              value={bankAccountNumber}
              onChange={(e) => setBankAccountNumber(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Nama Pemilik Rekening</label>
            <input
              type="text"
              value={bankAccountHolder}
              onChange={(e) => setBankAccountHolder(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">
            Ganti Kata Sandi Baru (Opsional)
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
          className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-300"
        >
          <Save className="h-4 w-4" /> Simpan Profil Bengkel
        </button>
      </form>
    </div>
  );
}
