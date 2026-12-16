"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Cpu,
  Laptop,
  Smartphone,
  Tablet,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Star,
  MapPin,
  ArrowRight,
  Loader2,
  Truck,
  Store,
} from "lucide-react";
import {
  SYMPTOM_CATALOG,
  type DeviceType,
  type DiagnosticResult,
} from "@/lib/diagnostics";
import { formatIDR } from "@/lib/format";

interface Partner {
  id: string;
  name: string;
  shopName: string;
  city: string;
  district: string;
  specialty: string;
  rating: number;
  reviewCount: number;
  isPro: boolean;
}

export default function DiagnosePage() {
  const router = useRouter();
  const [deviceType, setDeviceType] = useState<DeviceType>("LAPTOP");
  const [deviceBrand, setDeviceBrand] = useState("");
  const [deviceModel, setDeviceModel] = useState("");
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [symptomNotes, setSymptomNotes] = useState("");

  const [loadingDiag, setLoadingDiag] = useState(false);
  const [diagnosis, setDiagnosis] = useState<DiagnosticResult | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);

  // Booking form state
  const [selectedPartnerId, setSelectedPartnerId] = useState("");
  const [pickupMethod, setPickupMethod] = useState<"INSURED_PICKUP" | "DROP_OFF">("INSURED_PICKUP");
  const [pickupAddress, setPickupAddress] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Auto-fill customer profile if logged into FixHub Pelanggan
  useEffect(() => {
    fetch("/api/auth/session?portal=CUSTOMER")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) {
          setCustomerName((prev) => prev || d.user.name || "");
          setCustomerPhone((prev) => prev || d.user.phone || "");
          setCustomerEmail((prev) => prev || d.user.email || "");
          setPickupAddress((prev) => prev || d.user.address || "");
        }
      })
      .catch(() => {});
  }, []);

  const filteredSymptoms = SYMPTOM_CATALOG.filter((s) =>
    s.deviceTypes.includes(deviceType)
  );

  function toggleSymptom(id: string) {
    setSelectedSymptoms((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleRunDiagnosis(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    if (!deviceBrand.trim() || !deviceModel.trim()) {
      setErrorMsg("Mohon isi merek dan tipe perangkat terlebih dahulu.");
      return;
    }
    if (selectedSymptoms.length === 0 && !symptomNotes.trim()) {
      setErrorMsg("Pilih minimal 1 gejala atau tuliskan keluhan perangkat.");
      return;
    }

    setLoadingDiag(true);
    try {
      const res = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceType,
          deviceBrand,
          deviceModel,
          selectedSymptoms,
          symptomNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memproses diagnosa.");
      setDiagnosis(data.diagnosis);
      setPartners(data.partners || []);
      if (data.partners?.length > 0 && !selectedPartnerId) {
        setSelectedPartnerId(data.partners[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoadingDiag(false);
    }
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    if (!diagnosis) return;
    if (!customerName.trim() || !customerPhone.trim() || !selectedPartnerId) {
      setErrorMsg("Nama, nomor WhatsApp/HP, dan mitra teknisi wajib diisi.");
      return;
    }
    if (pickupMethod === "INSURED_PICKUP" && !pickupAddress.trim()) {
      setErrorMsg("Alamat penjemputan wajib diisi untuk Kurir Terasuransi.");
      return;
    }

    setSubmittingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          deviceType,
          deviceBrand,
          deviceModel,
          selectedSymptoms,
          symptomNotes,
          aiDiagnosis: diagnosis.primaryDiagnosis,
          aiConfidence: diagnosis.confidence,
          estimatedMin: diagnosis.estimatedMin,
          estimatedMax: diagnosis.estimatedMax,
          warrantyDays: diagnosis.warrantyDays,
          pickupMethod,
          pickupAddress,
          partnerId: selectedPartnerId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membuat order.");
      router.push(`/track/${data.order.trackingCode}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal membuat order.");
    } finally {
      setSubmittingOrder(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
          <Cpu className="h-3.5 w-3.5" />
          Pilar 1: AI Smart Pre-Diagnostics
        </div>
        <h1 className="mt-3 text-3xl font-bold text-white">
          Diagnosa Gejala & Estimasi Harga Transparan
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Ketahui kemungkinan kerusakan dan rentang biaya standar sebelum unit Anda disentuh teknisi.
        </p>
      </div>

      {errorMsg && (
        <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Symptom Form */}
        <form
          onSubmit={handleRunDiagnosis}
          className="lg:col-span-6 space-y-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
        >
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              1. Jenis Perangkat
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: "LAPTOP" as DeviceType, label: "Laptop", icon: Laptop },
                { id: "SMARTPHONE" as DeviceType, label: "Smartphone", icon: Smartphone },
                { id: "TABLET" as DeviceType, label: "Tablet", icon: Tablet },
              ].map((d) => {
                const Icon = d.icon;
                const active = deviceType === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setDeviceType(d.id);
                      setSelectedSymptoms([]);
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition ${
                      active
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                        : "border-slate-800 bg-slate-950/50 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Merek Perangkat
              </label>
              <input
                type="text"
                placeholder="Contoh: Asus, Lenovo, Apple"
                value={deviceBrand}
                onChange={(e) => setDeviceBrand(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Model / Seri
              </label>
              <input
                type="text"
                placeholder="Contoh: ROG G14, IdeaPad 5, iPhone 13"
                value={deviceModel}
                onChange={(e) => setDeviceModel(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              2. Pilih Gejala yang Dialami
            </label>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {filteredSymptoms.map((sym) => {
                const checked = selectedSymptoms.includes(sym.id);
                return (
                  <button
                    key={sym.id}
                    type="button"
                    onClick={() => toggleSymptom(sym.id)}
                    className={`w-full flex items-start gap-3 rounded-xl border p-3 text-left text-sm transition ${
                      checked
                        ? "border-emerald-500/60 bg-emerald-500/10 text-white"
                        : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <CheckCircle2
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        checked ? "text-emerald-400" : "text-slate-600"
                      }`}
                    />
                    <span>{sym.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Catatan Tambahan / Kode Beep (Opsional)
            </label>
            <textarea
              rows={2}
              placeholder="Misal: Kemarin sempat ketumpahan kopi sedikit, atau kipas bunyi kasar..."
              value={symptomNotes}
              onChange={(e) => setSymptomNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loadingDiag}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 transition"
          >
            {loadingDiag ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menganalisis Gejala...
              </>
            ) : (
              <>
                <Cpu className="h-4 w-4" />
                Jalankan AI Pre-Diagnostics
              </>
            )}
          </button>
        </form>

        {/* Right: Diagnostic Output & Booking */}
        <div className="lg:col-span-6 space-y-6">
          {!diagnosis ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center">
              <Cpu className="h-10 w-10 text-slate-600 mb-3" />
              <h3 className="text-base font-semibold text-slate-300">
                Hasil Diagnosa AI Akan Muncul di Sini
              </h3>
              <p className="mt-1.5 max-w-sm text-xs text-slate-500">
                Isi jenis perangkat dan gejala di sebelah kiri untuk mendapatkan estimasi biaya standar dan rekomendasi mitra terverifikasi.
              </p>
            </div>
          ) : (
            <>
              {/* Result Card */}
              <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-slate-900 to-slate-950 p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Diagnosa Utama • Akurasi {diagnosis.confidence}%
                    </span>
                    <h2 className="mt-1 text-xl font-bold text-white">
                      {diagnosis.primaryDiagnosis}
                    </h2>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      diagnosis.riskLevel === "HIGH"
                        ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                        : diagnosis.riskLevel === "MEDIUM"
                        ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    }`}
                  >
                    Risiko {diagnosis.riskLevel}
                  </span>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">
                  {diagnosis.explanation}
                </p>

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      Rentang Biaya Standar
                    </div>
                    <div className="mt-1 text-base font-bold text-emerald-400">
                      {formatIDR(diagnosis.estimatedMin)} – {formatIDR(diagnosis.estimatedMax)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      Estimasi & E-Warranty
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white">
                      {diagnosis.estimatedDuration} • Garansi {diagnosis.warrantyDays} Hari
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/80 p-3 text-xs text-slate-300 border border-slate-800">
                  <strong className="text-white">Tindakan Rekomendasi:</strong>{" "}
                  {diagnosis.recommendedAction}
                </div>
              </div>

              {/* Booking Form */}
              <form
                onSubmit={handleCreateOrder}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">
                    Booking Mitra & Kunci Proteksi Escrow
                  </h3>
                  <ShieldCheck className="h-5 w-5 text-emerald-400" />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Pilih Mitra Terverifikasi
                  </label>
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {partners.map((p) => {
                      const active = selectedPartnerId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedPartnerId(p.id)}
                          className={`w-full rounded-xl border p-3 text-left transition ${
                            active
                              ? "border-emerald-500 bg-emerald-500/10"
                              : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="text-sm font-semibold text-white flex flex-wrap items-center gap-1.5">
                              {p.shopName}
                              {p.isPro && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                  ★ Direkomendasikan FixHub
                                </span>
                              )}
                            </span>
                            <span className="flex items-center gap-1 text-xs font-medium text-amber-400">
                              <Star className="h-3.5 w-3.5 fill-amber-400" />
                              {p.rating} ({p.reviewCount})
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                            <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                            {p.district}, {p.city} • {p.specialty}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Metode Pengiriman Unit
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPickupMethod("INSURED_PICKUP")}
                      className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs transition ${
                        pickupMethod === "INSURED_PICKUP"
                          ? "border-emerald-500 bg-emerald-500/10 text-white"
                          : "border-slate-800 bg-slate-950/60 text-slate-400"
                      }`}
                    >
                      <Truck className="h-4 w-4 text-emerald-400 shrink-0" />
                      <div>
                        <div className="font-semibold">Kirim Balik ke Rumah</div>
                        <div className="text-[11px] text-slate-400">
                          Ongkir dihitung di Kalkulator Mitra
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickupMethod("DROP_OFF")}
                      className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs transition ${
                        pickupMethod === "DROP_OFF"
                          ? "border-emerald-500 bg-emerald-500/10 text-white"
                          : "border-slate-800 bg-slate-950/60 text-slate-400"
                      }`}
                    >
                      <Store className="h-4 w-4 text-sky-400 shrink-0" />
                      <div>
                        <div className="font-semibold">Antar ke Bengkel</div>
                        <div className="text-[11px] text-slate-400">Gratis (Rp 0)</div>
                      </div>
                    </button>
                  </div>
                </div>

                {pickupMethod === "INSURED_PICKUP" && (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Alamat Penjemputan
                    </label>
                    <input
                      type="text"
                      placeholder="Jl. Boulevard Grand Depok City / Kampus JGU..."
                      value={pickupAddress}
                      onChange={(e) => setPickupAddress(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Nama Pelanggan
                    </label>
                    <input
                      type="text"
                      placeholder="Nama lengkap"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      No. WhatsApp / HP
                    </label>
                    <input
                      type="text"
                      placeholder="0812-xxxx-xxxx"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submittingOrder}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 transition"
                >
                  {submittingOrder ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Membuat Order...
                    </>
                  ) : (
                    <>
                      Buat Order & Lanjut ke Tracker Escrow
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
