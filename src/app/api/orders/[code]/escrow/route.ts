import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPortalSession } from "@/lib/auth-curation";
import { calculateMitraQuote, formatIDR } from "@/lib/format";
import {
  enrichOrderWithInvoice,
  getOrderInvoiceFields,
  saveOrderInvoiceFields,
} from "@/lib/order-invoice";
import { autoDeductPartnerB2bBills } from "@/lib/b2b-billing";

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const trackingCode = code.toUpperCase();
    const body = await req.json();
    const action = String(body.action || "");
    const gateway = String(body.gateway || "MIDTRANS_SNAP");
    const actor = String(body.actor || "CUSTOMER");

    const order = await prisma.repairOrder.findUnique({
      where: { trackingCode },
    });

    if (!order) {
      return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
    }

    const [customerSession, partnerSession, adminSession] = await Promise.all([
      getPortalSession("CUSTOMER"),
      getPortalSession("PARTNER"),
      getPortalSession("ADMIN"),
    ]);
    const isPartnerOwner = partnerSession.user?.partnerId === order.partnerId;
    if (action === "REFUND") {
      if (!adminSession.user && !customerSession.user && !isPartnerOwner) {
        return NextResponse.json({ error: "Akses ditolak untuk refund Escrow." }, { status: 403 });
      }
    } else if (!customerSession.user && !adminSession.user) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Pelanggan yang login atau Admin yang dapat memproses Escrow." },
        { status: 403 }
      );
    }

    const inv = await getOrderInvoiceFields(order.id);
    const calc = calculateMitraQuote({
      partCost: inv.partCost,
      laborCost: inv.laborCost,
      returnShippingFee: inv.returnShippingFee,
      fallbackEstimateMin: order.estimatedMin,
    });

    if (action === "APPROVE_AND_PAY" || action === "DEPOSIT") {
      const refId = `MID-ESC-${Math.floor(100000 + Math.random() * 899999)}`;
      const nextStatus =
        order.status === "WAITING_QUOTE_APPROVAL" ? "IN_REPAIR" : order.status;

      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          status: nextStatus,
          escrowStatus: "HELD_IN_ESCROW",
          paymentMethod: gateway,
          finalQuote: calc.customerTotalPay,
          partnerPayout: calc.mitraSubtotal,
          platformFee: calc.adminFee12Percent,
          escrowTransactions: {
            create: {
              type: "DEPOSIT",
              amount: calc.customerTotalPay,
              platformFee: calc.adminFee12Percent,
              partnerPayout: calc.mitraSubtotal,
              gateway,
              referenceId: refId,
              status: "SUCCESS",
            },
          },
          timelineEvents: {
            create: {
              status: nextStatus,
              title: `Invoice Disetujui & Dibayar ke Escrow (${formatIDR(calc.customerTotalPay)})`,
              description: `Pembayaran via ${gateway} berhasil (Ref: ${refId}). Hak Mitra ${formatIDR(calc.mitraSubtotal)} + Admin FixHub 12% (${formatIDR(calc.adminFee12Percent)}) diamankan di Escrow. Lanjut ke Proses Pengerjaan.`,
              actor: "CUSTOMER",
            },
          },
        },
      });

      return NextResponse.json({ order: await enrichOrderWithInvoice(updated) });
    }

    if (action === "APPROVE_QUOTE") {
      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          status: "IN_REPAIR",
          timelineEvents: {
            create: {
              status: "IN_REPAIR",
              title: "Pelanggan Menyetujui Invoice",
              description: `Invoice ${formatIDR(calc.customerTotalPay)} disetujui. Lanjut ke Proses Pengerjaan.`,
              actor: "CUSTOMER",
            },
          },
        },
      });
      return NextResponse.json({ order: await enrichOrderWithInvoice(updated) });
    }

    if (action === "RELEASE") {
      // Auto-deduct any unpaid B2B sparepart bills owed by this Partner!
      const deduction = await autoDeductPartnerB2bBills({
        partnerId: order.partnerId,
        trackingCode,
        availablePayout: calc.mitraSubtotal,
      });

      await saveOrderInvoiceFields(order.id, {
        b2bDeducted: deduction.totalDeducted,
      });

      const warrantyCode =
        order.warrantyCode || `EWR-${trackingCode.replace("FXH-", "")}`;
      const warrantyExpiresAt = new Date(
        Date.now() + order.warrantyDays * 24 * 60 * 60 * 1000
      );
      const refId = `MID-REL-${Math.floor(100000 + Math.random() * 899999)}`;

      const actorLabel =
        actor === "ADMIN"
          ? "Verifikasi SLA Admin FixHub"
          : "Konfirmasi Pelanggan";

      const deductionSentence =
        deduction.totalDeducted > 0
          ? ` Potong otomatis Tagihan Sparepart B2B (${deduction.settledBills.map((b) => b.orderCode).join(", ")}) = -${formatIDR(deduction.totalDeducted)}, sehingga Saldo Bersih Masuk Dompet Mitra = ${formatIDR(deduction.netToPartnerWallet)}.`
          : ` Cair bersih ke Saldo Dompet Mitra = ${formatIDR(calc.mitraSubtotal)}.`;

      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          status: "COMPLETED",
          escrowStatus: "RELEASED_TO_PARTNER",
          platformFee: calc.adminFee12Percent,
          partnerPayout: calc.mitraSubtotal,
          finalQuote: calc.customerTotalPay,
          warrantyCode,
          warrantyExpiresAt,
          escrowTransactions: {
            create: {
              type: "RELEASE",
              amount: calc.customerTotalPay,
              platformFee: calc.adminFee12Percent,
              partnerPayout: deduction.netToPartnerWallet,
              gateway: order.paymentMethod || gateway,
              referenceId: refId,
              status: "SUCCESS",
            },
          },
          timelineEvents: {
            create: {
              status: "COMPLETED",
              title: `Perbaikan Selesai & Dana Escrow Cair (${actorLabel})`,
              description: `Dari total ${formatIDR(calc.customerTotalPay)}: Hak Kotor Mitra ${formatIDR(calc.mitraSubtotal)} & Fee Admin FixHub (+12%) = ${formatIDR(calc.adminFee12Percent)}.${deductionSentence} E-Warranty ${warrantyCode} aktif ${order.warrantyDays} hari.`,
              actor,
            },
          },
        },
      });

      return NextResponse.json({
        order: await enrichOrderWithInvoice(updated),
        b2bDeduction: deduction,
      });
    }

    if (action === "REFUND") {
      const refId = `MID-REF-${Math.floor(100000 + Math.random() * 899999)}`;

      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          status: "CANCELLED",
          escrowStatus: "REFUNDED",
          escrowTransactions: {
            create: {
              type: "REFUND",
              amount: calc.customerTotalPay,
              gateway: order.paymentMethod || gateway,
              referenceId: refId,
              status: "SUCCESS",
            },
          },
          timelineEvents: {
            create: {
              status: "CANCELLED",
              title: "Order Dibatalkan & Refund 100% ke Pelanggan",
              description: `Dana sebesar ${formatIDR(calc.customerTotalPay)} dikembalikan utuh ke pelanggan (Ref: ${refId}).`,
              actor: "SYSTEM",
            },
          },
        },
      });

      return NextResponse.json({ order: await enrichOrderWithInvoice(updated) });
    }

    return NextResponse.json({ error: "Aksi escrow tidak dikenali." }, { status: 400 });
  } catch (error) {
    console.error("Escrow POST error:", error);
    return NextResponse.json({ error: "Gagal memproses transaksi escrow." }, { status: 500 });
  }
}
