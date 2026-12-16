import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPortalSession } from "@/lib/auth-curation";

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const trackingCode = code.toUpperCase();
    const body = await req.json();

    const { componentType, brandSpec, serialNumber, conditionNote } = body;
    if (!componentType || !brandSpec || !serialNumber) {
      return NextResponse.json(
        { error: "Tipe komponen, merek/spek, dan serial number wajib diisi." },
        { status: 400 }
      );
    }

    const order = await prisma.repairOrder.findUnique({
      where: { trackingCode },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Order tidak ditemukan." },
        { status: 404 }
      );
    }

    const [partnerSession, adminSession] = await Promise.all([
      getPortalSession("PARTNER"),
      getPortalSession("ADMIN"),
    ]);
    if (!adminSession.user && partnerSession.user?.partnerId !== order.partnerId) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Mitra Bengkel pemilik order yang dapat mengunci Digital Seal." },
        { status: 403 }
      );
    }

    const sealHash = crypto
      .createHash("sha256")
      .update(`${trackingCode}:${componentType}:${serialNumber}:${Date.now()}`)
      .digest("hex")
      .slice(0, 16)
      .toUpperCase();

    const seal = await prisma.componentSeal.create({
      data: {
        orderId: order.id,
        componentType: String(componentType),
        brandSpec: String(brandSpec).trim(),
        serialNumber: String(serialNumber).trim().toUpperCase(),
        conditionNote: String(conditionNote || "Komponen asli utuh terverifikasi").trim(),
        sealHash,
      },
    });

    const shouldAdvanceStatus =
      order.status === "DIAGNOSED" || order.status === "PICKED_UP";

    await prisma.repairOrder.update({
      where: { id: order.id },
      data: {
        ...(shouldAdvanceStatus ? { status: "DIGITAL_SEAL_LOCKED" } : {}),
        timelineEvents: {
          create: {
            status: shouldAdvanceStatus ? "DIGITAL_SEAL_LOCKED" : order.status,
            title: `Digital Seal Dikunci: ${componentType}`,
            description: `${brandSpec} (S/N: ${String(serialNumber).trim().toUpperCase()}) • Hash: ${sealHash}`,
            actor: "PARTNER",
          },
        },
      },
    });

    return NextResponse.json({ seal }, { status: 201 });
  } catch (error) {
    console.error("Seal POST error:", error);
    return NextResponse.json(
      { error: "Gagal mengunci Digital Component Seal." },
      { status: 500 }
    );
  }
}
