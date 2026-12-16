import crypto from "crypto";
import { prisma } from "./prisma";
import { enrichOrdersWithInvoice } from "./order-invoice";

export const PRO_MONTHLY_PRICE = 199000;

export interface ChatMessageRow {
  id: string;
  orderId: string;
  sender: string;
  senderName: string;
  message: string;
  createdAt: string;
}

export interface WithdrawalRow {
  id: string;
  withdrawCode: string;
  partnerId: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  status: string;
  createdAt: string;
}

export interface SubscriptionRow {
  id: string;
  subCode: string;
  partnerId: string;
  planName: string;
  amount: number;
  paymentMethod: string;
  activeUntil: string;
  createdAt: string;
}

function makeId() {
  return crypto.randomBytes(12).toString("hex");
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "number" || typeof val === "bigint") {
    return new Date(Number(val)).toISOString();
  }
  const d = new Date(String(val));
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

/* ==================== 1. ORDER CHAT ==================== */
export async function getOrderMessages(orderId: string): Promise<ChatMessageRow[]> {
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      orderId: string;
      sender: string;
      senderName: string;
      message: string;
      createdAt: unknown;
    }>
  >`
    SELECT "id", "orderId", "sender", "senderName", "message", "createdAt"
    FROM "OrderMessage"
    WHERE "orderId" = ${orderId}
    ORDER BY "createdAt" ASC
  `;

  return rows.map((r) => ({
    id: r.id,
    orderId: r.orderId,
    sender: r.sender,
    senderName: r.senderName,
    message: r.message,
    createdAt: toIso(r.createdAt),
  }));
}

export async function addOrderMessage(params: {
  orderId: string;
  sender: "PARTNER" | "CUSTOMER";
  senderName: string;
  message: string;
}): Promise<ChatMessageRow> {
  const id = makeId();
  const nowIso = new Date().toISOString();
  await prisma.$executeRaw`
    INSERT INTO "OrderMessage" ("id", "orderId", "sender", "senderName", "message", "createdAt")
    VALUES (${id}, ${params.orderId}, ${params.sender}, ${params.senderName}, ${params.message}, ${nowIso})
  `;
  return {
    id,
    orderId: params.orderId,
    sender: params.sender,
    senderName: params.senderName,
    message: params.message,
    createdAt: nowIso,
  };
}

/* ==================== 2. PARTNER RATING ==================== */
export async function submitOrderRating(params: {
  orderId: string;
  partnerId: string;
  rating: number;
  review: string;
}) {
  const cleanRating = Math.min(5, Math.max(1, Math.round(params.rating)));
  const cleanReview = params.review.trim();
  const nowIso = new Date().toISOString();

  const prevRows = await prisma.$queryRaw<
    Array<{ customerRating: number | bigint | null }>
  >`
    SELECT "customerRating" FROM "RepairOrder" WHERE "id" = ${params.orderId} LIMIT 1
  `;
  const prevRating =
    prevRows[0]?.customerRating !== null && prevRows[0]?.customerRating !== undefined
      ? Number(prevRows[0].customerRating)
      : null;

  await prisma.$executeRaw`
    UPDATE "RepairOrder"
    SET "customerRating" = ${cleanRating},
        "customerReview" = ${cleanReview},
        "ratedAt" = ${nowIso}
    WHERE "id" = ${params.orderId}
  `;

  const partner = await prisma.partner.findUnique({
    where: { id: params.partnerId },
  });

  if (partner) {
    let nextCount = partner.reviewCount;
    let nextAvg = partner.rating;

    if (prevRating === null) {
      const totalScore = partner.rating * partner.reviewCount + cleanRating;
      nextCount = partner.reviewCount + 1;
      nextAvg = Math.round((totalScore / nextCount) * 10) / 10;
    } else if (partner.reviewCount > 0) {
      const totalScore =
        partner.rating * partner.reviewCount - prevRating + cleanRating;
      nextAvg = Math.round((totalScore / partner.reviewCount) * 10) / 10;
    }

    nextAvg = Math.min(5, Math.max(1, nextAvg));
    await prisma.partner.update({
      where: { id: partner.id },
      data: {
        rating: nextAvg,
        reviewCount: nextCount,
      },
    });
  }

  return { customerRating: cleanRating, customerReview: cleanReview, ratedAt: nowIso };
}

