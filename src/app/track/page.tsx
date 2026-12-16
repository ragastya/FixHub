"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, ShieldCheck, ArrowRight, Lock } from "lucide-react";
import { ORDER_STATUS_META, ESCROW_STATUS_META, formatIDR } from "@/lib/format";

interface OrderSummary {
  id: string;
  trackingCode: string;
  customerName: string;
  deviceBrand: string;
  deviceModel: string;
  status: string;
  escrowStatus: string;
  estimatedMin: number;
  estimatedMax: number;
  finalQuote: number | null;
  partner: { shopName: string };
  componentSeals: Array<{ id: string }>;
}

export default function TrackIndexPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/orders")
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []))
      .finally(() => setLoading(false));
  }, []);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    router.push(`/track/${code.trim().toUpperCase()}`);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" />
          Pilar 2 & 3: Live Tracker, Digital Seal & Escrow
        </div>
        <h1 className="text-3xl font-bold text-white">
          Lacak Servis & Verifikasi Digital Seal
        </h1>
        <p className="text-sm text-slate-400">
          Masukkan kode tracking (contoh: <span className="font-mono text-emerald-300">FXH-2612-1001</span>) untuk memantau progres, segel komponen, dan status Escrow.
        </p>

        <form
          onSubmit={handleSearch}
          className="mx-auto mt-4 flex max-w-lg gap-2"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Masukkan kode tracking (FXH-XXXX-XXXX)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition"
          >
            Lacak
          </button>
        </form>
      </div>

      {/* Recent Orders List */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          Order Servis Terbaru di Ekosistem FixHub
        </h2>

        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
            Memuat daftar order...
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {orders.map((order) => {
              const st = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.DIAGNOSED;
              const esc = ESCROW_STATUS_META[order.escrowStatus] || ESCROW_STATUS_META.UNPAID;
              return (
                <Link
                  key={order.id}
                  href={`/track/${order.trackingCode}`}
                  className="group rounded-2xl border border-slate-800 bg-slate-900/60 p-5 transition hover:border-emerald-500/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-emerald-400">
                      {order.trackingCode}
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${st.badgeClass}`}>
                      {st.label}
                    </span>
                  </div>

                  <div className="mt-3">
                    <div className="text-base font-semibold text-white">
                      {order.deviceBrand} {order.deviceModel}
                    </div>
                    <div className="text-xs text-slate-400">
                      Pelanggan: {order.customerName} • Mitra: {order.partner.shopName}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-xs">
                    <div className="flex items-center gap-3 text-slate-300">
                      <span className="flex items-center gap-1">
                        <Lock className="h-3.5 w-3.5 text-emerald-400" />
                        {order.componentSeals.length} Seal
                      </span>
                      <span className={`rounded border px-2 py-0.5 text-[10px] ${esc.badgeClass}`}>
                        {esc.label}
                      </span>
                    </div>
                    <span className="flex items-center gap-1 font-semibold text-emerald-400 group-hover:translate-x-0.5 transition">
                      {order.finalQuote
                        ? formatIDR(order.finalQuote)
                        : `${formatIDR(order.estimatedMin)}+`}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
