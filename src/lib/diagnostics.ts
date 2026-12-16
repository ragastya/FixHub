export type DeviceType = "LAPTOP" | "SMARTPHONE" | "TABLET";

export interface SymptomOption {
  id: string;
  label: string;
  deviceTypes: DeviceType[];
  diagnosisTitle: string;
  explanation: string;
  recommendedAction: string;
  minCost: number;
  maxCost: number;
  estimatedDuration: string;
  warrantyDays: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  keywords: string[];
}

export const SYMPTOM_CATALOG: SymptomOption[] = [
  {
    id: "blank_capslock_blink",
    label: "Layar gelap (Blank) tapi lampu power & CapsLock berkedip",
    deviceTypes: ["LAPTOP"],
    diagnosisTitle: "Kegagalan POST Memory (RAM Kotor / Longgar / Rusak)",
    explanation:
      "Pola kedipan CapsLock disertai kipas menyala menandakan sistem gagal melewati inisialisasi RAM saat booting BIOS.",
    recommendedAction:
      "Pembersihan pin RAM dengan contact cleaner, uji slot DIMM, atau penggantian modul RAM DDR4/DDR5.",
    minCost: 120000,
    maxCost: 480000,
    estimatedDuration: "3–6 Jam",
    warrantyDays: 60,
    riskLevel: "LOW",
    keywords: ["capslock", "kedip", "blink", "ram", "blank", "beep", "post"],
  },
  {
    id: "overheat_shutdown",
    label: "Cepat panas (Overheat), kipas bising, atau mati mendadak",
    deviceTypes: ["LAPTOP", "SMARTPHONE", "TABLET"],
    diagnosisTitle: "Thermal Paste Kering & Penumpukan Debu Heatsink / PMIC",
    explanation:
      "Suhu prosesor/GPU melewati ambang batas aman (>95°C) sehingga sistem memicu thermal shutdown otomatis untuk melindungi chip.",
    recommendedAction:
      "Deep cleaning fan & heatsink serta repaste menggunakan thermal paste konduktivitas tinggi.",
    minCost: 150000,
    maxCost: 350000,
    estimatedDuration: "1 Hari Kerja",
    warrantyDays: 30,
    riskLevel: "LOW",
    keywords: ["panas", "overheat", "kipas", "fan", "mati mendadak", "throttle"],
  },
  {
    id: "lcd_cracked_lines",
    label: "Layar retak, bergaris, dead pixel, atau berkedip",
    deviceTypes: ["LAPTOP", "SMARTPHONE", "TABLET"],
    diagnosisTitle: "Kerusakan Panel LCD / OLED atau Kabel Fleksibel Display",
    explanation:
      "Garis vertikal/horizontal atau retakan panel menandakan kerusakan matriks display fisik atau jalur fleksibel eDP/MIPI.",
    recommendedAction:
      "Pengecekan konektor fleksibel terlebih dahulu sebelum penggantian panel LCD/OLED Grade A+ / OEM.",
    minCost: 450000,
    maxCost: 1650000,
    estimatedDuration: "1–2 Hari Kerja",
    warrantyDays: 90,
    riskLevel: "MEDIUM",
    keywords: ["retak", "pecah", "garis", "lcd", "oled", "layar", "touchscreen"],
  },
  {
    id: "no_boot_ssd",
    label: "Booting gagal / 'No Bootable Device' / OS sangat lambat",
    deviceTypes: ["LAPTOP"],
    diagnosisTitle: "Degradasi SSD NVMe/SATA atau Korupsi Bootloader OS",
    explanation:
      "Storage mengalami bad sector / health kritis (<20%) atau partisi EFI korup sehingga sistem tidak dapat memuat sistem operasi.",
    recommendedAction:
      "Backup data darurat, uji kesehatan S.M.A.R.T storage, dan penggantian SSD NVMe + instalasi ulang bersih.",
    minCost: 175000,
    maxCost: 850000,
    estimatedDuration: "1 Hari Kerja",
    warrantyDays: 90,
    riskLevel: "MEDIUM",
    keywords: ["boot", "ssd", "hdd", "lambat", "lemot", "blue screen", "bsod"],
  },
  {
    id: "battery_drain_swollen",
    label: "Baterai cepat habis, drop di 30%, atau casing terangkat (kembung)",
    deviceTypes: ["LAPTOP", "SMARTPHONE", "TABLET"],
    diagnosisTitle: "Degradasi Sel Baterai Lithium-Ion / IC Charging",
    explanation:
      "Sel baterai sudah melewati siklus pakai optimal atau mengalami pembengkakan gas internal yang berisiko menekan motherboard/LCD.",
    recommendedAction:
      "Penggantian baterai baru Original/OEM bergaransi + kalibrasi pengisian daya.",
    minCost: 250000,
    maxCost: 750000,
    estimatedDuration: "3–6 Jam",
    warrantyDays: 90,
    riskLevel: "MEDIUM",
    keywords: ["baterai", "battery", "kembung", "drop", "boros", "charge", "cas"],
  },
  {
    id: "dead_no_power",
    label: "Mati total (Tidak ada lampu indikator sama sekali saat dicas)",
    deviceTypes: ["LAPTOP", "SMARTPHONE", "TABLET"],
    diagnosisTitle: "Short Circuit Jalur Daya Utama / Kerusakan IC Power (PMIC)",
    explanation:
      "Tidak adanya respons arus saat adaptor dipasang mengindikasikan korsleting pada kapasitor jalur 19V/VBUS atau kegagalan IC Power.",
    recommendedAction:
      "Inspeksi mikroskop & pengukuran impedansi motherboard/logic board untuk perbaikan jalur daya.",
    minCost: 350000,
    maxCost: 1250000,
    estimatedDuration: "2–4 Hari Kerja",
    warrantyDays: 60,
    riskLevel: "HIGH",
    keywords: ["mati total", "matot", "tidak nyala", "short", "ic power", "korslet"],
  },
  {
    id: "water_spill",
    label: "Terkena tumpahan air / kopi / kehujanan",
    deviceTypes: ["LAPTOP", "SMARTPHONE", "TABLET"],
    diagnosisTitle: "Risiko Oksidasi & Korosi Jalur PCB Akibat Cairan",
    explanation:
      "Cairan meninggalkan residu mineral konduktif yang dapat memicu korosi mikro dan short circuit permanen bila terus dialiri listrik.",
    recommendedAction:
      "Ultrasonic PCB cleaning segera, pengeringan terkontrol, dan pengecekan ulang komponen terdampak.",
    minCost: 250000,
    maxCost: 950000,
    estimatedDuration: "1–3 Hari Kerja",
    warrantyDays: 30,
    riskLevel: "HIGH",
    keywords: ["air", "kopi", "tumpah", "basah", "hujan", "korosi"],
  },
  {
    id: "keyboard_port_issue",
    label: "Sebagian tombol keyboard tidak berfungsi / Port USB-C longgar",
    deviceTypes: ["LAPTOP", "SMARTPHONE", "TABLET"],
    diagnosisTitle: "Kerusakan Membran Keyboard atau Konektor Port I/O",
    explanation:
      "Pin konektor port pengisian/data mengalami keausan mekanis atau jalur matriks keyboard terputus.",
    recommendedAction:
      "Penggantian modul keyboard atau solder ulang/ganti port USB-C presisi.",
    minCost: 180000,
    maxCost: 550000,
    estimatedDuration: "1 Hari Kerja",
    warrantyDays: 60,
    riskLevel: "LOW",
    keywords: ["keyboard", "tombol", "port", "usb", "type-c", "longgar", "charging"],
  },
];

