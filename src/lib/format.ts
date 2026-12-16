export function formatIDR(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export const PLATFORM_TAKE_RATE = 0.12;

export interface MitraCalculatorBreakdown {
  partCost: number;
  laborCost: number;
  returnShippingFee: number;
  mitraSubtotal: number;
  adminFee12Percent: number;
  customerTotalPay: number;
  isCalculated: boolean;
}

/**
 * Kalkulator Mitra FixHub (Model Cost-Plus +12%):
 * Mitra memasukkan: Harga Barang + Harga Jasa + Ongkos Kirim Balik ke Rumah Pelanggan.
 * Sistem otomatis menambahkan +12% untuk Admin FixHub.
 * - Hak Mitra = 100% dari (Harga Barang + Harga Jasa + Ongkir Balik)
 * - Hak Admin FixHub = +12% di atas Subtotal Mitra
 * - Total Tagihan Pelanggan = Hak Mitra + 12% Admin FixHub
 */
export function calculateMitraQuote(params: {
  partCost?: number | null;
  laborCost?: number | null;
  returnShippingFee?: number | null;
  fallbackEstimateMin?: number;
}): MitraCalculatorBreakdown {
  const part = Math.max(0, Math.round(Number(params.partCost || 0)));
  const labor = Math.max(0, Math.round(Number(params.laborCost || 0)));
  const shipping = Math.max(0, Math.round(Number(params.returnShippingFee || 0)));

  const rawSubtotal = part + labor + shipping;
  const isCalculated = rawSubtotal > 0;

  const mitraSubtotal = isCalculated
    ? rawSubtotal
    : Math.max(0, Math.round(Number(params.fallbackEstimateMin || 0)));

  const adminFee12Percent = Math.round(mitraSubtotal * PLATFORM_TAKE_RATE);
  const customerTotalPay = mitraSubtotal + adminFee12Percent;

  return {
    partCost: part,
    laborCost: labor,
    returnShippingFee: shipping,
    mitraSubtotal,
    adminFee12Percent,
    customerTotalPay,
    isCalculated,
  };
}

export const ORDER_STATUS_META: Record<
  string,
  { label: string; step: number; badgeClass: string; description: string }
> = {
  DIAGNOSED: {
    label: "1. Pesanan Baru Masuk",
    step: 1,
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    description: "Pesanan dibuat pelanggan; notifikasi masuk ke Mitra.",
  },
  PICKED_UP: {
    label: "2. Barang Sampai di Bengkel",
    step: 2,
    badgeClass: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    description: "Barang sudah tiba di bengkel mitra untuk mulai pengecekan.",
  },
  DIGITAL_SEAL_LOCKED: {
    label: "3. Pengecekan & Digital Seal",
    step: 3,
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    description: "Pengecekan fisik selesai & serial number komponen dikunci read-only.",
  },
  WAITING_QUOTE_APPROVAL: {
    label: "4. Invoice Terkirim ke Pelanggan",
    step: 4,
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    description: "Invoice kerusakan, barang diganti & rincian biaya terkirim ke pelanggan.",
  },
  IN_REPAIR: {
    label: "5. Proses Pengerjaan",
    step: 5,
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    description: "Teknisi sedang melakukan proses pengerjaan perbaikan.",
  },
  QUALITY_CONTROL: {
    label: "6. Proses Pengetesan",
    step: 6,
    badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    description: "Perbaikan diuji menyeluruh untuk memastikan semua fungsi sudah baik.",
  },
  RETURN_SHIPPED: {
    label: "7. Pengembalian Barang",
    step: 7,
    badgeClass: "bg-teal-500/20 text-teal-300 border-teal-400/40",
    description: "Semua hasil tes baik; barang sedang dikembalikan ke pelanggan.",
  },
  COMPLETED: {
    label: "8. Selesai & Dana Cair",
    step: 8,
    badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40",
    description: "Barang telah diterima pelanggan, dana Escrow cair, E-Warranty aktif.",
  },
  CANCELLED: {
    label: "Dibatalkan",
    step: 0,
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    description: "Order dibatalkan dan dana Escrow dikembalikan 100% ke pelanggan.",
  },
};

export const ESCROW_STATUS_META: Record<
  string,
  { label: string; badgeClass: string }
> = {
  UNPAID: {
    label: "Belum Dibayar ke Escrow",
    badgeClass: "bg-slate-700/60 text-slate-300 border-slate-600",
  },
  HELD_IN_ESCROW: {
    label: "Dana Ditahan Admin (Escrow)",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  RELEASED_TO_PARTNER: {
    label: "Sudah Dicairkan ke Mitra & Admin",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  REFUNDED: {
    label: "Refund 100% ke Pelanggan",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
};
