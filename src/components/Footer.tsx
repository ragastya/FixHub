import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-800/80 bg-[#050913] py-10 text-slate-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
                <ShieldCheck className="h-4 w-4 stroke-[2.4]" />
              </div>
              <span className="text-base font-bold text-white">
                Fix<span className="text-emerald-400">Hub</span> Ecosystem
              </span>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-slate-400">
              Ekosistem terpisah untuk Pelanggan (<strong>FixHub</strong>), Bengkel &amp; Teknisi (<strong>FixHub Mitra</strong>), serta Tata Kelola &amp; Kurasi (<strong>FixHub Admin</strong>).
            </p>
            <p className="text-xs text-slate-500">
              Proyek UAS Technopreneurship • Teknik Informatika, Jakarta Global University (JGU)
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-3">
              FixHub (Pelanggan)
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/diagnose" className="hover:text-emerald-400 transition">
                  Diagnosa AI &amp; Booking
                </Link>
              </li>
              <li>
                <Link href="/track" className="hover:text-emerald-400 transition">
                  Pesanan &amp; Lacak Escrow
                </Link>
              </li>
              <li>
                <Link href="/profile" className="hover:text-emerald-400 transition">
                  Profil Pelanggan
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400 mb-3">
              FixHub Mitra &amp; Admin
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/partner" className="hover:text-sky-400 transition">
                  Web FixHub Mitra (Login)
                </Link>
              </li>
              <li>
                <Link href="/partner/register" className="hover:text-sky-400 transition">
                  Daftar &amp; Syarat Kurasi Mitra
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-amber-400 transition">
                  Web FixHub Admin (Kurasi)
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
