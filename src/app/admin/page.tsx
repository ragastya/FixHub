"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Wallet,
  ShieldCheck,
  Award,
  Package,
  CheckCircle2,
  Loader2,
  Calculator,
  Bell,
  Lock,
  XCircle,
  FileCheck2,
  Wrench,
  CreditCard,
} from "lucide-react";
import {
  formatIDR,
  ORDER_STATUS_META,
  calculateMitraQuote,
} from "@/lib/format";

interface PartnerWithCuration {
  id: string;
  shopName: string;
  name: string;
  city: string;
  district: string;
  address: string;
  phone: string;
  specialty: string;
  rating: number;
  verified: boolean;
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
}

interface AdminStats {
  kpis: {
    totalOrders: number;
    totalGmv: number;
    escrowHeld: number;
    commissionRevenue: number;
    totalPartnerDisbursed: number;
    b2bRevenue: number;
    b2bUnpaidReceivables?: number;
    proSaasMonthly: number;
    activeWarranties: number;
    verifiedPartners: number;
    pendingApplicantsCount: number;
  };
  orders: Array<{
    id: string;
    trackingCode: string;
    customerName: string;
    deviceBrand: string;
    deviceModel: string;
    status: string;
    escrowStatus: string;
    partCost: number;
    laborCost: number;
    returnShippingFee: number;
    platformFee: number;
    partnerPayout: number;
    finalQuote: number | null;
    estimatedMin: number;
    cancelledBy: string | null;
    cancelReason: string | null;
    cancelRequestedBy: string | null;
    cancelRequestReason: string | null;
    partner: { shopName: string };
  }>;
  partners: PartnerWithCuration[];
}

