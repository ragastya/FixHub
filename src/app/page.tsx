import Link from "next/link";
import {
  ShieldCheck,
  Cpu,
  Lock,
  Wallet,
  Package,
  ArrowRight,
  CheckCircle2,
  Star,
  MapPin,
  Search,
} from "lucide-react";

const PILLARS = [
  {
    icon: Cpu,
    title: "AI Smart Pre-Diagnostics",
    desc: "Cek gejala (layar blank, kedipan CapsLock, overheat, baterai) sebelum ke bengkel. Dapatkan diagnosa awal dan estimasi harga transparan.",
    badge: "Pre-Service",
    color: "text-sky-400 bg-sky-500/10 border-sky-500/20",
  },
  {
    icon: Lock,
    title: "Digital Component Seal",
    desc: "Teknisi wajib mencatat & mengunci serial number RAM, SSD, Baterai, dan Motherboard secara read-only agar komponen asli tidak ditukar.",
    badge: "Anti-Kanibalisme",
    color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  },
  {
    icon: Wallet,
    title: "Escrow & E-Warranty",
    desc: "Dana pembayaran ditahan aman di rekening Escrow FixHub dan baru cair ke mitra setelah perangkat Anda terima & uji normal, lengkap dengan E-Warranty 30–90 hari.",
    badge: "Zero Risk",
    color: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  },
  {
    icon: Package,
    title: "B2B Sparepart Hub",
    desc: "Mitra teknisi mendapatkan akses katalog sparepart Original OEM & Grade A+ langsung dari distributor resmi dengan harga grosir terjamin.",
    badge: "Supply Chain",
    color: "text-violet-400 bg-violet-500/10 border-violet-500/20",
  },
];

const STEPS = [
  { num: "01", title: "Diagnosa AI", desc: "Pilih gejala & dapatkan rentang biaya transparan." },
  { num: "02", title: "Pilih Mitra & Escrow", desc: "Pilih teknisi terverifikasi & amankan dana di Escrow." },
  { num: "03", title: "Digital Seal", desc: "Serial number komponen asli dikunci read-only." },
  { num: "04", title: "Perbaikan & QC", desc: "Pantau progres real-time hingga lolos Quality Control." },
  { num: "05", title: "Cair & E-Warranty", desc: "Konfirmasi unit normal, garansi digital aktif otomatis." },
];

export default function HomePage() {
  return (
    <div className="bg-grid-pattern">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/80 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              Ekosistem Servis Gadget & Laptop Terproteksi Escrow
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl leading-tight">
              Servis Gadget{" "}
              <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
                Tanpa Was-Was
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
              Diagnosa Pasti, Harga Transparan, Garansi Terlindungi. Dilengkapi{" "}
              <strong className="text-white">AI Pre-Diagnostics</strong>,{" "}
              <strong className="text-white">Digital Component Seal</strong>{" "}
              anti-tukar sparepart, dan{" "}
              <strong className="text-white">Escrow Payment</strong>.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                href="/diagnose"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-xl shadow-emerald-500/20 hover:bg-emerald-400 transition"
              >
                <Cpu className="h-4 w-4" />
                Mulai Diagnosa AI Gratis
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/track/FXH-2612-1001"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-6 py-3.5 text-sm font-semibold text-slate-200 hover:border-emerald-500/40 hover:bg-slate-800 transition"
              >
                <Search className="h-4 w-4 text-emerald-400" />
                Lihat Demo Live Tracker & Seal
              </Link>
            </div>

            {/* Quick demo tracking pills */}
            <div className="pt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
              <span>Coba kode tracking aktif:</span>
              <Link
                href="/track/FXH-2612-1001"
                className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-emerald-300 hover:border-emerald-500/50"
              >
                FXH-2612-1001 (Menunggu Approval)
              </Link>
              <Link
                href="/track/FXH-2612-1002"
                className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-cyan-300 hover:border-cyan-500/50"
              >
                FXH-2612-1002 (E-Warranty Aktif)
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Technology Pillars */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              4 Pilar Teknologi FixHub
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Menghapus asimetri informasi, risiko kanibalisme komponen, dan ketidakpastian harga.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.title}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur transition hover:border-slate-700"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div className={`rounded-xl border p-2.5 ${p.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                      {p.badge}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-white">{p.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {p.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-slate-800/80 bg-slate-950/60 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              Alur Servis Terlindungi
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Semua tahapan tercatat secara digital dan dapat diaudit oleh pelanggan maupun teknisi.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((s) => (
              <div
                key={s.num}
                className="rounded-xl border border-slate-800 bg-slate-900/50 p-5"
              >
                <div className="font-mono text-xs font-bold text-emerald-400">
                  STEP {s.num}
                </div>
                <h3 className="mt-1.5 text-sm font-semibold text-white">
                  {s.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Ecosystem & Role Portals */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
                  <MapPin className="h-4 w-4" />
                  Hyperlocal Testbed: JGU & Depok
                </div>
                <h3 className="mt-2 text-xl font-bold text-white">
                  Mitra Teknisi Terkurasi
                </h3>
                <p className="mt-2 text-sm text-slate-400">
                  Setiap mitra melewati uji teknis BIOS POST, standar lem LCD, dan wajib mematuhi SOP Digital Component Seal.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    Depok TechCare Lab (4.9 <Star className="inline h-3.5 w-3.5 text-amber-400 fill-amber-400" />)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    Margonda MicroSolder Pro (4.8 <Star className="inline h-3.5 w-3.5 text-amber-400 fill-amber-400" />)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    Kalimulya FastFix (4.7 <Star className="inline h-3.5 w-3.5 text-amber-400 fill-amber-400" />)
                  </li>
                </ul>
              </div>
              <Link
                href="/diagnose"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-400 hover:text-emerald-300"
              >
                Booking Servis Sekarang <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex flex-col justify-between">
              <div>
                <div className="text-sky-400 text-xs font-semibold uppercase tracking-wider">
                  Untuk Bengkel & Teknisi
                </div>
                <h3 className="mt-2 text-xl font-bold text-white">
                  Portal Mitra & Digital Seal
                </h3>
                <p className="mt-2 text-sm text-slate-400">
                  Kelola antrean order, kunci serial number komponen pelanggan (read-only), ajukan harga final, dan terima pencairan Escrow otomatis.
                </p>
              </div>
              <Link
                href="/partner"
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-sm font-semibold text-sky-300 hover:bg-sky-500/20 transition"
              >
                Buka Portal Mitra <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex flex-col justify-between">
              <div>
                <div className="text-violet-400 text-xs font-semibold uppercase tracking-wider">
                  Supply Chain Resmi
                </div>
                <h3 className="mt-2 text-xl font-bold text-white">
                  B2B Sparepart Hub
                </h3>
                <p className="mt-2 text-sm text-slate-400">
                  Pesan LCD Grade A+, SSD NVMe, RAM, dan baterai OEM langsung dari distributor dengan harga grosir dan garansi resmi.
                </p>
              </div>
              <Link
                href="/spareparts"
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-2.5 text-sm font-semibold text-violet-300 hover:bg-violet-500/20 transition"
              >
                Jelajahi Katalog B2B <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
