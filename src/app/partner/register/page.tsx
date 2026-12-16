"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  Wrench,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  FileCheck2,
  Building2,
  CreditCard,
  Award,
} from "lucide-react";

const MANDATORY_TOOLS = [
  "ESD-Safe Mat & Gelang Anti-Statis (Wajib Keamanan Komponen)",
  "Multimeter Digital & DC Power Supply Variable",
  "Soldering Iron & Hot Air Rework Station Presisi",
  "Mikroskop Servis Digital / Magnifier Lamp",
  "Ultrasonic PCB Cleaner (Pembersih Korosi/Water Damage)",
  "Separator & Alat Pres LCD / Lem Standar Pabrikan",
];

export default function PartnerRegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Section 1: Account & KYC Identity
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [nikKtp, setNikKtp] = useState("");
  const [nibNumber, setNibNumber] = useState("");

  // Section 2: Workshop Info & Competence
  const [shopName, setShopName] = useState("");
  const [city, setCity] = useState("Depok");
  const [district, setDistrict] = useState("");
  const [address, setAddress] = useState("");
  const [specialty, setSpecialty] = useState("Laptop, Motherboard & Upgrade SSD/RAM");
  const [experienceYears, setExperienceYears] = useState("3");
  const [certifications, setCertifications] = useState("");

  // Section 3: Mandatory Tooling Audit
  const [toolsChecklist, setToolsChecklist] = useState<string[]>([
    MANDATORY_TOOLS[0],
    MANDATORY_TOOLS[1],
    MANDATORY_TOOLS[2],
  ]);

  // Section 4: Payout Bank Verification
  const [bankName, setBankName] = useState("BCA");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountHolder, setBankAccountHolder] = useState("");

  // Section 5: SOP & Integrity Agreement
  const [sopAgreed, setSopAgreed] = useState(false);

  function toggleTool(tool: string) {
    setToolsChecklist((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portal: "PARTNER",
          name,
          email,
          phone,
          password,
          nikKtp,
          nibNumber,
          shopName,
          city,
          district,
          address,
          specialty,
          experienceYears: Number(experienceYears || 1),
          certifications,
          toolsChecklist,
          bankName,
          bankAccountNumber,
          bankAccountHolder: bankAccountHolder || name,
          sopAgreed,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim pendaftaran mitra.");
      router.push("/partner");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex items-start gap-4">
        <Image
          src="/icons/logo-partner.jpg"
          alt="FixHub Mitra Logo"
          width={56}
          height={56}
          className="h-14 w-14 shrink-0 rounded-2xl object-cover shadow-lg shadow-emerald-500/20"
        />
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
            <Wrench className="h-3.5 w-3.5" />
            Pendaftaran &amp; Kurasi Resmi FixHub Mitra
          </span>
          <h1 className="mt-2 text-3xl font-bold text-white">
            Bergabung Menjadi Bengkel Mitra Terverifikasi
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Berdasarkan standar industri marketplace jasa teknis (KYC/KYB, audit peralatan kerja, dan komitmen garansi), lengkapi persyaratan di bawah agar pendaftaran Anda dikurasi oleh <strong>FixHub Admin</strong>.
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-300">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: 5 Industry Requirements Guide */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-sky-500/30 bg-slate-900/80 p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-sky-300">
              5 Syarat Wajib Pendaftaran Mitra
            </h2>

            <div className="space-y-3.5 text-xs text-slate-300">
              <div className="flex items-start gap-2.5">
                <FileCheck2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white">1. Verifikasi Identitas (KYC &amp; NIB)</strong>
                  <p className="text-slate-400 mt-0.5">
                    Wajib mengisi 16 digit NIK KTP aktif penanggung jawab bengkel serta NIB/SKU (jika berbadan usaha) untuk keamanan hukum pelanggan.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Award className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white">2. Kompetensi &amp; Sertifikasi Teknis</strong>
                  <p className="text-slate-400 mt-0.5">
                    Pengalaman minimal 1 tahun di bidang perbaikan gadget/laptop beserta sertifikat pelatihan (BNSP/kursus teknis) atau portofolio bengkel.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Wrench className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white">3. Standar Peralatan Kerja (Min. 3 Alat)</strong>
                  <p className="text-slate-400 mt-0.5">
                    Memiliki workstation standar anti-statis (ESD Mat), Multimeter/DC Power Supply, serta Soldering/Hot Air Station presisi.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <CreditCard className="h-4 w-4 text-violet-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white">4. Rekening Pencairan Valid (Cash Out)</strong>
                  <p className="text-slate-400 mt-0.5">
                    Rekening Bank atau E-Wallet Bisnis atas nama pemilik resmi untuk pencairan dana Escrow.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white">5. Pakta Integritas SOP FixHub</strong>
                  <p className="text-slate-400 mt-0.5">
                    Wajib mencatat Digital Component Seal (anti-kanibalisme part), menjaga privasi data perangkat pelanggan, dan memberi E-Warranty 30–90 hari.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-xs text-slate-400">
            Sudah pernah mendaftar?{" "}
            <Link href="/partner/login" className="font-semibold text-sky-400 hover:underline">
              Masuk ke FixHub Mitra →
            </Link>
          </div>
        </div>

        {/* Right: Multi-Section Registration Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-7 space-y-6"
        >
          {/* 1. Data Diri & KYC */}
          <div className="space-y-3.5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-emerald-400" />
              1. Identitas Pemilik / Teknisi Utama (KYC)
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Nama Lengkap Sesuai KTP *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Hendro Kusuma"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!bankAccountHolder) setBankAccountHolder(e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  NIK KTP (Wajib 16 Digit) *
                </label>
                <input
                  type="text"
                  required
                  maxLength={16}
                  placeholder="3276xxxxxxxxxxxx"
                  value={nikKtp}
                  onChange={(e) => setNikKtp(e.target.value.replace(/\D/g, ""))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Email Login Mitra *</label>
                <input
                  type="email"
                  required
                  placeholder="bengkel@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  No. WhatsApp Aktif *
                </label>
                <input
                  type="text"
                  required
                  placeholder="0813-xxxx-xxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Kata Sandi Akun (Min. 6 Karakter) *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Nomor NIB / Izin Usaha (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: 9120300881234"
                  value={nibNumber}
                  onChange={(e) => setNibNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 font-mono text-sm text-white"
                />
              </div>
            </div>
          </div>

          {/* 2. Profil Bengkel & Kompetensi */}
          <div className="space-y-3.5 border-t border-slate-800 pt-5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Building2 className="h-4 w-4 text-sky-400" />
              2. Profil Bengkel &amp; Sertifikasi Keahlian
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label className="block text-xs text-slate-300 mb-1">Nama Bengkel / Toko *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Beji Laptop Lab"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Kota / Kabupaten *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Kecamatan / Area *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Margonda / Beji"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Alamat Lengkap Lokasi Bengkel *
              </label>
              <input
                type="text"
                required
                placeholder="Nama jalan, nomor ruko/rumah, patokan..."
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-300 mb-1">Spesialisasi Utama *</label>
                <input
                  type="text"
                  required
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Pengalaman (Tahun) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Sertifikat Keahlian / Pelatihan / Portofolio Teknis
              </label>
              <input
                type="text"
                placeholder="Contoh: Sertifikat BNSP Teknisi Elektronika / Kursus Micro-Soldering Laptop"
                value={certifications}
                onChange={(e) => setCertifications(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
              />
            </div>
          </div>

          {/* 3. Checklist Peralatan Wajib */}
          <div className="space-y-3 border-t border-slate-800 pt-5">
            <h3 className="text-sm font-bold text-white flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-amber-400" />
                3. Audit Kelengkapan Peralatan Servis Bengkel
              </span>
              <span className="text-xs font-normal text-sky-300">
                Terpilih: {toolsChecklist.length} (Min. 3)
              </span>
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {MANDATORY_TOOLS.map((tool) => {
                const checked = toolsChecklist.includes(tool);
                return (
                  <button
                    key={tool}
                    type="button"
                    onClick={() => toggleTool(tool)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left text-xs transition ${
                      checked
                        ? "border-sky-500/60 bg-sky-500/10 text-white"
                        : "border-slate-800 bg-slate-950/60 text-slate-400"
                    }`}
                  >
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 mt-0.5 ${
                        checked ? "text-sky-400" : "text-slate-600"
                      }`}
                    />
                    <span>{tool}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Rekening Bank Pencairan */}
          <div className="space-y-3 border-t border-slate-800 pt-5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-violet-400" />
              4. Rekening Bank / E-Wallet Pencairan Dana (Cash Out)
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Bank / E-Wallet *</label>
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
                <label className="block text-xs text-slate-300 mb-1">Nomor Rekening *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 7120998812"
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Atas Nama Pemilik *</label>
                <input
                  type="text"
                  required
                  placeholder="Sesuai KTP"
                  value={bankAccountHolder}
                  onChange={(e) => setBankAccountHolder(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
                />
              </div>
            </div>
          </div>

          {/* 5. Pakta Integritas SOP */}
          <div className="space-y-4 border-t border-slate-800 pt-5">
            <label className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={sopAgreed}
                onChange={(e) => setSopAgreed(e.target.checked)}
                className="mt-1 h-4 w-4 accent-emerald-500"
              />
              <span className="text-xs text-slate-200 leading-relaxed">
                <strong>Pakta Integritas SOP FixHub Mitra:</strong> Saya menyatakan seluruh data identitas KYC &amp; peralatan kerja benar, bersedia mematuhi kewajiban{" "}
                <strong>Digital Component Seal</strong> (dilarang keras menukar/kanibalisme komponen pelanggan), menjaga kerahasiaan data pribadi pelanggan, serta memberikan garansi pengerjaan{" "}
                <strong>E-Warranty 30–90 hari</strong>.
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-sky-400 px-5 py-3.5 text-sm font-extrabold text-slate-950 hover:bg-sky-300 disabled:opacity-50 transition"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Mengirim Berkas Kurasi ke Admin FixHub...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-5 w-5" />
                  Kirim Pendaftaran &amp; Ajukan Kurasi FixHub Mitra
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
