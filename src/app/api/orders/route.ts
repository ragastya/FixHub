import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { enrichOrderWithInvoice, enrichOrdersWithInvoice } from "@/lib/order-invoice";

function generateTrackingCode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `FXH-2612-${num}`;
}

export async function GET(req: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const partnerId = searchParams.get("partnerId");

    const rawOrders = await prisma.repairOrder.findMany({
      where: partnerId ? { partnerId } : undefined,
      include: {
        partner: true,
        componentSeals: true,
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    const orders = await enrichOrdersWithInvoice(rawOrders);
    return NextResponse.json({ orders });
  } catch (error) {
    console.error("Orders GET error:", error);
    return NextResponse.json({ error: "Gagal memuat daftar order." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();

    const {
      customerName,
      customerPhone,
      customerEmail,
      deviceType,
      deviceBrand,
      deviceModel,
      selectedSymptoms,
      symptomNotes,
      aiDiagnosis,
      aiConfidence,
      estimatedMin,
      estimatedMax,
      warrantyDays,
      pickupMethod,
      pickupAddress,
      partnerId,
    } = body;

    if (!customerName || !customerPhone || !deviceBrand || !deviceModel || !partnerId) {
      return NextResponse.json(
        { error: "Data pelanggan, perangkat, dan mitra wajib diisi." },
        { status: 400 }
      );
    }

    let trackingCode = generateTrackingCode();
    const existing = await prisma.repairOrder.findUnique({ where: { trackingCode } });
    if (existing) {
      trackingCode = `FXH-2612-${Math.floor(10000 + Math.random() * 89999)}`;
    }

    const isPickup = pickupMethod !== "DROP_OFF";

    const created = await prisma.repairOrder.create({
      data: {
        trackingCode,
        customerName: String(customerName).trim(),
        customerPhone: String(customerPhone).trim(),
        customerEmail: customerEmail ? String(customerEmail).trim() : null,
        deviceType: String(deviceType || "LAPTOP"),
        deviceBrand: String(deviceBrand).trim(),
        deviceModel: String(deviceModel).trim(),
        symptoms: JSON.stringify(Array.isArray(selectedSymptoms) ? selectedSymptoms : []),
        symptomNotes: symptomNotes ? String(symptomNotes).trim() : null,
        aiDiagnosis: String(aiDiagnosis || "Pemeriksaan Hardware Menyeluruh"),
        aiConfidence: Number(aiConfidence || 85),
        estimatedMin: Number(estimatedMin || 150000),
        estimatedMax: Number(estimatedMax || 450000),
        warrantyDays: Number(warrantyDays || 60),
        pickupMethod: isPickup ? "INSURED_PICKUP" : "DROP_OFF",
        pickupFee: 0,
        pickupAddress: isPickup ? String(pickupAddress || "").trim() : null,
        partnerId: String(partnerId),
        status: "DIAGNOSED",
        escrowStatus: "UNPAID",
        timelineEvents: {
          create: {
            status: "DIAGNOSED",
            title: "Pesanan Baru Dibuat — Notifikasi Dikirim ke Mitra",
            description: `Kode pesanan ${trackingCode} masuk ke antrean bengkel mitra. Menunggu barang tiba di bengkel untuk pengecekan & Digital Seal.`,
            actor: "CUSTOMER",
          },
        },
      },
      include: {
        partner: true,
        timelineEvents: true,
      },
    });

    const order = await enrichOrderWithInvoice(created);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    console.error("Orders POST error:", error);
    return NextResponse.json({ error: "Gagal membuat order servis." }, { status: 500 });
  }
}
