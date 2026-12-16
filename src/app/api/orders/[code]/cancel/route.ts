import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateMitraQuote, formatIDR } from "@/lib/format";
import { enrichOrderWithInvoice } from "@/lib/order-invoice";
import { resolveCancelledOrderB2bBills } from "@/lib/b2b-billing";

const AT_SHOP_STATUSES = [
  "PICKED_UP",
  "DIGITAL_SEAL_LOCKED",
  "WAITING_QUOTE_APPROVAL",
  "IN_REPAIR",
];

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const trackingCode = code.toUpperCase();
    const body = await req.json();
    const action = String(body.action || "");

    const order = await prisma.repairOrder.findUnique({
      where: { trackingCode },
    });

    if (!order) {
      return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
    }

    if (
      ["QUALITY_CONTROL", "RETURN_SHIPPED", "COMPLETED"].includes(order.status) &&
      ![
        "CHOOSE_RETURN_METHOD",
        "PAY_RETURN_SHIPPING",
        "SHIP_CANCELLED_UNIT",
        "CONFIRM_CANCELLED_UNIT_RECEIVED",
        "RESOLVE_B2B_ON_CANCEL",
      ].includes(action)
    ) {
      return NextResponse.json(
        {
          error:
            "Pesanan yang sudah masuk tahap Pengetesan Akhir / Pengembalian / Selesai tidak dapat dibatalkan.",
        },
        { status: 400 }
      );
    }

    const calc = calculateMitraQuote({
      partCost: order.partCost,
      laborCost: order.laborCost,
      returnShippingFee: order.returnShippingFee,
      fallbackEstimateMin: order.estimatedMin,
    });

    const defaultReturnFee =
      order.returnShippingFee > 0 ? order.returnShippingFee : 20000;

    // 1. Pembeli membatalkan langsung (Tahap 1 s/d 4 sebelum pengerjaan & sebelum bayar Escrow)
    if (action === "CANCEL_BY_CUSTOMER") {
      if (order.status === "IN_REPAIR" || order.escrowStatus === "HELD_IN_ESCROW") {
        return NextResponse.json(
          {
            error:
              "Pesanan sedang dikerjakan. Silakan gunakan tombol Ajukan Pembatalan untuk meminta persetujuan Mitra.",
          },
          { status: 400 }
        );
      }

      const reason = String(body.reason || "Dibatalkan oleh pembeli.").trim();
      const unitAtShop = AT_SHOP_STATUSES.includes(order.status);
      const returnMethod =
        body.returnMethod === "SHIP_TO_HOME" ? "SHIP_TO_HOME" : "PICKUP_AT_SHOP";

      const returnFee = unitAtShop && returnMethod === "SHIP_TO_HOME" ? defaultReturnFee : 0;
      const returnStatus = !unitAtShop
        ? "NOT_NEEDED"
        : returnMethod === "PICKUP_AT_SHOP"
        ? "READY_AT_SHOP"
        : "WAITING_SHIPPING_PAYMENT";

      const returnDesc = !unitAtShop
        ? "Barang belum berada di bengkel; pesanan langsung ditutup tanpa biaya."
        : returnMethod === "PICKUP_AT_SHOP"
        ? "Biaya pengecekan GRATIS (Rp 0). Pembeli memilih Ambil Sendiri di Bengkel (Rp 0)."
        : `Biaya pengecekan GRATIS (Rp 0). Pembeli memilih Kirim Balik ke Rumah (Ongkir Balik ${formatIDR(returnFee)}).`;

      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          status: "CANCELLED",
          cancelledBy: "CUSTOMER",
          cancelReason: reason,
          cancelReturnMethod: unitAtShop ? returnMethod : "NONE",
          cancelReturnFee: returnFee,
          cancelReturnPaid: !unitAtShop || returnMethod === "PICKUP_AT_SHOP",
          cancelReturnStatus: returnStatus,
          platformFee: 0,
          partnerPayout: 0,
          timelineEvents: {
            create: {
              status: "CANCELLED",
              title: "Pesanan Dibatalkan oleh Pembeli",
              description: `Alasan: "${reason}". ${returnDesc}`,
              actor: "CUSTOMER",
            },
          },
        },
      });

      return NextResponse.json({ order: await enrichOrderWithInvoice(updated) });
    }

    // 2. Pembeli mengajukan pembatalan saat sedang dikerjakan (IN_REPAIR / Dana di Escrow)
    if (action === "REQUEST_CANCEL_BY_CUSTOMER") {
      const reason = String(body.reason || "Pembeli mengajukan pembatalan.").trim();
      const returnMethod =
        body.returnMethod === "SHIP_TO_HOME" ? "SHIP_TO_HOME" : "PICKUP_AT_SHOP";
      const returnFee = returnMethod === "SHIP_TO_HOME" ? defaultReturnFee : 0;

      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          cancelRequestedBy: "CUSTOMER",
          cancelRequestReason: reason,
          cancelReturnMethod: returnMethod,
          cancelReturnFee: returnFee,
          timelineEvents: {
            create: {
              status: order.status,
              title: "Pembeli Mengajukan Permintaan Pembatalan",
              description: `Alasan: "${reason}". Opsi pengembalian unit: ${
                returnMethod === "PICKUP_AT_SHOP"
                  ? "Ambil Sendiri di Bengkel (Rp 0)"
                  : `Kirim Balik ke Rumah (Ongkir ${formatIDR(returnFee)})`
              }. Menunggu persetujuan Mitra / Admin.`,
              actor: "CUSTOMER",
            },
          },
        },
      });

      return NextResponse.json({ order: await enrichOrderWithInvoice(updated) });
    }

    // 3. Mitra menolak pengajuan batal (karena pengerjaan sudah berjalan jauh)
    if (action === "REJECT_CANCEL_REQUEST") {
      const note = String(
        body.note || "Sparepart sudah terpasang & pengerjaan hampir selesai."
      ).trim();

      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          cancelRequestedBy: null,
          cancelRequestReason: null,
          timelineEvents: {
            create: {
              status: order.status,
              title: "Pengajuan Batal Ditolak Mitra — Pengerjaan Dilanjutkan",
              description: `Keterangan Mitra: "${note}".`,
              actor: "PARTNER",
            },
          },
        },
      });

      return NextResponse.json({ order: await enrichOrderWithInvoice(updated) });
    }

    // 4. Mitra membatalkan langsung ATAU Mitra/Admin menyetujui pengajuan batal Pembeli
    if (action === "CANCEL_BY_PARTNER" || action === "APPROVE_CANCEL_REQUEST") {
      const actor = body.actor === "ADMIN" ? "ADMIN" : "PARTNER";
      const isApprovingCustomer = action === "APPROVE_CANCEL_REQUEST";
      const reason = String(
        body.reason ||
          order.cancelRequestReason ||
          "Dibatalkan oleh Mitra Teknisi (kerusakan tidak dapat diperbaiki / kendala part)."
      ).trim();
      const b2bChoice: "RETURN_TO_HUB" | "KEEP_AS_STOCK" =
        body.b2bChoice === "KEEP_AS_STOCK" ? "KEEP_AS_STOCK" : "RETURN_TO_HUB";
      const suggestedShipping =
        body.returnShippingFee !== undefined && Number(body.returnShippingFee) > 0
          ? Math.round(Number(body.returnShippingFee))
          : defaultReturnFee;

      // Resolve any linked B2B sparepart bills according to Mitra's choice
      const b2bRes = await resolveCancelledOrderB2bBills({
        partnerId: order.partnerId,
        trackingCode,
        choice: b2bChoice,
      });

      const unitAtShop = AT_SHOP_STATUSES.includes(order.status);
      const wasHeldInEscrow = order.escrowStatus === "HELD_IN_ESCROW";

      let returnMethod = "NONE";
      let returnFee = 0;
      let returnPaid = true;
      let returnStatus = "NOT_NEEDED";
      let partnerShippingCompensation = 0;
      let customerRefundAmount = wasHeldInEscrow
        ? order.finalQuote || calc.customerTotalPay
        : 0;

      if (unitAtShop) {
        if (isApprovingCustomer && order.cancelReturnMethod) {
          returnMethod = order.cancelReturnMethod;
          if (returnMethod === "PICKUP_AT_SHOP") {
            returnFee = 0;
            returnPaid = true;
            returnStatus = "READY_AT_SHOP";
          } else {
            returnFee = order.cancelReturnFee > 0 ? order.cancelReturnFee : suggestedShipping;
            if (wasHeldInEscrow && customerRefundAmount >= returnFee) {
              // Deduct only the return shipping fee from Escrow, refund the rest 100%
              customerRefundAmount -= returnFee;
              partnerShippingCompensation = returnFee;
              returnPaid = true;
              returnStatus = "READY_TO_SHIP_BACK";
            } else {
              returnPaid = false;
              returnStatus = "WAITING_SHIPPING_PAYMENT";
            }
          }
        } else {
          // Mitra cancelled proactively -> let Customer choose Ambil di Bengkel (Rp 0) or Kirim Balik
          returnMethod = "WAITING_CHOICE";
          returnFee = suggestedShipping;
          returnPaid = false;
          returnStatus = "WAITING_CHOICE";
        }
      }

      const refId = `MID-REF-${Math.floor(100000 + Math.random() * 899999)}`;
      const b2bSentence =
        b2bRes.affectedCodes.length > 0
          ? b2bChoice === "RETURN_TO_HUB"
            ? ` Tagihan B2B (${b2bRes.affectedCodes.join(", ")}) diretur ke FixHub (Rp 0 & stok kembali).`
            : ` Sparepart B2B (${b2bRes.affectedCodes.join(", ")}) disimpan menjadi stok bengkel.`
          : "";

      const escrowSentence = wasHeldInEscrow
        ? partnerShippingCompensation > 0
          ? ` Dana Escrow dikembalikan ke Pembeli sebesar ${formatIDR(customerRefundAmount)} (dipotong Ongkir Kirim Balik ${formatIDR(partnerShippingCompensation)} untuk kurir).`
          : ` Dana Escrow dikembalikan 100% utuh ke Pembeli (${formatIDR(customerRefundAmount)}).`
        : " Biaya pengecekan GRATIS (Rp 0).";

      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          status: "CANCELLED",
          cancelledBy: isApprovingCustomer ? "CUSTOMER" : actor,
          cancelReason: reason,
          cancelRequestedBy: null,
          cancelReturnMethod: returnMethod,
          cancelReturnFee: returnFee,
          cancelReturnPaid: returnPaid,
          cancelReturnStatus: returnStatus,
          platformFee: 0,
          partnerPayout: partnerShippingCompensation,
          ...(wasHeldInEscrow
            ? {
                escrowStatus: "REFUNDED",
                escrowTransactions: {
                  create: {
                    type: "REFUND",
                    amount: customerRefundAmount,
                    partnerPayout: partnerShippingCompensation,
                    platformFee: 0,
                    gateway: order.paymentMethod || "MIDTRANS_SNAP",
                    referenceId: refId,
                    status: "SUCCESS",
                  },
                },
              }
            : {}),
          timelineEvents: {
            create: {
              status: "CANCELLED",
              title: isApprovingCustomer
                ? `Pengajuan Pembatalan Disetujui (${actor === "ADMIN" ? "Admin" : "Mitra"})`
                : `Servis Dibatalkan oleh ${actor === "ADMIN" ? "Admin" : "Mitra Teknisi"}`,
              description: `Alasan: "${reason}".${escrowSentence}${b2bSentence}`,
              actor,
            },
          },
        },
      });

      return NextResponse.json({
        order: await enrichOrderWithInvoice(updated),
        b2bResult: b2bRes,
      });
    }

    // 5. Mitra memilih nasib Tagihan Sparepart B2B setelah Pembeli membatalkan order
    if (action === "RESOLVE_B2B_ON_CANCEL") {
      const b2bChoice: "RETURN_TO_HUB" | "KEEP_AS_STOCK" =
        body.b2bChoice === "KEEP_AS_STOCK" ? "KEEP_AS_STOCK" : "RETURN_TO_HUB";

      const b2bRes = await resolveCancelledOrderB2bBills({
        partnerId: order.partnerId,
        trackingCode,
        choice: b2bChoice,
      });

      if (b2bRes.affectedCodes.length > 0) {
        await prisma.timelineEvent.create({
          data: {
            orderId: order.id,
            status: "CANCELLED",
            title:
              b2bChoice === "RETURN_TO_HUB"
                ? "Sparepart B2B Diretur ke Gudang FixHub (Tagihan Rp 0)"
                : "Sparepart B2B Disimpan Jadi Stok Bengkel Mitra",
            description:
              b2bChoice === "RETURN_TO_HUB"
                ? `Tagihan ${b2bRes.affectedCodes.join(", ")} dibatalkan (Rp 0) dan stok dikembalikan ke gudang FixHub.`
                : `Tagihan ${b2bRes.affectedCodes.join(", ")} dilepas dari order batal ini untuk dipakai pada servis berikutnya.`,
            actor: "PARTNER",
          },
        });
      }

      const refreshed = await prisma.repairOrder.findUniqueOrThrow({
        where: { id: order.id },
      });
      return NextResponse.json({
        order: await enrichOrderWithInvoice(refreshed),
        b2bResult: b2bRes,
      });
    }

    // 6. Pembeli memilih atau mengubah metode pengembalian unit batal (Ambil di Bengkel Rp 0 vs Kirim Balik)
    if (action === "CHOOSE_RETURN_METHOD") {
      const returnMethod =
        body.returnMethod === "SHIP_TO_HOME" ? "SHIP_TO_HOME" : "PICKUP_AT_SHOP";
      const fee =
        returnMethod === "SHIP_TO_HOME"
          ? order.cancelReturnFee > 0
            ? order.cancelReturnFee
            : defaultReturnFee
          : 0;

      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          cancelReturnMethod: returnMethod,
          cancelReturnFee: fee,
          cancelReturnPaid: returnMethod === "PICKUP_AT_SHOP",
          cancelReturnStatus:
            returnMethod === "PICKUP_AT_SHOP"
              ? "READY_AT_SHOP"
              : "WAITING_SHIPPING_PAYMENT",
          timelineEvents: {
            create: {
              status: "CANCELLED",
              title:
                returnMethod === "PICKUP_AT_SHOP"
                  ? "Pembeli Memilih Ambil Barang di Bengkel (Gratis Rp 0)"
                  : `Pembeli Memilih Kirim Balik ke Rumah (Ongkir ${formatIDR(fee)})`,
              description:
                returnMethod === "PICKUP_AT_SHOP"
                  ? "Biaya pengecekan & pengambilan Rp 0. Silakan ambil perangkat di bengkel mitra."
                  : `Silakan selesaikan pembayaran ongkos kirim balik sebesar ${formatIDR(fee)} agar Mitra dapat memesan kurir.`,
              actor: "CUSTOMER",
            },
          },
        },
      });

      return NextResponse.json({ order: await enrichOrderWithInvoice(updated) });
    }

    // 7. Pembeli membayar Ongkos Kirim Balik (murni ongkir kurir balik ke Mitra, biaya cek Rp 0)
    if (action === "PAY_RETURN_SHIPPING") {
      const fee = order.cancelReturnFee > 0 ? order.cancelReturnFee : defaultReturnFee;
      const gateway = String(body.gateway || "QRIS_INSTANT");
      const refId = `MID-SHP-${Math.floor(100000 + Math.random() * 899999)}`;

      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          cancelReturnPaid: true,
          cancelReturnStatus: "READY_TO_SHIP_BACK",
          partnerPayout: fee,
          escrowTransactions: {
            create: {
              type: "RETURN_SHIPPING",
              amount: fee,
              platformFee: 0,
              partnerPayout: fee,
              gateway,
              referenceId: refId,
              status: "SUCCESS",
            },
          },
          timelineEvents: {
            create: {
              status: "CANCELLED",
              title: `Ongkos Kirim Balik Dibayar (${formatIDR(fee)})`,
              description: `Pembayaran ongkir pengembalian unit batal berhasil via ${gateway} (Ref: ${refId}). Mitra siap mengirim unit kembali ke rumah pelanggan.`,
              actor: "CUSTOMER",
            },
          },
        },
      });

      return NextResponse.json({ order: await enrichOrderWithInvoice(updated) });
    }

    // 8. Mitra mengirim balik unit batal / menandai siap diserahkan
    if (action === "SHIP_CANCELLED_UNIT") {
      const courier = String(
        body.courier ||
          (order.cancelReturnMethod === "PICKUP_AT_SHOP"
            ? "Siap diambil di meja resepsionis bengkel"
            : "Kurir Instant menuju rumah pelanggan")
      ).trim();

      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          cancelReturnCourier: courier,
          cancelReturnStatus:
            order.cancelReturnMethod === "PICKUP_AT_SHOP"
              ? "READY_AT_SHOP"
              : "SHIPPED_BACK",
          timelineEvents: {
            create: {
              status: "CANCELLED",
              title:
                order.cancelReturnMethod === "PICKUP_AT_SHOP"
                  ? "Unit Batal Siap Diambil di Bengkel"
                  : "Unit Batal Sedang Dikirim Kembali ke Rumah Pembeli",
              description: `Info Pengembalian: ${courier}. Silakan cek keutuhan Digital Seal saat menerima perangkat.`,
              actor: "PARTNER",
            },
          },
        },
      });

      return NextResponse.json({ order: await enrichOrderWithInvoice(updated) });
    }

    // 9. Pembeli mengonfirmasi unit batal sudah diterima kembali dengan utuh
    if (action === "CONFIRM_CANCELLED_UNIT_RECEIVED") {
      const updated = await prisma.repairOrder.update({
        where: { id: order.id },
        data: {
          cancelReturnStatus: "RETURNED_COMPLETE",
          timelineEvents: {
            create: {
              status: "CANCELLED",
              title: "Unit Batal Telah Diterima Kembali Secara Utuh oleh Pembeli",
              description:
                "Pembeli mengonfirmasi perangkat telah kembali sesuai Digital Component Seal. Proses pembatalan selesai sepenuhnya.",
              actor: "CUSTOMER",
            },
          },
        },
      });

      return NextResponse.json({ order: await enrichOrderWithInvoice(updated) });
    }

    return NextResponse.json({ error: "Aksi pembatalan tidak dikenali." }, { status: 400 });
  } catch (error) {
    console.error("Cancel POST error:", error);
    return NextResponse.json(
      { error: "Gagal memproses pembatalan pesanan." },
      { status: 500 }
    );
  }
}