/* ==================== 3. WALLET, CASH OUT & PRO SUBSCRIPTION ==================== */
export async function getPartnerWalletAndSub(partnerId: string) {
  const [partner, rawOrders, partnerProRows, rawWithdrawals, rawSubs] =
    await Promise.all([
      prisma.partner.findUnique({ where: { id: partnerId } }),
      prisma.repairOrder.findMany({ where: { partnerId } }),
      prisma.$queryRaw<Array<{ proExpiresAt: unknown }>>`
        SELECT "proExpiresAt" FROM "Partner" WHERE "id" = ${partnerId} LIMIT 1
      `,
      prisma.$queryRaw<
        Array<{
          id: string;
          withdrawCode: string;
          partnerId: string;
          amount: number | bigint;
          bankName: string;
          accountNumber: string;
          accountHolder: string;
          status: string;
          createdAt: unknown;
        }>
      >`
        SELECT "id", "withdrawCode", "partnerId", "amount", "bankName", "accountNumber", "accountHolder", "status", "createdAt"
        FROM "PartnerWithdrawal"
        WHERE "partnerId" = ${partnerId}
        ORDER BY "createdAt" DESC
      `,
      prisma.$queryRaw<
        Array<{
          id: string;
          subCode: string;
          partnerId: string;
          planName: string;
          amount: number | bigint;
          paymentMethod: string;
          activeUntil: unknown;
          createdAt: unknown;
        }>
      >`
        SELECT "id", "subCode", "partnerId", "planName", "amount", "paymentMethod", "activeUntil", "createdAt"
        FROM "PartnerSubscription"
        WHERE "partnerId" = ${partnerId}
        ORDER BY "createdAt" DESC
      `,
    ]);

  const orders = await enrichOrdersWithInvoice(rawOrders);

  const grossEarned = orders
    .filter(
      (o) =>
        o.escrowStatus === "RELEASED_TO_PARTNER" ||
        (o.status === "CANCELLED" && o.cancelReturnPaid && o.partnerPayout > 0)
    )
    .reduce((sum, o) => sum + o.partnerPayout, 0);

  const b2bDeductedTotal = orders
    .filter((o) => o.escrowStatus === "RELEASED_TO_PARTNER")
    .reduce((sum, o) => sum + (o.b2bDeducted || 0), 0);

  const withdrawals: WithdrawalRow[] = rawWithdrawals.map((w) => ({
    id: w.id,
    withdrawCode: w.withdrawCode,
    partnerId: w.partnerId,
    amount: Number(w.amount),
    bankName: w.bankName,
    accountNumber: w.accountNumber,
    accountHolder: w.accountHolder,
    status: w.status,
    createdAt: toIso(w.createdAt),
  }));

  const subscriptions: SubscriptionRow[] = rawSubs.map((s) => ({
    id: s.id,
    subCode: s.subCode,
    partnerId: s.partnerId,
    planName: s.planName,
    amount: Number(s.amount),
    paymentMethod: s.paymentMethod,
    activeUntil: toIso(s.activeUntil),
    createdAt: toIso(s.createdAt),
  }));

  const withdrawnTotal = withdrawals.reduce((s, w) => s + w.amount, 0);
  const subPaidViaWallet = subscriptions
    .filter((s) => s.paymentMethod === "WALLET_BALANCE")
    .reduce((s, sub) => s + sub.amount, 0);

  const netEarnedAfterB2b = Math.max(0, grossEarned - b2bDeductedTotal);
  const availableBalance = Math.max(
    0,
    netEarnedAfterB2b - subPaidViaWallet - withdrawnTotal
  );

  const rawExpires = partnerProRows[0]?.proExpiresAt;
  const proExpiresAt = rawExpires ? toIso(rawExpires) : null;

  return {
    partner,
    isPro: Boolean(partner?.isPro),
    proExpiresAt,
    grossEarned,
    b2bDeductedTotal,
    subPaidViaWallet,
    withdrawnTotal,
    availableBalance,
    withdrawals,
    subscriptions,
  };
}

