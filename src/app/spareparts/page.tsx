"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Package,
  ShoppingCart,
  CheckCircle2,
  ShieldCheck,
  Plus,
  Minus,
  Loader2,
  Receipt,
  Clock,
  ArrowRight,
  Zap,
} from "lucide-react";
import { formatIDR, formatDateTime } from "@/lib/format";

interface Sparepart {
  id: string;
  sku: string;
  name: string;
  category: string;
  grade: string;
  compatibleWith: string;
  wholesalePrice: number;
  retailEstimate: number;
  stock: number;
  warrantyMonths: number;
  supplierName: string;
}

interface Partner {
  id: string;
  shopName: string;
  city: string;
  isPro?: boolean;
}

interface ActiveRepairOrder {
  id: string;
  trackingCode: string;
  deviceBrand: string;
  deviceModel: string;
  customerName: string;
  status: string;
  escrowStatus: string;
  partnerId: string;
}

interface B2bOrder {
  id: string;
  orderCode: string;
  partnerId: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  linkedOrderCode: string | null;
  settledByOrderCode: string | null;
  priorityShipping?: boolean;
  itemsJson: string;
  status: string;
  createdAt: string;
  partner: { shopName: string; isPro?: boolean };
}

function SparepartsContent() {
  const searchParams = useSearchParams();
  const queryPartnerId = searchParams.get("partnerId") || "";
  const queryOrderCode = (searchParams.get("order") || "").toUpperCase();

  const [spareparts, setSpareparts] = useState<Sparepart[]>([]);
  const [b2bOrders, setB2bOrders] = useState<B2bOrder[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [repairOrders, setRepairOrders] = useState<ActiveRepairOrder[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState("");
  const [linkedOrderCode, setLinkedOrderCode] = useState("");
  const [category, setCategory] = useState("ALL");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [lastCreatedBill, setLastCreatedBill] = useState<{
    orderCode: string;
    partnerId: string;
    linkedOrderCode: string | null;
    totalAmount: number;
  } | null>(null);

  const loadAll = useCallback(async () => {
    const [spRes, pRes, oRes] = await Promise.all([
      fetch("/api/spareparts").then((r) => r.json()),
      fetch("/api/partners").then((r) => r.json()),
      fetch("/api/orders").then((r) => r.json()),
    ]);
    setSpareparts(spRes.spareparts || []);
    setB2bOrders(spRes.recentOrders || []);
    const pList: Partner[] = pRes.partners || [];
    const oList: ActiveRepairOrder[] = oRes.orders || [];
    setPartners(pList);
    setRepairOrders(oList);

    const activePartner = queryPartnerId || pList[0]?.id || "";
    setSelectedPartnerId((prev) => prev || activePartner);

    const openRepairs = oList.filter(
      (o) =>
        o.partnerId === activePartner &&
        o.status !== "COMPLETED" &&
        o.status !== "CANCELLED"
    );
    if (queryOrderCode) {
      setLinkedOrderCode(queryOrderCode);
    } else if (openRepairs[0]) {
      setLinkedOrderCode((prev) => prev || openRepairs[0].trackingCode);
    }

    setLoading(false);
  }, [queryPartnerId, queryOrderCode]);

  useEffect(() => {
    void Promise.resolve().then(() => loadAll());
  }, [loadAll]);

  function updateQty(id: string, delta: number, maxStock: number) {
    setCart((prev) => {
      const next = Math.max(0, Math.min(maxStock, (prev[id] || 0) + delta));
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  }

  const cartItems = Object.entries(cart)
    .map(([sparepartId, qty]) => ({
      sparepartId,
      qty,
      part: spareparts.find((s) => s.id === sparepartId),
    }))
    .filter((i) => i.part && i.qty > 0);

  const cartTotal = cartItems.reduce(
    (sum, item) => sum + (item.part?.wholesalePrice || 0) * item.qty,
    0
  );

  const partnerActiveRepairs = repairOrders.filter(
    (o) =>
      o.partnerId === selectedPartnerId &&
      o.status !== "COMPLETED" &&
      o.status !== "CANCELLED"
  );

  async function handleCheckout() {
    if (!selectedPartnerId || cartItems.length === 0) return;
    setSubmitting(true);
    setLastCreatedBill(null);
    try {
      const res = await fetch("/api/spareparts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partnerId: selectedPartnerId,
          linkedOrderCode: linkedOrderCode || undefined,
          items: cartItems.map((i) => ({ sparepartId: i.sparepartId, qty: i.qty })),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setLastCreatedBill({
          orderCode: data.order.orderCode,
          partnerId: selectedPartnerId,
          linkedOrderCode: data.order.linkedOrderCode,
          totalAmount: data.order.totalAmount,
        });
        setCart({});
        await loadAll();
      }
    } finally {
      setSubmitting(false);
    }
  }

  const filtered =
    category === "ALL"
      ? spareparts
      : spareparts.filter((s) => s.category === category);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
            <Package className="h-3.5 w-3.5" />
            Pilar 4: B2B Sparepart Hub (Auto-Sync ke Invoice Mitra)
          </div>
          <h1 className="mt-2 text-3xl font-bold text-white">
            Katalog Sparepart B2B — Otomatis Masuk ke Invoice Servis
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Saat Mitra mengambil sparepart di sini, nominal tagihan &amp; nama barang <strong>otomatis mengisi proses Invoice pelanggan</strong> dan lunas memotong pencairan saat servis selesai.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {["ALL", "SSD", "RAM", "LCD", "BATTERY", "THERMAL_TOOLS"].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                category === cat
                  ? "bg-violet-500 text-white"
                  : "border border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
              }`}
            >
              {cat === "ALL" ? "Semua" : cat.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {lastCreatedBill && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-4 text-sm text-emerald-200">
          <div className="flex items-start sm:items-center gap-3">
            <Receipt className="h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <div>
                Tagihan Sparepart <strong className="font-mono text-white">{lastCreatedBill.orderCode}</strong> ({formatIDR(lastCreatedBill.totalAmount)}) berhasil dibuat!
              </div>
              <div className="text-xs text-emerald-300/90">
                Nominal Harga Barang &amp; nama sparepart sudah <strong>otomatis terisi</strong> di halaman Invoice Portal Mitra.
              </div>
            </div>
          </div>

          <Link
            href={`/partner?partnerId=${lastCreatedBill.partnerId}${
              lastCreatedBill.linkedOrderCode ? `&order=${lastCreatedBill.linkedOrderCode}` : ""
            }&tab=3`}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 transition"
          >
            Buka Proses Invoice (Sudah Terisi Otomatis) <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 grid gap-4 sm:grid-cols-2">
          {loading ? (
            <div className="col-span-2 py-12 text-center text-slate-400">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-violet-400 mb-2" />
              Memuat katalog B2B...
            </div>
          ) : (
            filtered.map((part) => {
              const qty = cart[part.id] || 0;
              return (
                <div
                  key={part.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono text-slate-400">{part.sku}</span>
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300">
                        {part.grade.replace("_", " ")}
                      </span>
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-white">{part.name}</h3>
                    <p className="mt-1 text-xs text-slate-400">{part.compatibleWith}</p>
                    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
                      <ShieldCheck className="h-3.5 w-3.5 text-violet-400" />
                      {part.supplierName} • Garansi {part.warrantyMonths} Bln • Stok {part.stock}
                    </div>
                  </div>

                  <div className="flex items-end justify-between border-t border-slate-800 pt-3">
                    <div>
                      <div className="text-[11px] text-slate-500">
                        Estimasi Retail Pasar: {formatIDR(part.retailEstimate)}
                      </div>
                      <div className="text-base font-bold text-violet-300">
                        Harga Tagihan Mitra: {formatIDR(part.wholesalePrice)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {qty > 0 ? (
                        <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-2 py-1">
                          <button
                            onClick={() => updateQty(part.id, -1, part.stock)}
                            className="p-1 text-slate-300 hover:text-white"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-5 text-center text-xs font-bold text-white">
                            {qty}
                          </span>
                          <button
                            onClick={() => updateQty(part.id, 1, part.stock)}
                            className="p-1 text-slate-300 hover:text-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => updateQty(part.id, 1, part.stock)}
                          disabled={part.stock <= 0}
                          className="rounded-xl bg-violet-500/20 border border-violet-500/40 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/30 transition"
                        >
                          + Ambil Part
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Deferred Billing Checkout Card */}
        <div className="lg:col-span-4">
          <div className="sticky top-24 rounded-2xl border border-violet-500/30 bg-slate-900/80 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-violet-400" />
              <h2 className="text-base font-bold text-white">
                Keranjang Tagihan Mitra
              </h2>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Tagihkan ke Bengkel Mitra
              </label>
              <select
                value={selectedPartnerId}
                onChange={(e) => {
                  const nextPartner = e.target.value;
                  setSelectedPartnerId(nextPartner);
                  const firstRepair = repairOrders.find(
                    (o) =>
                      o.partnerId === nextPartner &&
                      o.status !== "COMPLETED" &&
                      o.status !== "CANCELLED"
                  );
                  setLinkedOrderCode(firstRepair ? firstRepair.trackingCode : "");
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.shopName} ({p.city}) {p.isPro ? "⚡ PRO Express" : ""}
                  </option>
                ))}
              </select>
              {partners.find((p) => p.id === selectedPartnerId)?.isPro && (
                <div className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300">
                  <Zap className="h-3.5 w-3.5 shrink-0" />
                  Benefit Langganan PRO: Pengiriman Sparepart Didahulukan (Express 2 Jam)!
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Otomatis Isi ke Invoice Order Servis
              </label>
              <select
                value={linkedOrderCode}
                onChange={(e) => setLinkedOrderCode(e.target.value)}
                className="w-full rounded-xl border border-violet-500/40 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {partnerActiveRepairs.map((o) => (
                  <option key={o.id} value={o.trackingCode}>
                    {o.trackingCode} — {o.deviceBrand} {o.deviceModel} ({o.customerName})
                  </option>
                ))}
                <option value="">-- Tagihan Umum Bengkel (Auto-isi order berikutnya) --</option>
              </select>
            </div>

            {cartItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                Belum ada sparepart dipilih.
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                {cartItems.map((item) => (
                  <div
                    key={item.sparepartId}
                    className="flex justify-between gap-2 border-b border-slate-800/80 pb-2"
                  >
                    <span className="text-slate-300">
                      {item.part?.name} × {item.qty}
                    </span>
                    <span className="font-semibold text-white shrink-0">
                      {formatIDR((item.part?.wholesalePrice || 0) * item.qty)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 text-sm font-bold text-white">
                  <span>Total Masuk Tagihan &amp; Invoice</span>
                  <span className="text-amber-300">{formatIDR(cartTotal)}</span>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-violet-500/25 bg-violet-500/10 p-3 text-[11px] text-violet-200 leading-relaxed">
              <strong>Auto-Sync Invoice:</strong> Begitu diklik, nominal{" "}
              <strong>{formatIDR(cartTotal)}</strong> langsung terisi otomatis pada kolom{" "}
              <em>Harga Barang</em> di proses Invoice Mitra.
            </div>

            <button
              onClick={handleCheckout}
              disabled={submitting || cartItems.length === 0}
              className="w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-400 disabled:opacity-50 transition"
            >
              {submitting ? "Memproses..." : "Ambil Sparepart & Isi Otomatis ke Invoice"}
            </button>
          </div>
        </div>
      </div>

      {/* B2B Bill Ledger Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-bold text-white">
              Daftar Tagihan Sparepart B2B Mitra &amp; Status Potong Otomatis
            </h2>
          </div>
          <Link
            href="/partner"
            className="text-xs font-semibold text-sky-400 hover:underline"
          >
            Buka Portal Mitra →
          </Link>
        </div>

        {b2bOrders.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            Belum ada tagihan sparepart B2B. Silakan pilih sparepart di atas untuk mencoba.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="pb-2">Kode Tagihan</th>
                  <th className="pb-2">Bengkel Mitra</th>
                  <th className="pb-2">Item Sparepart</th>
                  <th className="pb-2 text-right">Total Tagihan</th>
                  <th className="pb-2 text-right">Terpotong</th>
                  <th className="pb-2 text-right">Sisa Tagihan</th>
                  <th className="pb-2">Status Pelunasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {b2bOrders.map((b) => {
                  let parsedItems: Array<{ name: string; qty: number }> = [];
                  try {
                    parsedItems = JSON.parse(b.itemsJson);
                  } catch {
                    parsedItems = [];
                  }

                  return (
                    <tr key={b.id} className="hover:bg-slate-800/30">
                      <td className="py-3 pr-2 font-mono font-semibold text-violet-300">
                        <div>{b.orderCode}</div>
                        <div className="font-sans text-[10px] text-slate-500">
                          {formatDateTime(b.createdAt)}
                        </div>
                      </td>
                      <td className="py-3 pr-2 text-white">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{b.partner?.shopName}</span>
                          {(b.priorityShipping || b.partner?.isPro) && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-amber-400/20 border border-amber-400/40 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                              ⚡ PRIORITAS PRO
                            </span>
                          )}
                        </div>
                        {b.linkedOrderCode && (
                          <div className="text-[10px] text-sky-300">
                            Invoice Order: <span className="font-mono">{b.linkedOrderCode}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-2 text-slate-300 max-w-xs">
                        {parsedItems.map((it, idx) => (
                          <div key={idx}>
                            {it.name} × {it.qty}
                          </div>
                        ))}
                      </td>
                      <td className="py-3 pr-2 text-right font-semibold text-white">
                        {formatIDR(b.totalAmount)}
                      </td>
                      <td className="py-3 pr-2 text-right text-emerald-300 font-medium">
                        {formatIDR(b.paidAmount)}
                      </td>
                      <td className="py-3 pr-2 text-right font-bold text-amber-300">
                        {formatIDR(b.remainingAmount)}
                      </td>
                      <td className="py-3">
                        {b.status === "RETURNED" || b.status === "CANCELLED" ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-rose-300">
                              DIRETUR KE FIXHUB (Rp 0)
                            </span>
                            <div className="text-[10px] text-slate-400">
                              Stok kembali ke gudang ({b.settledByOrderCode || "Order Batal"})
                            </div>
                          </div>
                        ) : b.status === "PAID" ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" /> LUNAS OTOMATIS
                            </span>
                            {b.settledByOrderCode && (
                              <div className="text-[10px] text-slate-400">
                                Dipotong dari:{" "}
                                <span className="font-mono text-emerald-300">
                                  {b.settledByOrderCode}
                                </span>
                              </div>
                            )}
                          </div>
                        ) : b.status === "PARTIAL" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-300">
                            TERPOTONG SEBAGIAN
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-300">
                            <Clock className="h-3 w-3" /> TAGIHAN AKTIF (Auto-Potong Saat Servis Cair)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SparepartsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-20 text-center text-slate-400">
          Memuat Katalog Sparepart B2B...
        </div>
      }
    >
      <SparepartsContent />
    </Suspense>
  );
}
