"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  Lock,
  Wallet,
  CheckCircle2,
  Clock,
  Award,
  ArrowLeft,
  Loader2,
  AlertTriangle,
  CreditCard,
  Truck,
  XCircle,
  Store,
  Star,
} from "lucide-react";
import {
  ORDER_STATUS_META,
  ESCROW_STATUS_META,
  calculateMitraQuote,
  formatIDR,
  formatDateTime,
} from "@/lib/format";
import { OrderChatBox } from "@/components/OrderChatBox";

interface ComponentSeal {
  id: string;
  componentType: string;
  brandSpec: string;
  serialNumber: string;
  conditionNote: string;
  sealHash: string;
  lockedAt: string;
}

interface TimelineEvent {
  id: string;
  status: string;
  title: string;
  description: string;
  actor: string;
  createdAt: string;
}

interface EscrowTx {
  id: string;
  type: string;
  amount: number;
  platformFee: number;
  partnerPayout: number;
  gateway: string;
  referenceId: string;
  createdAt: string;
}

interface OrderDetail {
  id: string;
  trackingCode: string;
  customerName: string;
  customerPhone: string;
  deviceType: string;
  deviceBrand: string;
  deviceModel: string;
  aiDiagnosis: string;
  aiConfidence: number;
  estimatedMin: number;
  estimatedMax: number;
  partCost: number;
  laborCost: number;
  returnShippingFee: number;
  damageReport: string | null;
  partsToReplace: string | null;
  finalQuote: number | null;
  pickupMethod: string;
  status: string;
  escrowStatus: string;
  paymentMethod: string | null;
  platformFee: number;
  partnerPayout: number;
  warrantyDays: number;
  warrantyCode: string | null;
  warrantyExpiresAt: string | null;
  warrantyClaimed: boolean;
  warrantyClaimNote: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
  cancelRequestedBy: string | null;
  cancelRequestReason: string | null;
  cancelReturnMethod: string | null;
  cancelReturnFee: number;
  cancelReturnPaid: boolean;
  cancelReturnStatus: string | null;
  cancelReturnCourier: string | null;
  customerRating: number | null;
  customerReview: string | null;
  partner: {
    shopName: string;
    name: string;
    address: string;
    district: string;
    city: string;
    phone: string;
    rating?: number;
  };
  componentSeals: ComponentSeal[];
  timelineEvents: TimelineEvent[];
  escrowTransactions: EscrowTx[];
}

const PROGRESS_STEPS = [
  { key: "DIAGNOSED", short: "Pesanan" },
  { key: "PICKED_UP", short: "Di Bengkel" },
  { key: "DIGITAL_SEAL_LOCKED", short: "Cek & Seal" },
  { key: "WAITING_QUOTE_APPROVAL", short: "Invoice" },
  { key: "IN_REPAIR", short: "Pengerjaan" },
  { key: "QUALITY_CONTROL", short: "Pengetesan" },
  { key: "RETURN_SHIPPED", short: "Pengembalian" },
  { key: "COMPLETED", short: "Selesai" },
];

const QUICK_CANCEL_REASONS = [
  "Biaya perbaikan / sparepart di luar budget",
  "Ingin menunda perbaikan / beli unit baru",
  "Waktu pengerjaan terlalu lama",
  "Salah membuat pesanan",
];

