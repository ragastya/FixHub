import crypto from "crypto";
import { prisma } from "./prisma";
import { saveOrderInvoiceFields } from "./order-invoice";

function makeSealHash(orderCode: string, componentType: string, serialNumber: string) {
  return crypto
    .createHash("sha256")
    .update(`${orderCode}:${componentType}:${serialNumber}`)
    .digest("hex")
    .slice(0, 16)
    .toUpperCase();
}

let activeSeedPromise: Promise<void> | null = null;

export async function ensureSeeded() {
  if (!activeSeedPromise) {
    activeSeedPromise = runSeed()
      .catch((err) => {
        console.error("Seed error:", err);
      })
      .finally(() => {
        activeSeedPromise = null;
      });
  }
  return activeSeedPromise;
}

async function runSeed() {
  let partners = await prisma.partner.findMany({ orderBy: { createdAt: "asc" } });
  if (partners.length === 0) {
    partners = await Promise.all([
    prisma.partner.create({
      data: {
        name: "Rizky Pratama",
        shopName: "Depok TechCare Lab",
        city: "Depok",
        district: "Grand Depok City (Dekat JGU)",
        address: "Jl. Boulevard Grand Depok City No. 18, Depok",
        phone: "0812-8890-1122",
        specialty: "Laptop Gaming, BIOS & Motherboard",
        rating: 4.9,
        reviewCount: 142,
        verified: true,
        isPro: true,
      },
    }),
    prisma.partner.create({
      data: {
        name: "Andi Wijaya",
        shopName: "Margonda MicroSolder Pro",
        city: "Depok",
        district: "Margonda Raya",
        address: "Jl. Margonda Raya No. 245, Pondok Cina, Depok",
        phone: "0813-4455-7788",
        specialty: "Smartphone LCD, IC Power & Apple MacBook",
        rating: 4.8,
        reviewCount: 98,
        verified: true,
        isPro: true,
      },
    }),
    prisma.partner.create({
      data: {
        name: "Budi Santoso",
        shopName: "Kalimulya FastFix",
        city: "Depok",
        district: "Kalimulya / JGU",
        address: "Jl. Raya Kalimulya No. 77, Cilodong, Depok",
        phone: "0857-1234-5678",
        specialty: "Upgrade SSD/RAM, Cleaning & Keyboard",
        rating: 4.7,
        reviewCount: 64,
        verified: true,
        isPro: false,
      },
    }),
    prisma.partner.create({
      data: {
        name: "Siti Rahmawati",
        shopName: "Jaksel Gadget Clinic",
        city: "Jakarta Selatan",
        district: "Lenteng Agung",
        address: "Jl. Lenteng Agung Raya No. 102, Jagakarsa",
        phone: "0821-9988-3344",
        specialty: "Tablet, iPad, Baterai & Water Damage",
        rating: 4.9,
        reviewCount: 115,
        verified: true,
        isPro: true,
      },
      }),
    ]);
  }

  const sparepartCount = await prisma.sparepart.count();
  if (sparepartCount === 0) {
    await prisma.sparepart.createMany({
    data: [
      {
        sku: "SP-SSD-NVME-512",
        name: "SSD NVMe Gen4 512GB M.2 2280 (OEM Grade A+)",
        category: "SSD",
        grade: "ORIGINAL_OEM",
        compatibleWith: "Laptop & Ultrabook M.2 NVMe",
        wholesalePrice: 485000,
        retailEstimate: 650000,
        stock: 34,
        warrantyMonths: 36,
        supplierName: "PT Nusantara Memory Distro",
      },
      {
        sku: "SP-RAM-DDR4-16G",
        name: "RAM SODIMM DDR4 16GB 3200MHz",
        category: "RAM",
        grade: "ORIGINAL_OEM",
        compatibleWith: "Laptop Intel Gen 10–13 / AMD Ryzen",
        wholesalePrice: 390000,
        retailEstimate: 540000,
        stock: 28,
        warrantyMonths: 36,
        supplierName: "PT Nusantara Memory Distro",
      },
      {
        sku: "SP-LCD-156-FHD",
        name: "Panel LCD 15.6\" FHD IPS 144Hz 40-Pin",
        category: "LCD",
        grade: "GRADE_A_PLUS",
        compatibleWith: "Asus TUF, Acer Nitro, Lenovo LOQ/Legion",
        wholesalePrice: 790000,
        retailEstimate: 1150000,
        stock: 15,
        warrantyMonths: 6,
        supplierName: "IndoDisplay Official",
      },
      {
        sku: "SP-BAT-LNV-57WH",
        name: "Baterai Laptop Original 57Wh (L20M3PF0)",
        category: "BATTERY",
        grade: "ORIGINAL_OEM",
        compatibleWith: "Lenovo IdeaPad / ThinkBook Series",
        wholesalePrice: 410000,
        retailEstimate: 590000,
        stock: 22,
        warrantyMonths: 12,
        supplierName: "PowerCell Indonesia",
      },
      {
        sku: "SP-THM-MX6-4G",
        name: "Thermal Paste High-Conductivity 4g + Pad",
        category: "THERMAL_TOOLS",
        grade: "ORIGINAL_OEM",
        compatibleWith: "Universal CPU / GPU Laptop & Console",
        wholesalePrice: 95000,
        retailEstimate: 150000,
        stock: 60,
        warrantyMonths: 12,
        supplierName: "CoolTech Supply",
      },
      {
        sku: "SP-LCD-IP13-OLED",
        name: "OLED Display Assembly iPhone 13 / 13 Pro",
        category: "LCD",
        grade: "GRADE_A_PLUS",
        compatibleWith: "iPhone 13 Series (TrueTone Ready)",
        wholesalePrice: 1180000,
        retailEstimate: 1650000,
        stock: 11,
        warrantyMonths: 6,
        supplierName: "IndoDisplay Official",
      },
    ],
  });
  }

  const existingDemo1 = await prisma.repairOrder.findUnique({
    where: { trackingCode: "FXH-2612-1001" },
  });
  if (existingDemo1) return;

  // Sample Order 1: Mitra sudah hitung via Kalkulator Mitra (Barang 95rb + Jasa 105rb + Ongkir Balik 20rb = 220rb, +12% Admin 26.400 = Total 246.400)
  const order1Code = "FXH-2612-1001";
  const order1 = await prisma.repairOrder.create({
    data: {
      trackingCode: order1Code,
      customerName: "Nadia Putri",
      customerPhone: "0812-3456-7890",
      customerEmail: "nadia.putri@jgu.ac.id",
      deviceType: "LAPTOP",
      deviceBrand: "Lenovo",
      deviceModel: "IdeaPad Slim 5 14",
      symptoms: JSON.stringify(["blank_capslock_blink"]),
      symptomNotes: "Layar gelap saat dinyalakan sebelum presentasi kuliah, lampu CapsLock berkedip.",
      aiDiagnosis: "Kegagalan POST Memory (RAM Kotor / Longgar / Rusak)",
      aiConfidence: 91,
      estimatedMin: 120000,
      estimatedMax: 480000,
      partnerPayout: 220000,
      platformFee: 26400,
      finalQuote: 246400,
      pickupMethod: "INSURED_PICKUP",
      pickupFee: 0,
      pickupAddress: "Jl. Boulevard Grand Depok City (Dekat Kampus JGU)",
      status: "WAITING_QUOTE_APPROVAL",
      escrowStatus: "UNPAID",
      partnerId: partners[0].id,
      warrantyDays: 60,
    },
  });

  await saveOrderInvoiceFields(order1.id, {
    partCost: 95000,
    laborCost: 105000,
    returnShippingFee: 20000,
    damageReport: "Pin slot RAM DDR4 sedikit teroksidasi & thermal paste prosesor sudah kering.",
    partsToReplace: "Thermal Paste Arctic MX-6 (4g) + Contact Cleaner",
  });

  await prisma.componentSeal.createMany({
    data: [
      {
        orderId: order1.id,
        componentType: "SSD_STORAGE",
        brandSpec: "Samsung PM9B1 512GB NVMe",
        serialNumber: "S64HNE0R812491",
        conditionNote: "Original terpasang, segel baut utuh (Health 94%)",
        sealHash: makeSealHash(order1Code, "SSD_STORAGE", "S64HNE0R812491"),
      },
      {
        orderId: order1.id,
        componentType: "RAM",
        brandSpec: "SK Hynix 16GB DDR4 3200MHz",
        serialNumber: "HYN-3200-88412A",
        conditionNote: "Pin slot sedikit teroksidasi, komponen asli utuh",
        sealHash: makeSealHash(order1Code, "RAM", "HYN-3200-88412A"),
      },
      {
        orderId: order1.id,
        componentType: "BATTERY",
        brandSpec: "Lenovo L20M3PF0 57Wh",
        serialNumber: "BAT-LNV-992014",
        conditionNote: "Fisik tidak kembung, Cycle Count 184",
        sealHash: makeSealHash(order1Code, "BATTERY", "BAT-LNV-992014"),
      },
    ],
  });

  await prisma.timelineEvent.createMany({
    data: [
      {
        orderId: order1.id,
        status: "DIAGNOSED",
        title: "Diagnosa Awal AI Selesai",
        description: "Estimasi awal Rp 120.000 – Rp 480.000 tercatat.",
        actor: "SYSTEM",
      },
      {
        orderId: order1.id,
        status: "PICKED_UP",
        title: "Unit Tiba di Depok TechCare Lab",
        description: "Perangkat diterima teknisi Rizky Pratama untuk pengecekan fisik.",
        actor: "PARTNER",
      },
      {
        orderId: order1.id,
        status: "DIGITAL_SEAL_LOCKED",
        title: "Digital Component Seal Dikunci (Read-Only)",
        description: "3 komponen utama (SSD, RAM, Baterai) telah dicatat serial number-nya.",
        actor: "PARTNER",
      },
      {
        orderId: order1.id,
        status: "WAITING_QUOTE_APPROVAL",
        title: "Rincian Kalkulator Mitra Diajukan: Rp 246.400",
        description:
          "Barang Rp 95.000 + Jasa Rp 105.000 + Ongkir Balik Rp 20.000 (Hak Mitra Rp 220.000) + Biaya Admin FixHub 12% (Rp 26.400). Menunggu pelanggan bayar ke Escrow.",
        actor: "PARTNER",
      },
    ],
  });

  // Sample Order 2: Completed (Barang 100rb + Jasa 150rb + Ongkir 0 = Mitra 250rb, +12% Admin 30rb = Total Pelanggan 280rb)
  const order2Code = "FXH-2612-1002";
  const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
  const order2 = await prisma.repairOrder.create({
    data: {
      trackingCode: order2Code,
      customerName: "Bagas Prakoso",
      customerPhone: "0819-8765-4321",
      customerEmail: "bagas@student.jgu.ac.id",
      deviceType: "LAPTOP",
      deviceBrand: "Asus",
      deviceModel: "ROG Zephyrus G14",
      symptoms: JSON.stringify(["overheat_shutdown"]),
      symptomNotes: "Suhu CPU tembus 98C saat render video.",
      aiDiagnosis: "Thermal Paste Kering & Penumpukan Debu Heatsink / PMIC",
      aiConfidence: 94,
      estimatedMin: 185000,
      estimatedMax: 440000,
      partnerPayout: 250000,
      platformFee: 30000,
      finalQuote: 280000,
      pickupMethod: "DROP_OFF",
      pickupFee: 0,
      status: "COMPLETED",
      escrowStatus: "RELEASED_TO_PARTNER",
      paymentMethod: "MIDTRANS_SNAP",
      warrantyDays: 90,
      warrantyExpiresAt: expiresAt,
      warrantyCode: "EWR-2612-1002",
      partnerId: partners[0].id,
    },
  });

  await saveOrderInvoiceFields(order2.id, {
    partCost: 100000,
    laborCost: 150000,
    returnShippingFee: 0,
    damageReport: "Heatsink tertutup debu tebal & thermal compound GPU mengering.",
    partsToReplace: "High-Conductivity Thermal Compound & Thermal Pad VRM",
  });

  await prisma.componentSeal.createMany({
    data: [
      {
        orderId: order2.id,
        componentType: "SSD_STORAGE",
        brandSpec: "WD Black SN740 1TB NVMe",
        serialNumber: "WDC-SN740-771290",
        conditionNote: "Original utuh, tidak dibongkar",
        sealHash: makeSealHash(order2Code, "SSD_STORAGE", "WDC-SN740-771290"),
      },
      {
        orderId: order2.id,
        componentType: "RAM",
        brandSpec: "Crucial 16GB DDR5 4800MHz",
        serialNumber: "CRU-D5-441098",
        conditionNote: "Original utuh, teruji normal",
        sealHash: makeSealHash(order2Code, "RAM", "CRU-D5-441098"),
      },
    ],
  });

  await prisma.timelineEvent.createMany({
    data: [
      {
        orderId: order2.id,
        status: "DIAGNOSED",
        title: "Diagnosa Awal AI Selesai",
        description: "Estimasi Rp 185.000 – Rp 440.000.",
        actor: "SYSTEM",
      },
      {
        orderId: order2.id,
        status: "COMPLETED",
        title: "Servis Tuntas & Dana Escrow Cair",
        description:
          "Dari total Rp 280.000: Cair utuh ke Mitra = Rp 250.000 (Barang Rp 100.000 + Jasa Rp 150.000) & Fee Admin FixHub 12% = Rp 30.000. Garansi 90 hari aktif.",
        actor: "CUSTOMER",
      },
    ],
  });

  await prisma.escrowTransaction.createMany({
    data: [
      {
        orderId: order2.id,
        type: "DEPOSIT",
        amount: 280000,
        gateway: "MIDTRANS_SNAP",
        referenceId: "MID-ESC-884120",
        status: "SUCCESS",
      },
      {
        orderId: order2.id,
        type: "RELEASE",
        amount: 280000,
        platformFee: 30000,
        partnerPayout: 250000,
        gateway: "MIDTRANS_SNAP",
        referenceId: "MID-REL-884121",
        status: "SUCCESS",
      },
    ],
  });
}