export async function createPartnerCashOut(params: {
  partnerId: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}): Promise<WithdrawalRow> {
  const wallet = await getPartnerWalletAndSub(params.partnerId);
  const amount = Math.round(Number(params.amount));

  if (amount < 10000) {
    throw new Error("Minimal penarikan Cash Out adalah Rp 10.000.");
  }
  if (amount > wallet.availableBalance) {
    throw new Error(
      `Saldo tersedia tidak mencukupi (Tersedia Rp ${wallet.availableBalance.toLocaleString("id-ID")}).`
    );
  }

  const id = makeId();
  const withdrawCode = `WD-${Math.floor(100000 + Math.random() * 899999)}`;
  const nowIso = new Date().toISOString();

  await prisma.$executeRaw`
    INSERT INTO "PartnerWithdrawal" ("id", "withdrawCode", "partnerId", "amount", "bankName", "accountNumber", "accountHolder", "status", "createdAt")
    VALUES (${id}, ${withdrawCode}, ${params.partnerId}, ${amount}, ${params.bankName.trim()}, ${params.accountNumber.trim()}, ${params.accountHolder.trim()}, 'COMPLETED', ${nowIso})
  `;

  return {
    id,
    withdrawCode,
    partnerId: params.partnerId,
    amount,
    bankName: params.bankName.trim(),
    accountNumber: params.accountNumber.trim(),
    accountHolder: params.accountHolder.trim(),
    status: "COMPLETED",
    createdAt: nowIso,
  };
}

export async function subscribePartnerPro(params: {
  partnerId: string;
  paymentMethod: "WALLET_BALANCE" | "QRIS_INSTANT" | "MIDTRANS_VA";
}): Promise<SubscriptionRow> {
  const wallet = await getPartnerWalletAndSub(params.partnerId);

  if (
    params.paymentMethod === "WALLET_BALANCE" &&
    wallet.availableBalance < PRO_MONTHLY_PRICE
  ) {
    throw new Error(
      `Saldo dompet tidak cukup untuk bayar langganan Rp 199.000 (Saldo tersedia Rp ${wallet.availableBalance.toLocaleString("id-ID")}). Silakan pilih QRIS / Virtual Account.`
    );
  }

  const baseDate =
    wallet.proExpiresAt && new Date(wallet.proExpiresAt).getTime() > Date.now()
      ? new Date(wallet.proExpiresAt)
      : new Date();
  const activeUntilIso = new Date(
    baseDate.getTime() + 30 * 24 * 60 * 60 * 1000
  ).toISOString();
  const nowIso = new Date().toISOString();
  const id = makeId();
  const subCode = `PRO-${Math.floor(100000 + Math.random() * 899999)}`;

  await prisma.$executeRaw`
    INSERT INTO "PartnerSubscription" ("id", "subCode", "partnerId", "planName", "amount", "paymentMethod", "activeUntil", "createdAt")
    VALUES (${id}, ${subCode}, ${params.partnerId}, 'FIXHUB_PRO_MONTHLY', ${PRO_MONTHLY_PRICE}, ${params.paymentMethod}, ${activeUntilIso}, ${nowIso})
  `;

  await prisma.partner.update({
    where: { id: params.partnerId },
    data: { isPro: true },
  });

  await prisma.$executeRaw`
    UPDATE "Partner"
    SET "proExpiresAt" = ${activeUntilIso}
    WHERE "id" = ${params.partnerId}
  `;

  return {
    id,
    subCode,
    partnerId: params.partnerId,
    planName: "FIXHUB_PRO_MONTHLY",
    amount: PRO_MONTHLY_PRICE,
    paymentMethod: params.paymentMethod,
    activeUntil: activeUntilIso,
    createdAt: nowIso,
  };
}
