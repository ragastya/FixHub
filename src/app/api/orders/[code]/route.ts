import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { enrichOrderWithInvoice } from "@/lib/order-invoice";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    await ensureSeeded();
    const { code } = await context.params;
    const rawOrder = await prisma.repairOrder.findUnique({
      where: { trackingCode: code.toUpperCase() },
      include: {
        partner: true,
        componentSeals: { orderBy: { lockedAt: "asc" } },
        timelineEvents: { orderBy: { createdAt: "desc" } },
        escrowTransactions: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!rawOrder) {
      return NextResponse.json(
        { error: "Kode tracking tidak ditemukan." },
        { status: 404 }
      );
    }

    const order = await enrichOrderWithInvoice(rawOrder);
    return NextResponse.json({ order });
  } catch (error) {
    console.error("Order GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat detail order." },
      { status: 500 }
    );
  }
}
