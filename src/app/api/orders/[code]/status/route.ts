import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPortalSession } from "@/lib/auth-curation";
import { ORDER_STATUS_META, calculateMitraQuote, formatIDR } from "@/lib/format";
import {
  enrichOrderWithInvoice,
  getOrderInvoiceFields,
  saveOrderInvoiceFields,
} from "@/lib/order-invoice";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const trackingCode = code.toUpperCase();
    const body = await req.json();

    const order = await prisma.repairOrder.findUnique({
      where: { trackingCode },
    });

    if (!order) {
      return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
    }

    // Handle E-Warranty Claim
    if (body.claimWarranty) {
      const [customerSession, adminSession] = await Promise.all([
        getPortalSession("CUSTOMER"),
        getPortalSession("ADMIN"),
      ]);
      if (!customerSession.user && !adminSession.user) {
        return NextResponse.json(
          { error: "Akses ditolak. Hanya Pelanggan yang login yang dapat mengajukan klaim E-Warranty." },
          { status: 403 }
        );
      }
      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          warrantyClaimed: true,
          warrantyClaimNote: String(body.claimNote || "Klaim E-Warranty diajukan oleh pelanggan."),
          timelineEvents: {
            create: {
              status: order.status,
              title: "Klaim E-Warranty Diajukan",
              description: String(body.claimNote || "Pelanggan mengajukan klaim garansi digital."),
              actor: "CUSTOMER",
            },
          },
        },
      });
      return NextResponse.json({ order: await enrichOrderWithInvoice(updated) });
    }

    const [partnerSession, adminSession] = await Promise.all([
      getPortalSession("PARTNER"),
      getPortalSession("ADMIN"),
    ]);
    if (!adminSession.user && partnerSession.user?.partnerId !== order.partnerId) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Mitra Bengkel pemilik order yang dapat memperbarui status servis." },
        { status: 403 }
      );
    }

    const nextStatus = String(body.status || "");
    const note = body.note ? String(body.note).trim() : undefined;
    const returnCourier = body.returnCourier ? String(body.returnCourier).trim() : undefined;
    const damageReport =
      body.damageReport !== undefined ? String(body.damageReport).trim() : undefined;
    const partsToReplace =
      body.partsToReplace !== undefined ? String(body.partsToReplace).trim() : undefined;

    if (!nextStatus || !ORDER_STATUS_META[nextStatus]) {
      return NextResponse.json({ error: "Status tidak valid." }, { status: 400 });
    }

    const existingInv = await getOrderInvoiceFields(order.id);
    const hasCalculatorInput =
      body.partCost !== undefined ||
      body.laborCost !== undefined ||
      body.returnShippingFee !== undefined;

    const partCost = hasCalculatorInput
      ? Math.max(0, Math.round(Number(body.partCost || 0)))
      : existingInv.partCost;
    const laborCost = hasCalculatorInput
      ? Math.max(0, Math.round(Number(body.laborCost || 0)))
      : existingInv.laborCost;
    const returnShippingFee = hasCalculatorInput
      ? Math.max(0, Math.round(Number(body.returnShippingFee || 0)))
      : existingInv.returnShippingFee;

    const calc = calculateMitraQuote({
      partCost,
      laborCost,
      returnShippingFee,
    });

    if (nextStatus === "WAITING_QUOTE_APPROVAL" && !calc.isCalculated) {
      return NextResponse.json(
        {
          error:
            "Isi minimal Harga Jasa atau Harga Barang di Kalkulator Mitra sebelum mengirim Invoice ke pelanggan.",
        },
        { status: 400 }
      );
    }

    // Save invoice breakdown & diagnosis details safely via SQL helper
    if (hasCalculatorInput || damageReport !== undefined || partsToReplace !== undefined) {
      await saveOrderInvoiceFields(order.id, {
        partCost: calc.partCost,
        laborCost: calc.laborCost,
        returnShippingFee: calc.returnShippingFee,
        ...(damageReport !== undefined ? { damageReport: damageReport || null } : {}),
        ...(partsToReplace !== undefined ? { partsToReplace: partsToReplace || null } : {}),
      });
    }

    const meta = ORDER_STATUS_META[nextStatus];
    let title = meta.label;
    let description = note || meta.description;

    if (nextStatus === "PICKED_UP") {
      title = "Barang Sudah Sampai di Bengkel Mitra";
      description =
        note || "Unit telah diterima teknisi. Melanjutkan ke tahap Pengecekan Fisik & Digital Seal.";
    } else if (nextStatus === "WAITING_QUOTE_APPROVAL" && calc.isCalculated) {
      title = `Invoice Servis Terkirim ke Pelanggan: ${formatIDR(calc.customerTotalPay)}`;
      const dmgText = damageReport ? `Kerusakan: ${damageReport}. ` : "";
      const partText = partsToReplace ? `Ganti Part: ${partsToReplace}. ` : "";
      description = `${dmgText}${partText}Rincian Biaya: Barang ${formatIDR(calc.partCost)} + Jasa ${formatIDR(calc.laborCost)} + Ongkir Balik ${formatIDR(calc.returnShippingFee)} + Admin FixHub 12% (${formatIDR(calc.adminFee12Percent)}).`;
    } else if (nextStatus === "IN_REPAIR") {
      title = "Proses Pengerjaan Perbaikan Dimulai";
      description =
        note || "Teknisi sedang mengerjakan perbaikan perangkat sesuai Invoice yang disepakati.";
    } else if (nextStatus === "QUALITY_CONTROL") {
      title = "Proses Pengetesan (Quality Control)";
      description =
        note || "Pengerjaan selesai; teknisi sedang mengetes fungsi, suhu, dan kestabilan perangkat.";
    } else if (nextStatus === "RETURN_SHIPPED") {
      title =
        order.pickupMethod === "INSURED_PICKUP"
          ? "Pengetesan Baik — Barang Dikembalikan ke Rumah Pelanggan"
          : "Pengetesan Baik — Barang Siap Diambil Pelanggan";
      const courierPrefix = returnCourier ? `[Kurir/Resi: ${returnCourier}] ` : "";
      description = `${courierPrefix}${note || "Semua hasil pengetesan normal & baik. Barang sedang dalam proses pengembalian ke pelanggan."}`;
    }

    const updated = await prisma.repairOrder.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        ...(calc.isCalculated
          ? {
              partnerPayout: calc.mitraSubtotal,
              platformFee: calc.adminFee12Percent,
              finalQuote: calc.customerTotalPay,
            }
          : {}),
        timelineEvents: {
          create: {
            status: nextStatus,
            title,
            description,
            actor: "PARTNER",
          },
        },
      },
      include: {
        partner: true,
        componentSeals: true,
        timelineEvents: { orderBy: { createdAt: "desc" } },
      },
    });

    const enriched = await enrichOrderWithInvoice(updated);
    return NextResponse.json({ order: enriched });
  } catch (error) {
    console.error("Status PATCH error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal memperbarui status." },
      { status: 500 }
    );
  }
}
