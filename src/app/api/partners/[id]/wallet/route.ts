import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth-curation";
import {
  createPartnerCashOut,
  getPartnerWalletAndSub,
  subscribePartnerPro,
} from "@/lib/partner-features";

async function authorizePartnerOrAdmin(partnerId: string) {
  const [partnerSession, adminSession] = await Promise.all([
    getPortalSession("PARTNER"),
    getPortalSession("ADMIN"),
  ]);
  if (adminSession.user) return true;
  if (partnerSession.user?.partnerId === partnerId) return true;
  return false;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!(await authorizePartnerOrAdmin(id))) {
      return NextResponse.json(
        { error: "Akses ditolak. Anda tidak memiliki izin mengakses dompet mitra ini." },
        { status: 403 }
      );
    }
    const summary = await getPartnerWalletAndSub(id);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Partner wallet GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat saldo & langganan mitra." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!(await authorizePartnerOrAdmin(id))) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya pemilik bengkel atau Admin yang dapat melakukan transaksi dompet." },
        { status: 403 }
      );
    }
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "CASH_OUT") {
      const bankName = String(body.bankName || "").trim();
      const accountNumber = String(body.accountNumber || "").trim();
      const accountHolder = String(body.accountHolder || "").trim();
      const amount = Number(body.amount || 0);

      if (!bankName || !accountNumber || !accountHolder) {
        return NextResponse.json(
          { error: "Nama Bank/E-Wallet, Nomor Rekening, dan Nama Pemilik wajib diisi." },
          { status: 400 }
        );
      }

      const withdrawal = await createPartnerCashOut({
        partnerId: id,
        amount,
        bankName,
        accountNumber,
        accountHolder,
      });

      const summary = await getPartnerWalletAndSub(id);
      return NextResponse.json({ withdrawal, summary }, { status: 201 });
    }

    if (action === "SUBSCRIBE_PRO") {
      const paymentMethod =
        body.paymentMethod === "WALLET_BALANCE"
          ? "WALLET_BALANCE"
          : body.paymentMethod === "MIDTRANS_VA"
          ? "MIDTRANS_VA"
          : "QRIS_INSTANT";

      const subscription = await subscribePartnerPro({
        partnerId: id,
        paymentMethod,
      });

      const summary = await getPartnerWalletAndSub(id);
      return NextResponse.json({ subscription, summary }, { status: 201 });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    console.error("Partner wallet POST error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal memproses transaksi mitra." },
      { status: 400 }
    );
  }
}