function OrderTrackerContent() {
  const params = useParams<{ code: string }>();
  const code = params.code;

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [gateway, setGateway] = useState("MIDTRANS_SNAP");
  const [claimNote, setClaimNote] = useState("");
  const [error, setError] = useState("");

  // Cancellation modal/panel state
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [cancelReason, setCancelReason] = useState(QUICK_CANCEL_REASONS[0]);
  const [cancelReturnMethod, setCancelReturnMethod] = useState<
    "PICKUP_AT_SHOP" | "SHIP_TO_HOME"
  >("PICKUP_AT_SHOP");

  // Partner rating state
  const [ratingValue, setRatingValue] = useState<number>(5);
  const [reviewText, setReviewText] = useState("");
  const [ratingSavedMsg, setRatingSavedMsg] = useState("");

  const fetchOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${code}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order tidak ditemukan.");
      setOrder(data.order);
      if (data.order?.customerRating) {
        setRatingValue(data.order.customerRating);
        setReviewText(data.order.customerReview || "");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat order.");
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    void Promise.resolve().then(() => fetchOrder());
  }, [fetchOrder]);

  async function handleEscrowAction(
    action: "APPROVE_AND_PAY" | "DEPOSIT" | "APPROVE_QUOTE" | "RELEASE" | "REFUND"
  ) {
    setActionLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/orders/${code}/escrow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, gateway, actor: "CUSTOMER" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memproses aksi.");
      await fetchOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCancelApi(payload: Record<string, unknown>) {
    setActionLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/orders/${code}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memproses pembatalan.");
      setShowCancelForm(false);
      await fetchOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleClaimWarranty(e: React.FormEvent) {
    e.preventDefault();
    if (!claimNote.trim()) return;
    setActionLoading(true);
    try {
      await fetch(`/api/orders/${code}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ claimWarranty: true, claimNote }),
      });
      setClaimNote("");
      await fetchOrder();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleSubmitRating(e: React.FormEvent) {
    e.preventDefault();
    setActionLoading(true);
    setRatingSavedMsg("");
    setError("");
    try {
      const res = await fetch(`/api/orders/${code}/rating`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: ratingValue,
          review: reviewText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim rating.");
      setRatingSavedMsg("Terima kasih! Rating & ulasan Anda untuk Mitra berhasil disimpan.");
      await fetchOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan rating.");
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 text-center text-slate-400">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-emerald-400 mb-3" />
        Memuat data order {code}...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <AlertTriangle className="mx-auto h-10 w-10 text-rose-400" />
        <h1 className="text-xl font-bold text-white">{error || "Order Tidak Ditemukan"}</h1>
        <Link
          href="/track"
          className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm text-white hover:bg-slate-700"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Pencarian
        </Link>
      </div>
    );
  }

  const statusMeta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.DIAGNOSED;
  const escrowMeta = ESCROW_STATUS_META[order.escrowStatus] || ESCROW_STATUS_META.UNPAID;
  const calc = calculateMitraQuote({
    partCost: order.partCost,
    laborCost: order.laborCost,
    returnShippingFee: order.returnShippingFee,
    fallbackEstimateMin: order.estimatedMin,
  });

  const unitAtShop = [
    "PICKED_UP",
    "DIGITAL_SEAL_LOCKED",
    "WAITING_QUOTE_APPROVAL",
    "IN_REPAIR",
  ].includes(order.status);

  const canCustomerCancelOrRequest = [
    "DIAGNOSED",
    "PICKED_UP",
    "DIGITAL_SEAL_LOCKED",
    "WAITING_QUOTE_APPROVAL",
    "IN_REPAIR",
  ].includes(order.status);

  const isMidRepairRequest =
    order.status === "IN_REPAIR" || order.escrowStatus === "HELD_IN_ESCROW";

  const estimatedReturnShipping =
    order.cancelReturnFee > 0
      ? order.cancelReturnFee
      : order.returnShippingFee > 0
      ? order.returnShippingFee
      : 20000;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/track"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-emerald-400 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Semua Order
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl sm:text-3xl font-bold text-white">
              {order.trackingCode}
            </h1>
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}>
              {statusMeta.label}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            {order.deviceBrand} {order.deviceModel} ({order.deviceType}) • Mitra:{" "}
            <span className="text-slate-200 font-medium">{order.partner.shopName}</span>
          </p>
        </div>

        <Link
          href="/partner"
          className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 hover:border-sky-500/50 hover:text-sky-300 transition"
        >
          Buka Portal Mitra Teknisi →
        </Link>
      </div>

      {/* 8-Step Visual Progress Bar */}
      {order.status !== "CANCELLED" && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 overflow-x-auto">
          <div className="grid grid-cols-8 min-w-[640px] gap-2">
            {PROGRESS_STEPS.map((st, idx) => {
              const stepNum = idx + 1;
              const passed = statusMeta.step >= stepNum;
              const current = statusMeta.step === stepNum;
              return (
                <div key={st.key} className="flex flex-col items-center text-center gap-1.5">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold border ${
                      current
                        ? "border-emerald-400 bg-emerald-500 text-slate-950 ring-4 ring-emerald-500/20"
                        : passed
                        ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
                        : "border-slate-800 bg-slate-950 text-slate-500"
                    }`}
                  >
                    {stepNum}
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      current
                        ? "text-emerald-300 font-semibold"
                        : passed
                        ? "text-slate-300"
                        : "text-slate-500"
                    }`}
                  >
                    {st.short}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Digital Seal + Timeline */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/70 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-emerald-500/15 p-2 text-emerald-400">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">
                    Digital Component Seal (Read-Only)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Bukti serial number komponen asli yang tetap berlaku meski servis dibatalkan.
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                Anti-Kanibalisme
              </span>
            </div>

            {order.componentSeals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-5 text-center text-xs text-slate-400">
                Teknisi belum mengunci Digital Seal komponen. Segel akan muncul otomatis setelah unit dibuka di bengkel.
              </div>
            ) : (
              <div className="space-y-2.5">
                {order.componentSeals.map((seal) => (
                  <div
                    key={seal.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                          {seal.componentType}
                        </span>
                        <span className="text-sm font-semibold text-white">
                          {seal.brandSpec}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        S/N: <span className="font-mono text-slate-200">{seal.serialNumber}</span> • {seal.conditionNote}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-[10px] text-emerald-400">
                        HASH: {seal.sealHash}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {formatDateTime(seal.lockedAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-sky-400" />
              <h2 className="text-base font-bold text-white">
                Live Repair Tracker
              </h2>
            </div>

            <div className="space-y-4 border-l border-slate-800 pl-4 ml-2">
              {order.timelineEvents.map((ev, idx) => (
                <div key={ev.id} className="relative">
                  <span
                    className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ${
                      idx === 0
                        ? order.status === "CANCELLED"
                          ? "bg-rose-400 ring-4 ring-rose-500/20"
                          : "bg-emerald-400 ring-4 ring-emerald-500/20"
                        : "bg-slate-600"
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">
                      {ev.title}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {formatDateTime(ev.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">{ev.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* LIVE CHAT CUSTOMER <-> TEKNISI */}
          <OrderChatBox
            trackingCode={order.trackingCode}
            role="CUSTOMER"
            counterpartLabel={`Teknisi (${order.partner.shopName})`}
          />
        </div>

        {/* Right Column: Cancelled Card OR Invoice/Escrow + Cancel Controls */}
        <div className="lg:col-span-5 space-y-6">
          {/* CANCELLED STATUS & UNIT RETURN CARD */}
          {order.status === "CANCELLED" && (
            <div className="rounded-2xl border border-rose-500/40 bg-gradient-to-br from-rose-950/40 to-slate-950 p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <XCircle className="h-6 w-6 text-rose-400 shrink-0" />
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Pesanan Servis Dibatalkan
                    </h2>
                    <p className="text-xs text-rose-300">
                      Oleh:{" "}
                      {order.cancelledBy === "PARTNER"
                        ? "Mitra Teknisi"
                        : order.cancelledBy === "ADMIN"
                        ? "Admin FixHub"
                        : "Pembeli (Anda)"}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                  Biaya Cek Rp 0
                </span>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs space-y-1.5">
                <div>
                  <span className="text-slate-400">Alasan Pembatalan: </span>
                  <span className="text-white font-medium">{order.cancelReason || "-"}</span>
                </div>
                {order.escrowStatus === "REFUNDED" && (
                  <div className="text-emerald-300 font-medium pt-1">
                    ✓ Dana Escrow telah dikembalikan (Refund) ke akun pembayaran Anda.
                  </div>
                )}
              </div>

              {/* Case A: Waiting Customer Choice (when Mitra cancelled while unit was at shop) */}
              {order.cancelReturnStatus === "WAITING_CHOICE" && (
                <div className="space-y-3 pt-1">
                  <div className="text-xs font-semibold text-white">
                    Pilih Cara Pengembalian Perangkat Anda (Biaya Cek Gratis Rp 0):
                  </div>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() =>
                      handleCancelApi({
                        action: "CHOOSE_RETURN_METHOD",
                        returnMethod: "PICKUP_AT_SHOP",
                      })
                    }
                    className="w-full flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3.5 text-left text-xs hover:bg-emerald-500/25 transition"
                  >
                    <span className="flex items-center gap-2 font-bold text-emerald-200">
                      <Store className="h-4 w-4 text-emerald-400" />
                      Ambil Sendiri di Bengkel Mitra
                    </span>
                    <span className="font-bold text-emerald-300">GRATIS (Rp 0)</span>
                  </button>

                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() =>
                      handleCancelApi({
                        action: "CHOOSE_RETURN_METHOD",
                        returnMethod: "SHIP_TO_HOME",
                      })
                    }
                    className="w-full flex items-center justify-between rounded-xl border border-sky-500/40 bg-sky-500/15 p-3.5 text-left text-xs hover:bg-sky-500/25 transition"
                  >
                    <span className="flex items-center gap-2 font-bold text-sky-200">
                      <Truck className="h-4 w-4 text-sky-400" />
                      Kirim Balik ke Rumah Saya
                    </span>
                    <span className="font-bold text-amber-300">
                      Ongkir {formatIDR(estimatedReturnShipping)}
                    </span>
                  </button>
                </div>
              )}

              {/* Case B: Chose Ship to Home, waiting return shipping payment */}
              {order.cancelReturnStatus === "WAITING_SHIPPING_PAYMENT" && (
                <div className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                  <div className="text-xs text-amber-200">
                    Anda memilih <strong>Kirim Balik ke Rumah</strong>. Biaya pengecekan <strong>Rp 0</strong>, cukup bayar ongkos kirim balik sebesar{" "}
                    <strong>{formatIDR(order.cancelReturnFee || estimatedReturnShipping)}</strong>.
                  </div>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() =>
                      handleCancelApi({
                        action: "PAY_RETURN_SHIPPING",
                        gateway: "QRIS_INSTANT",
                      })
                    }
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 transition"
                  >
                    <CreditCard className="h-4 w-4" />
                    Bayar Ongkir Kirim Balik ({formatIDR(order.cancelReturnFee || estimatedReturnShipping)})
                  </button>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() =>
                      handleCancelApi({
                        action: "CHOOSE_RETURN_METHOD",
                        returnMethod: "PICKUP_AT_SHOP",
                      })
                    }
                    className="w-full text-center text-[11px] font-semibold text-emerald-300 hover:underline"
                  >
                    Ubah Jadi Ambil Sendiri di Bengkel (Gratis Rp 0)
                  </button>
                </div>
              )}

              {/* Case C: Ready at shop OR shipped back -> Customer confirms receipt */}
              {(order.cancelReturnStatus === "READY_AT_SHOP" ||
                order.cancelReturnStatus === "READY_TO_SHIP_BACK" ||
                order.cancelReturnStatus === "SHIPPED_BACK") && (
                <div className="space-y-3 rounded-xl border border-slate-700 bg-slate-900/90 p-4 text-xs">
                  {order.cancelReturnMethod === "PICKUP_AT_SHOP" ? (
                    <div className="text-slate-300 space-y-1">
                      <div className="font-bold text-emerald-300">
                        Metode: Ambil Sendiri di Bengkel (Rp 0)
                      </div>
                      <div>
                        Lokasi: <strong>{order.partner.shopName}</strong> — {order.partner.address || order.partner.district}, {order.partner.city} ({order.partner.phone})
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-300 space-y-1">
                      <div className="font-bold text-sky-300">
                        Metode: Kirim Balik ke Rumah (Ongkir Lunas)
                      </div>
                      <div>
                        Status Pengiriman:{" "}
                        <strong>
                          {order.cancelReturnCourier ||
                            "Menunggu Mitra menyerahkan unit ke kurir pengembalian"}
                        </strong>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() =>
                      handleCancelApi({ action: "CONFIRM_CANCELLED_UNIT_RECEIVED" })
                    }
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Konfirmasi Barang Batal Sudah Saya Terima Utuh
                  </button>
                </div>
              )}

              {order.cancelReturnStatus === "RETURNED_COMPLETE" && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs font-semibold text-emerald-200">
                  ✓ Perangkat telah diterima kembali secara utuh sesuai Digital Seal.
                </div>
              )}
            </div>
          )}

          {/* Return Shipped Normal Completion Banner */}
          {order.status === "RETURN_SHIPPED" && (
            <div className="rounded-2xl border border-teal-400/50 bg-gradient-to-br from-teal-950/60 to-slate-950 p-5 space-y-3">
              <div className="flex items-center gap-2.5 text-teal-300">
                <Truck className="h-5 w-5 shrink-0" />
                <h3 className="text-sm font-bold">
                  Servis Selesai! Barang Dikirim ke Rumah Anda
                </h3>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Teknisi sudah menyelesaikan perbaikan &amp; QC serta mengirim unit kembali ke rumah Anda. Silakan uji perangkat &amp; cocokkan Digital Seal, lalu klik konfirmasi di bawah untuk mencairkan dana Escrow.
              </p>
              {order.escrowStatus === "HELD_IN_ESCROW" && (
                <button
                  onClick={() => handleEscrowAction("RELEASE")}
                  disabled={actionLoading}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 transition shadow-lg shadow-emerald-500/20"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Konfirmasi Barang Diterima Normal &amp; Cairkan Dana
                </button>
              )}
            </div>
          )}

          {/* Itemized Struk Tagihan (shown when not cancelled) */}
          {order.status !== "CANCELLED" && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-amber-400" />
                  <h2 className="text-base font-bold text-white">
                    Rincian Biaya &amp; Escrow
                  </h2>
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${escrowMeta.badgeClass}`}>
                  {escrowMeta.label}
                </span>
              </div>

              {!calc.isCalculated ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs space-y-1.5">
                    <div className="flex justify-between text-slate-400">
                      <span>Estimasi Awal AI ({order.aiConfidence}%)</span>
                      <span className="font-semibold text-white">
                        {formatIDR(order.estimatedMin)} – {formatIDR(order.estimatedMax)}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-xs text-sky-200">
                    <strong>Menunggu Rincian Invoice Mitra.</strong> Teknisi sedang mengecek unit. Jika nanti harga tidak cocok, biaya pengecekan <strong>Gratis Rp 0</strong>!
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs">
                  {(order.damageReport || order.partsToReplace) && (
                    <div className="mb-2 space-y-1.5 border-b border-slate-800 pb-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                        Invoice Hasil Pengecekan Mitra
                      </div>
                      {order.damageReport && (
                        <div>
                          <span className="text-slate-400">Detail Kerusakan: </span>
                          <span className="text-white font-medium">{order.damageReport}</span>
                        </div>
                      )}
                      {order.partsToReplace && (
                        <div>
                          <span className="text-slate-400">Barang Diganti: </span>
                          <span className="text-emerald-300 font-medium">{order.partsToReplace}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex justify-between text-slate-400">
                    <span>1. Harga Barang / Sparepart</span>
                    <span className="text-slate-200">{formatIDR(calc.partCost)}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>2. Harga Jasa Servis Teknisi</span>
                    <span className="text-slate-200">{formatIDR(calc.laborCost)}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>3. Ongkos Kirim Balik ke Rumah</span>
                    <span className="text-slate-200">{formatIDR(calc.returnShippingFee)}</span>
                  </div>

                  <div className="border-t border-slate-800/80 pt-2 flex justify-between text-slate-300 font-medium">
                    <span>Subtotal Mitra Teknisi (100%)</span>
                    <span className="text-emerald-300">{formatIDR(calc.mitraSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sky-300 font-medium">
                    <span>+ Biaya Proteksi Escrow &amp; Admin FixHub (12%)</span>
                    <span>+ {formatIDR(calc.adminFee12Percent)}</span>
                  </div>

                  <div className="border-t border-slate-700 pt-2.5 flex justify-between text-sm font-bold text-white">
                    <span>Total Tagihan Pelanggan</span>
                    <span className="text-amber-300 text-base">
                      {formatIDR(calc.customerTotalPay)}
                    </span>
                  </div>
                </div>
              )}

              {order.escrowStatus === "UNPAID" &&
                calc.isCalculated && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1.5">
                        Pilih Metode Pembayaran ke Rekening Escrow Admin
                      </label>
                      <select
                        value={gateway}
                        onChange={(e) => setGateway(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="MIDTRANS_SNAP">Midtrans Snap (VA Bank / E-Wallet)</option>
                        <option value="QRIS_INSTANT">QRIS Instant Escrow</option>
                        <option value="XENDIT_VA">Xendit Virtual Account</option>
                      </select>
                    </div>
                    <button
                      onClick={() => handleEscrowAction("APPROVE_AND_PAY")}
                      disabled={actionLoading}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 transition"
                    >
                      <CreditCard className="h-4 w-4" />
                      Setujui Rincian &amp; Bayar ke Escrow ({formatIDR(calc.customerTotalPay)})
                    </button>
                  </div>
                )}

              {order.escrowStatus === "HELD_IN_ESCROW" &&
                order.status !== "RETURN_SHIPPED" &&
                order.status !== "COMPLETED" && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                    <strong>Dana {formatIDR(calc.customerTotalPay)} Aman di Escrow Admin.</strong> Teknisi sedang mengerjakan unit Anda. Dana baru akan dicairkan setelah barang dikirim balik ke rumah Anda.
                  </div>
                )}

              {order.escrowStatus === "RELEASED_TO_PARTNER" && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200 space-y-1">
                  <div className="font-semibold">Transaksi Selesai &amp; Escrow Dicairkan</div>
                  <div>
                    Hak Mitra: <strong>{formatIDR(order.partnerPayout)}</strong> • Bagian Admin FixHub (+12%):{" "}
                    <strong>{formatIDR(order.platformFee)}</strong>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* BUYER CANCELLATION PANEL (Active Orders step 1..5) */}
          {canCustomerCancelOrRequest && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
              {order.cancelRequestedBy === "CUSTOMER" ? (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-1.5">
                  <div className="font-bold text-amber-300">
                    ⏳ Pengajuan Pembatalan Menunggu Persetujuan Mitra
                  </div>
                  <div>Alasan Anda: &quot;{order.cancelRequestReason}&quot;</div>
                  <div>
                    Opsi Pengembalian:{" "}
                    <strong>
                      {order.cancelReturnMethod === "PICKUP_AT_SHOP"
                        ? "Ambil Sendiri di Bengkel (Rp 0 — Refund Escrow 100%)"
                        : `Kirim Balik ke Rumah (Refund Escrow dipotong Ongkir Balik ${formatIDR(order.cancelReturnFee)})`}
                    </strong>
                  </div>
                </div>
              ) : !showCancelForm ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs text-slate-400">
                    {order.status === "WAITING_QUOTE_APPROVAL"
                      ? "Harga tidak cocok? Biaya pengecekan Gratis Rp 0."
                      : "Ingin membatalkan pesanan servis ini?"}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCancelForm(true)}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    {isMidRepairRequest ? "Ajukan Pembatalan" : "Batalkan Pesanan"}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-rose-300 flex items-center gap-1.5">
                      <XCircle className="h-4 w-4" />
                      {isMidRepairRequest
                        ? "Ajukan Pembatalan Servis"
                        : "Batalkan Pesanan Servis"}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowCancelForm(false)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Tutup
                    </button>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-slate-300">
                      Pilih / Tulis Alasan Pembatalan
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_CANCEL_REASONS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setCancelReason(r)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] transition ${
                            cancelReason === r
                              ? "border-rose-400 bg-rose-500/20 text-rose-200"
                              : "border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Tuliskan alasan pembatalan..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>

                  {unitAtShop && (
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-slate-300">
                        Opsi Pengembalian Barang (Biaya Pengecekan Gratis Rp 0)
                      </label>
                      <div className="grid grid-cols-1 gap-2">
                        <button
                          type="button"
                          onClick={() => setCancelReturnMethod("PICKUP_AT_SHOP")}
                          className={`flex items-center justify-between rounded-xl border p-3 text-left text-xs transition ${
                            cancelReturnMethod === "PICKUP_AT_SHOP"
                              ? "border-emerald-500 bg-emerald-500/15 text-white"
                              : "border-slate-800 bg-slate-950/70 text-slate-400"
                          }`}
                        >
                          <span className="flex items-center gap-2 font-semibold">
                            <Store className="h-4 w-4 text-emerald-400" />
                            Ambil Sendiri di Bengkel Mitra
                          </span>
                          <span className="font-bold text-emerald-300">Gratis Rp 0</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCancelReturnMethod("SHIP_TO_HOME")}
                          className={`flex items-center justify-between rounded-xl border p-3 text-left text-xs transition ${
                            cancelReturnMethod === "SHIP_TO_HOME"
                              ? "border-sky-500 bg-sky-500/15 text-white"
                              : "border-slate-800 bg-slate-950/70 text-slate-400"
                          }`}
                        >
                          <span className="flex items-center gap-2 font-semibold">
                            <Truck className="h-4 w-4 text-sky-400" />
                            Kirim Balik ke Rumah Saya
                          </span>
                          <span className="font-bold text-amber-300">
                            Ongkir {formatIDR(estimatedReturnShipping)}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={actionLoading || !cancelReason.trim()}
                    onClick={() =>
                      handleCancelApi({
                        action: isMidRepairRequest
                          ? "REQUEST_CANCEL_BY_CUSTOMER"
                          : "CANCEL_BY_CUSTOMER",
                        reason: cancelReason,
                        returnMethod: cancelReturnMethod,
                      })
                    }
                    className="w-full rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-400 disabled:opacity-50 transition"
                  >
                    {isMidRepairRequest
                      ? "Kirim Pengajuan Batal & Refund Escrow"
                      : "Konfirmasi Batalkan Pesanan"}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* E-Warranty Certificate */}
          {order.warrantyCode && (
            <div className="rounded-2xl border border-cyan-500/40 bg-gradient-to-br from-cyan-950/40 to-slate-950 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="h-6 w-6 text-cyan-400" />
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Sertifikat E-Warranty Resmi
                    </h2>
                    <p className="font-mono text-xs text-cyan-300">
                      {order.warrantyCode}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
                  {order.warrantyDays} Hari
                </span>
              </div>

              <div className="text-xs text-slate-300 space-y-1">
                <div>
                  Berlaku hingga:{" "}
                  <strong className="text-white">
                    {order.warrantyExpiresAt ? formatDateTime(order.warrantyExpiresAt) : "-"}
                  </strong>
                </div>
                <div>
                  Status Klaim:{" "}
                  <strong className={order.warrantyClaimed ? "text-amber-300" : "text-emerald-300"}>
                    {order.warrantyClaimed ? "Klaim Diajukan" : "Aktif & Terlindungi"}
                  </strong>
                </div>
                {order.warrantyClaimNote && (
                  <div className="text-amber-200">Catatan Klaim: {order.warrantyClaimNote}</div>
                )}
              </div>

              {!order.warrantyClaimed && (
                <form onSubmit={handleClaimWarranty} className="space-y-2 pt-2 border-t border-cyan-500/20">
                  <input
                    type="text"
                    placeholder="Keluhan garansi (jika ada kendala pasca servis)..."
                    value={claimNote}
                    onChange={(e) => setClaimNote(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="w-full rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition"
                  >
                    Ajukan Klaim E-Warranty (Paperless)
                  </button>
                </form>
              )}
            </div>
          )}

          {/* RATING & REVIEW TO PARTNER (WHEN COMPLETED) */}
          {order.status === "COMPLETED" && (
            <form
              onSubmit={handleSubmitRating}
              className="rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-950/30 to-slate-950 p-6 space-y-4"
            >
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                  {order.customerRating
                    ? `Rating Anda untuk ${order.partner.shopName}`
                    : `Beri Rating Pelayanan ${order.partner.shopName}`}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Penilaian Anda membantu menjaga kualitas ekosistem Mitra FixHub.
                </p>
              </div>

              {ratingSavedMsg && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-2.5 text-xs text-emerald-200">
                  {ratingSavedMsg}
                </div>
              )}

              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRatingValue(star)}
                    className="p-1 transition hover:scale-110"
                    aria-label={`Beri ${star} bintang`}
                  >
                    <Star
                      className={`h-7 w-7 ${
                        star <= ratingValue
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-700"
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 text-sm font-bold text-amber-300">
                  {ratingValue} / 5
                </span>
              </div>

              <textarea
                rows={2}
                placeholder="Tulis pengalaman servis Anda (kecepatan, kejujuran harga, kerapihan teknisi)..."
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50 transition"
              >
                {order.customerRating ? "Perbarui Rating & Ulasan" : "Kirim Rating ke Mitra"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function OrderTrackerPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-20 text-center text-slate-400">
          Memuat halaman tracker...
        </div>
      }
    >
      <OrderTrackerContent />
    </Suspense>
  );
}