export interface DiagnosticInput {
  deviceType: DeviceType;
  deviceBrand: string;
  deviceModel: string;
  selectedSymptoms: string[];
  symptomNotes?: string;
}

export interface DiagnosticResult {
  primaryDiagnosis: string;
  confidence: number;
  explanation: string;
  recommendedAction: string;
  estimatedMin: number;
  estimatedMax: number;
  estimatedDuration: string;
  warrantyDays: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  secondaryPossibilities: Array<{ title: string; probability: number }>;
}

const PREMIUM_BRANDS = ["apple", "macbook", "iphone", "ipad", "rog", "alienware", "thinkpad", "xps", "surface"];

export function runSmartDiagnostics(input: DiagnosticInput): DiagnosticResult {
  const notesLower = (input.symptomNotes || "").toLowerCase();
  const brandLower = input.deviceBrand.toLowerCase();
  const isPremiumBrand = PREMIUM_BRANDS.some((b) => brandLower.includes(b) || input.deviceModel.toLowerCase().includes(b));

  const scored = SYMPTOM_CATALOG.filter((item) => item.deviceTypes.includes(input.deviceType)).map((item) => {
    let score = 0;
    if (input.selectedSymptoms.includes(item.id)) {
      score += 55;
    }
    for (const kw of item.keywords) {
      if (notesLower.includes(kw)) {
        score += 15;
      }
    }
    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0]?.score > 0 ? scored[0].item : SYMPTOM_CATALOG[0];
  const topScore = scored[0]?.score ?? 40;

  const confidence = Math.min(96, Math.max(68, 62 + Math.round(topScore * 0.42)));
  const multiplier = isPremiumBrand ? 1.25 : 1.0;

  // Combine cost if multiple distinct symptoms selected
  const selectedItems = scored.filter((s) => input.selectedSymptoms.includes(s.item.id)).map((s) => s.item);
  let minCost = top.minCost;
  let maxCost = top.maxCost;

  if (selectedItems.length > 1) {
    const extra = selectedItems.slice(1).reduce((acc, cur) => acc + Math.round(cur.minCost * 0.4), 0);
    minCost = Math.round((minCost + extra * 0.5) * multiplier);
    maxCost = Math.round((maxCost + extra) * multiplier);
  } else {
    minCost = Math.round(minCost * multiplier);
    maxCost = Math.round(maxCost * multiplier);
  }

  const secondaryPossibilities = scored
    .slice(1, 3)
    .filter((s) => s.item.id !== top.id)
    .map((s, idx) => ({
      title: s.item.diagnosisTitle,
      probability: Math.max(12, Math.min(34, (idx === 0 ? 28 : 16) + (s.score > 0 ? 6 : 0))),
    }));

  return {
    primaryDiagnosis: top.diagnosisTitle,
    confidence,
    explanation: top.explanation,
    recommendedAction: top.recommendedAction,
    estimatedMin: Math.round(minCost / 5000) * 5000,
    estimatedMax: Math.round(maxCost / 5000) * 5000,
    estimatedDuration: top.estimatedDuration,
    warrantyDays: top.warrantyDays,
    riskLevel: top.riskLevel,
    secondaryPossibilities,
  };
}
