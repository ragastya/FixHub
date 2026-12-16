import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateMitraQuote } from "@/lib/format";
import { enrichOrdersWithInvoice } from "@/lib/order-invoice";
import { enrichSparepartOrders } from "@/lib/b2b-billing";
import {
  enrichPartnersWithCuration,
  ensureAuthAccountsSeeded,
} from "@/lib/auth-curation";

export async function GET() {
  try {
    await ensureAuthAccountsSeeded();
    const [rawOrders, rawPartners, rawSparepartOrders] = await Promise.all([
      prisma.repairOrder.findMany({
        include: { partner: true, componentSeals: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.partner.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.sparepartOrder.findMany({
        include: { partner: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const partners = await enrichPartnersWithCuration(rawPartners);

    const orders = await enrichOrdersWithInvoice(rawOrders);
    const sparepartOrders = await enrichSparepartOrders(rawSparepartOrders);
    const activeOrders = orders.filter((o) => o.status !== "CANCELLED");

    const totalCustomerGmv = activeOrders.reduce((acc, o) => {
      const calc = calculateMitraQuote({
        partCost: o.partCost,
        laborCost: o.laborCost,
        returnShippingFee: o.returnShippingFee,
        fallbackEstimateMin: o.estimatedMin,
      });
      return acc + calc.customerTotalPay;
    }, 0);

    const escrowHeld = orders
      .filter((o) => o.escrowStatus === "HELD_IN_ESCROW")
      .reduce((acc, o) => {
        const calc = calculateMitraQuote({
          partCost: o.partCost,
          laborCost: o.laborCost,
          returnShippingFee: o.returnShippingFee,
          fallbackEstimateMin: o.estimatedMin,
        });
        return acc + calc.customerTotalPay;
      }, 0);

    const commissionRevenue = orders
      .filter((o) => o.escrowStatus === "RELEASED_TO_PARTNER")
      .reduce((acc, o) => acc + o.platformFee, 0);

    const totalPartnerGrossDisbursed = orders
      .filter(
        (o) =>
          o.escrowStatus === "RELEASED_TO_PARTNER" ||
          (o.status === "CANCELLED" && o.cancelReturnPaid && o.partnerPayout > 0)
      )
      .reduce((acc, o) => acc + o.partnerPayout, 0);

    const totalB2bDeductedFromWallet = orders
      .filter((o) => o.escrowStatus === "RELEASED_TO_PARTNER")
      .reduce((acc, o) => acc + o.b2bDeducted, 0);

    const totalPartnerDisbursed = Math.max(
      0,
      totalPartnerGrossDisbursed - totalB2bDeductedFromWallet
    );

    const b2bPaidRevenue = sparepartOrders.reduce((acc, s) => acc + s.paidAmount, 0);
    const b2bUnpaidReceivables = sparepartOrders.reduce(
      (acc, s) => acc + s.remainingAmount,
      0
    );
    const proSaasMonthly = partners.filter((p) => p.isPro).length * 199000;
    const activeWarranties = orders.filter((o) => Boolean(o.warrantyCode)).length;

    const pendingApplicantsCount = partners.filter(
      (p) => p.curationStatus === "PENDING"
    ).length;

    return NextResponse.json({
      kpis: {
        totalOrders: orders.length,
        totalGmv: totalCustomerGmv,
        escrowHeld,
        commissionRevenue,
        totalPartnerDisbursed,
        b2bRevenue: b2bPaidRevenue,
        b2bUnpaidReceivables,
        proSaasMonthly,
        activeWarranties,
        verifiedPartners: partners.filter((p) => p.verified).length,
        pendingApplicantsCount,
      },
      orders,
      partners,
      sparepartOrders,
    });
  } catch (error) {
    console.error("Admin stats GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat statistik platform." },
      { status: 500 }
    );
  }
}
