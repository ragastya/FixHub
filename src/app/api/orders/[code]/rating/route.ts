import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { submitOrderRating } from "@/lib/partner-features";

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = await req.json();
    const rating = Number(body.rating || 0);
    const review = String(body.review || "").trim();

    if (rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Pilih bintang rating antara 1 sampai 5." },
        { status: 400 }
      );
    }

    const order = await prisma.repairOrder.findUnique({
      where: { trackingCode: code.toUpperCase() },
    });

    if (!order) {
      return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
    }

    if (order.status !== "COMPLETED") {
      return NextResponse.json(
        { error: "Rating hanya dapat diberikan setelah pesanan selesai." },
        { status: 400 }
      );
    }

    const result = await submitOrderRating({
      orderId: order.id,
      partnerId: order.partnerId,
      rating,
      review: review || "Pelayanan memuaskan dan transparan.",
    });

    await prisma.timelineEvent.create({
      data: {
        orderId: order.id,
        status: order.status,
        title: `Customer Memberikan Rating ${result.customerRating}★ ke Mitra`,
        description: `Ulasan: "${result.customerReview}"`,
        actor: "CUSTOMER",
      },
    });

    return NextResponse.json({ rating: result });
  } catch (error) {
    console.error("Rating POST error:", error);
    return NextResponse.json({ error: "Gagal menyimpan rating." }, { status: 500 });
  }
}
