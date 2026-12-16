import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { getPortalSession } from "@/lib/auth-curation";
import { enrichSparepartOrders, saveB2bBillExtra } from "@/lib/b2b-billing";
import { saveOrderInvoiceFields } from "@/lib/order-invoice";

export async function GET(req: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const partnerId = searchParams.get("partnerId");

    const spareparts = await prisma.sparepart.findMany({
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
    const rawOrders = await prisma.sparepartOrder.findMany({
      where: partnerId ? { partnerId } : undefined,
      include: { partner: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    const recentOrders = await enrichSparepartOrders(rawOrders);
    // Prioritize PRO partner orders at the top of dispatch queue while keeping newest order within each tier
    recentOrders.sort((a, b) => {
      if (a.priorityShipping !== b.priorityShipping) {
        return a.priorityShipping ? -1 : 1;
      }
      return 0;
    });
    return NextResponse.json({ spareparts, recentOrders });
  } catch (error) {
    console.error("Spareparts GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat katalog sparepart B2B." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const [partnerSession, adminSession] = await Promise.all([
      getPortalSession("PARTNER"),
      getPortalSession("ADMIN"),
    ]);
    if (!partnerSession.user?.partnerId && !adminSession.user) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Mitra Bengkel terautentikasi yang dapat memesan sparepart B2B." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { partnerId: requestedPartnerId, linkedOrderCode, items } = body as {
      partnerId: string;
      linkedOrderCode?: string;
      items: Array<{ sparepartId: string; qty: number }>;
    };
    const partnerId = partnerSession.user?.partnerId || requestedPartnerId;

    if (!partnerId || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Mitra dan minimal 1 item sparepart wajib dipilih." },
        { status: 400 }
      );
    }

    const parts = await prisma.sparepart.findMany({
      where: { id: { in: items.map((i) => i.sparepartId) } },
    });

    let totalAmount = 0;
    const lineItems: Array<{
      sku: string;
      name: string;
      qty: number;
      unitPrice: number;
      subtotal: number;
    }> = [];

    for (const item of items) {
      const part = parts.find((p) => p.id === item.sparepartId);
      if (!part || item.qty <= 0) continue;
      if (part.stock < item.qty) {
        return NextResponse.json(
          { error: `Stok ${part.name} tidak mencukupi (sisa ${part.stock}).` },
          { status: 400 }
        );
      }
      const subtotal = part.wholesalePrice * item.qty;
      totalAmount += subtotal;
      lineItems.push({
        sku: part.sku,
        name: part.name,
        qty: item.qty,
        unitPrice: part.wholesalePrice,
        subtotal,
      });
    }

    if (lineItems.length === 0) {
      return NextResponse.json({ error: "Item tidak valid." }, { status: 400 });
    }

    const orderCode = `B2B-${Math.floor(100000 + Math.random() * 899999)}`;
    const normalizedLinkedCode = linkedOrderCode
      ? linkedOrderCode.trim().toUpperCase()
      : null;

    const created = await prisma.$transaction(async (tx) => {
      for (const item of items) {
        if (item.qty > 0) {
          await tx.sparepart.update({
            where: { id: item.sparepartId },
            data: { stock: { decrement: item.qty } },
          });
        }
      }

      return tx.sparepartOrder.create({
        data: {
          orderCode,
          partnerId,
          totalAmount,
          itemsJson: JSON.stringify(lineItems),
          status: "UNPAID",
        },
        include: { partner: true },
      });
    });

    await saveB2bBillExtra(created.id, {
      paidAmount: 0,
      linkedOrderCode: normalizedLinkedCode,
      priorityShipping: Boolean(created.partner?.isPro),
      status: "UNPAID",
    });

    // Auto-sync draft partCost & partsToReplace onto the linked RepairOrder immediately!
    if (normalizedLinkedCode) {
      const targetRepair = await prisma.repairOrder.findUnique({
        where: { trackingCode: normalizedLinkedCode },
      });
      if (targetRepair && targetRepair.escrowStatus === "UNPAID") {
        const partnerRawBills = await prisma.sparepartOrder.findMany({
          where: { partnerId },
          orderBy: { createdAt: "asc" },
        });
        const enrichedBills = await enrichSparepartOrders(partnerRawBills);
        const linkedOpenBills = enrichedBills.filter(
          (b) =>
            b.linkedOrderCode === normalizedLinkedCode &&
            b.remainingAmount > 0
        );

        const sumPartCost = linkedOpenBills.reduce(
          (sum, b) => sum + b.remainingAmount,
          0
        );
        const itemDescriptions = linkedOpenBills
          .flatMap((b) => {
            try {
              const arr = JSON.parse(b.itemsJson) as Array<{
                name: string;
                qty: number;
              }>;
              return arr.map((it) => `${it.name} (${it.qty}x)`);
            } catch {
              return [b.orderCode];
            }
          })
          .join(", ");

        await saveOrderInvoiceFields(targetRepair.id, {
          partCost: sumPartCost,
          partsToReplace: itemDescriptions,
        });
      }
    }

    const [order] = await enrichSparepartOrders([created]);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    console.error("Spareparts POST error:", error);
    return NextResponse.json(
      { error: "Gagal memproses tagihan sparepart B2B." },
      { status: 500 }
    );
  }
}