export default function AdminDashboardPage() {
  const [adminUser, setAdminUser] = useState<{ name: string; email: string } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [data, setData] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [settlingCode, setSettlingCode] = useState<string | null>(null);
  const [curationNotes, setCurationNotes] = useState<Record<string, string>>({});
  const [curatingId, setCuratingId] = useState<string | null>(null);

  async function fetchStats() {
    const sess = await fetch("/api/auth/session?portal=ADMIN").then((r) => r.json());
    setAuthChecked(true);
    if (!sess?.user) {
      setAdminUser(null);
      setLoading(false);
      return;
    }
    setAdminUser(sess.user);
    const res = await fetch("/api/admin/stats");
    const json = await res.json();
    setData(json);
    setLoading(false);
  }

  useEffect(() => {
    void Promise.resolve().then(() => fetchStats());
  }, []);

  async function togglePartnerFlag(id: string, field: "verified" | "isPro", current: boolean) {
    await fetch("/api/partners", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, [field]: !current }),
    });
    await fetchStats();
  }

  async function handleCurationDecision(
    partnerId: string,
    decision: "APPROVE" | "REJECT"
  ) {
    setCuratingId(partnerId);
    try {
      await fetch("/api/partners", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: partnerId,
          curationAction: decision,
          curationNote: curationNotes[partnerId] || undefined,
        }),
      });
      await fetchStats();
    } finally {
      setCuratingId(null);
    }
  }

  async function handleAdminSettle(trackingCode: string) {
    setSettlingCode(trackingCode);
    try {
      await fetch(`/api/orders/${trackingCode}/escrow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RELEASE", actor: "ADMIN" }),
      });
      await fetchStats();
    } finally {
      setSettlingCode(null);
    }
  }

  async function handleAdminApproveCancel(trackingCode: string) {
    setSettlingCode(trackingCode);
    try {
      await fetch(`/api/orders/${trackingCode}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "APPROVE_CANCEL_REQUEST",
          actor: "ADMIN",
          b2bChoice: "RETURN_TO_HUB",
        }),
      });
      await fetchStats();
    } finally {
      setSettlingCode(null);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center text-slate-400">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-amber-400 mb-2" />
        Memuat portal FixHub Admin...
      </div>
    );
  }

  if (authChecked && !adminUser) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20">
          <Lock className="h-7 w-7 stroke-[2.4]" />
        </div>
        <h1 className="text-2xl font-bold text-white">
          Web Khusus FixHub <span className="text-amber-400">Admin</span>
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          Silakan masuk dengan akun Admin untuk mengakses Notifikasi &amp; Kurasi Pendaftar Mitra Baru, Rekonsiliasi Escrow, serta Tata Kelola Ekosistem.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/admin/login"
            className="rounded-xl bg-amber-400 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300 transition"
          >
            Masuk FixHub Admin
          </Link>
          <Link
            href="/admin/register"
            className="rounded-xl border border-slate-700 bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition"
          >
            Daftar Akun Admin
          </Link>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { kpis } = data;
  const pendingApplicants = data.partners.filter(
    (p) => p.curationStatus === "PENDING"
  );
  const activePartners = data.partners.filter(
    (p) => p.curationStatus !== "PENDING"
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <BarChart3 className="h-3.5 w-3.5" />
            FixHub Admin • Governance, Curation &amp; Escrow
          </div>
          <h1 className="mt-2 text-3xl font-bold text-white">
            Dashboard Tata Kelola &amp; Kurasi Mitra
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Selamat bertugas, <strong className="text-white">{adminUser?.name}</strong>. Pantau pendaftar baru FixHub Mitra dan rekonsiliasi dana Escrow.
          </p>
        </div>

        <Link
          href="/admin/profile"
          className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50"
        >
          Pengaturan Profil Admin
        </Link>
      </div>

      {/* NOTIFICATION BANNER FOR NEW PARTNER APPLICANTS */}
      {pendingApplicants.length > 0 && (
        <div className="rounded-2xl border border-rose-500/50 bg-gradient-to-r from-rose-500/15 via-amber-500/10 to-slate-900 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative rounded-xl bg-rose-500/20 p-2.5 text-rose-300">
                <Bell className="h-5 w-5" />
                <span className="absolute -right-1 -top-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500" />
                </span>
              </div>
              <div>
                <h2 className="text-base font-bold text-white">
                  Notifikasi Pendaftar Baru FixHub Mitra! ({pendingApplicants.length} Menunggu Kurasi)
                </h2>
                <p className="text-xs text-slate-300">
                  Periksa kesesuaian NIK KTP, NIB, pengalaman, kelengkapan alat kerja bengkel, dan rekening pencairan sebelum mengaktifkan mitra.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {pendingApplicants.map((app) => (
              <div
                key={app.id}
                className="rounded-2xl border border-slate-800 bg-slate-950/90 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      MENUNGGU KURASI
                    </span>
                    <h3 className="mt-1.5 text-base font-bold text-white">
                      {app.shopName}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Pemilik: <strong className="text-slate-200">{app.name}</strong> •{" "}
                      {app.phone}
                    </p>
                    <p className="text-xs text-slate-400">
                      Alamat: {app.address}, {app.district}, {app.city}
                    </p>
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                      <FileCheck2 className="h-3.5 w-3.5" />
                      Identitas KYC &amp; Keahlian
                    </div>
                    <div className="text-slate-300">
                      NIK: <span className="font-mono text-white">{app.nikKtp || "-"}</span>
                    </div>
                    <div className="text-slate-300">
                      NIB: <span className="font-mono text-white">{app.nibNumber || "Mandiri"}</span>
                    </div>
                    <div className="text-slate-300">
                      Pengalaman: <strong>{app.experienceYears} Tahun</strong> ({app.specialty})
                    </div>
                    <div className="text-slate-400 text-[11px]">
                      Sertifikat: {app.certifications || "-"}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-semibold text-sky-300">
                      <Wrench className="h-3.5 w-3.5" />
                      Audit Alat ({app.toolsChecklist.length}) &amp; Rekening
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {app.toolsChecklist.map((t) => (
                        <span
                          key={t}
                          className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                        >
                          ✓ {t.split("(")[0].trim()}
                        </span>
                      ))}
                    </div>
                    <div className="pt-1 text-[11px] text-violet-300 flex items-center gap-1">
                      <CreditCard className="h-3 w-3 shrink-0" />
                      {app.bankName} {app.bankAccountNumber} a.n. {app.bankAccountHolder}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  <input
                    type="text"
                    placeholder="Catatan kurator (misal: Berkas lengkap & alat sesuai SOP / Alasan penolakan)..."
                    value={curationNotes[app.id] || ""}
                    onChange={(e) =>
                      setCurationNotes((prev) => ({
                        ...prev,
                        [app.id]: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
                  />

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={curatingId === app.id}
                      onClick={() => handleCurationDecision(app.id, "APPROVE")}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Lolos Kurasi &amp; Aktifkan Mitra
                    </button>
                    <button
                      type="button"
                      disabled={curatingId === app.id}
                      onClick={() => handleCurationDecision(app.id, "REJECT")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 transition"
                    >
                      <XCircle className="h-4 w-4" />
                      Tolak / Revisi
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Tagihan Pelanggan ({kpis.totalOrders})</span>
            <Wallet className="h-4 w-4 text-white" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {formatIDR(kpis.totalGmv)}
          </div>
          <div className="mt-1 text-[11px] text-amber-300">
            Ditahan di Escrow: {formatIDR(kpis.escrowHeld)}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Sudah Cair ke Mitra (Bersih)</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">
            {formatIDR(kpis.totalPartnerDisbursed)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Setelah potong tagihan sparepart B2B
          </div>
        </div>

        <div className="rounded-2xl border border-sky-500/30 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Pendapatan Admin FixHub (+12%)</span>
            <ShieldCheck className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-sky-300">
            {formatIDR(kpis.commissionRevenue)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Fee layanan otomatis 12%
          </div>
        </div>

        <div className="rounded-2xl border border-violet-500/30 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>B2B Sparepart &amp; PRO SaaS</span>
            <Package className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 text-xl font-bold text-violet-300">
            {formatIDR(kpis.b2bRevenue)}
          </div>
          <div className="mt-1 text-[11px] text-amber-300">
            Piutang B2B Mitra: {formatIDR(kpis.b2bUnpaidReceivables || 0)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400 flex items-center justify-between">
            <span>SaaS: {formatIDR(kpis.proSaasMonthly)}/bln</span>
            <span className="flex items-center gap-1 text-cyan-300">
              <Award className="h-3 w-3" /> {kpis.activeWarranties} Garansi
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">
              Buku Besar Transaksi (Hak Mitra + 12% Admin = Total Pelanggan)
            </h2>
            <Calculator className="h-4 w-4 text-amber-400" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="pb-2">Kode &amp; Unit</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2 text-right">Hak Mitra</th>
                  <th className="pb-2 text-right">+12% Admin</th>
                  <th className="pb-2 text-right">Total Pelanggan</th>
                  <th className="pb-2 text-right">Escrow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {data.orders.map((o) => {
                  const st = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.DIAGNOSED;
                  const calc = calculateMitraQuote({
                    partCost: o.partCost,
                    laborCost: o.laborCost,
                    returnShippingFee: o.returnShippingFee,
                    fallbackEstimateMin: o.estimatedMin,
                  });
                  const canAdminSettle =
                    o.status === "RETURN_SHIPPED" && o.escrowStatus === "HELD_IN_ESCROW";

                  return (
                    <tr key={o.id} className="hover:bg-slate-800/30">
                      <td className="py-3 pr-2">
                        <Link
                          href={`/track/${o.trackingCode}`}
                          className="font-mono font-semibold text-emerald-400 hover:underline"
                        >
                          {o.trackingCode}
                        </Link>
                        <div className="text-[11px] text-slate-400">
                          {o.deviceBrand} {o.deviceModel} • {o.partner.shopName}
                        </div>
                      </td>
                      <td className="py-3 pr-2">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] ${st.badgeClass}`}>
                          {st.label}
                        </span>
                        {o.status === "CANCELLED" && o.cancelReason && (
                          <div className="mt-1 text-[10px] text-rose-300">
                            Oleh {o.cancelledBy}: {o.cancelReason}
                          </div>
                        )}
                        {o.cancelRequestedBy === "CUSTOMER" && o.status !== "CANCELLED" && (
                          <div className="mt-1 text-[10px] text-amber-300 font-semibold">
                            ⚠ Pembeli minta batal
                          </div>
                        )}
                      </td>
                      <td className="py-3 text-right font-medium text-emerald-300">
                        {formatIDR(calc.mitraSubtotal)}
                      </td>
                      <td className="py-3 text-right font-medium text-sky-300">
                        + {formatIDR(calc.adminFee12Percent)}
                      </td>
                      <td className="py-3 text-right font-bold text-amber-300">
                        {formatIDR(calc.customerTotalPay)}
                      </td>
                      <td className="py-3 text-right">
                        {o.cancelRequestedBy === "CUSTOMER" && o.status !== "CANCELLED" ? (
                          <button
                            onClick={() => handleAdminApproveCancel(o.trackingCode)}
                            disabled={settlingCode === o.trackingCode}
                            className="rounded-lg bg-rose-500 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
                          >
                            {settlingCode === o.trackingCode ? "..." : "Setujui Batal"}
                          </button>
                        ) : canAdminSettle ? (
                          <button
                            onClick={() => handleAdminSettle(o.trackingCode)}
                            disabled={settlingCode === o.trackingCode}
                            className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                          >
                            {settlingCode === o.trackingCode ? "..." : "Cairkan SLA"}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            {o.escrowStatus === "RELEASED_TO_PARTNER"
                              ? "Sudah Cair"
                              : o.escrowStatus === "REFUNDED"
                              ? "Refunded"
                              : o.escrowStatus === "HELD_IN_ESCROW"
                              ? "Ditahan"
                              : "Belum Bayar"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
          <h2 className="text-base font-bold text-white">
            Daftar Mitra Terkurasi ({activePartners.length})
          </h2>
          <div className="space-y-3">
            {activePartners.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                    {p.shopName}
                    {p.verified && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                  </div>
                  <div className="text-xs text-slate-400">
                    {p.name} • {p.city} • ★ {p.rating}
                  </div>
                  {p.curationStatus === "REJECTED" && (
                    <span className="text-[10px] font-semibold text-rose-400">
                      Status: Ditolak Kurasi
                    </span>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5">
                  <button
                    onClick={() => togglePartnerFlag(p.id, "verified", p.verified)}
                    className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                      p.verified
                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {p.verified ? "Aktif" : "Nonaktif"}
                  </button>
                  <button
                    onClick={() => togglePartnerFlag(p.id, "isPro", p.isPro)}
                    className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                      p.isPro
                        ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {p.isPro ? "PRO" : "Reguler"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
