import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { addOrderMessage, getOrderMessages } from "@/lib/partner-features";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const order = await prisma.repairOrder.findUnique({
      where: { trackingCode: code.toUpperCase() },
      select: { id: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
    }

    const messages = await getOrderMessages(order.id);
    return NextResponse.json({ messages });
  } catch (error) {
    console.error("Messages GET error:", error);
    return NextResponse.json({ error: "Gagal memuat pesan chat." }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = await req.json();
    const text = String(body.message || "").trim();
    const sender = body.sender === "PARTNER" ? "PARTNER" : "CUSTOMER";

    if (!text) {
      return NextResponse.json({ error: "Pesan tidak boleh kosong." }, { status: 400 });
    }

    const order = await prisma.repairOrder.findUnique({
      where: { trackingCode: code.toUpperCase() },
      include: { partner: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
    }

    const senderName =
      sender === "PARTNER"
        ? `${order.partner.name} (${order.partner.shopName})`
        : order.customerName;

    const msg = await addOrderMessage({
      orderId: order.id,
      sender,
      senderName,
      message: text,
    });

    return NextResponse.json({ message: msg }, { status: 201 });
  } catch (error) {
    console.error("Messages POST error:", error);
    return NextResponse.json({ error: "Gagal mengirim pesan." }, { status: 500 });
  }
}
