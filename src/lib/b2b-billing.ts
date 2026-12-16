import { prisma } from "./prisma";

export interface B2bBillExtra {
  paidAmount: number;
  remainingAmount: number;
  linkedOrderCode: string | null;
  settledByOrderCode: string | null;
  priorityShipping: boolean;
}

interface RawB2bRow {
  id: string;
  orderCode: string;
  partnerId: string;
  totalAmount: number | bigint;
  paidAmount: number | bigint | null;
  linkedOrderCode: string | null;
  settledByOrderCode: string | null;
  priorityShipping?: number | bigint | boolean | null;
  status: string;
}

export async function saveB2bBillExtra(
  sparepartOrderId: string,
  fields: {
    paidAmount?: number;
    linkedOrderCode?: string | null;
    settledByOrderCode?: string | null;
    priorityShipping?: boolean;
    status?: string;
  }
): Promise<void> {
  const rows = await prisma.$queryRaw<RawB2bRow[]>`
    SELECT "id", "orderCode", "partnerId", "totalAmount", "paidAmount", "linkedOrderCode", "settledByOrderCode", "priorityShipping", "status"
    FROM "SparepartOrder"
    WHERE "id" = ${sparepartOrderId}
    LIMIT 1
  `;
  const cur = rows[0];
  if (!cur) return;

  const paidAmount =
    fields.paidAmount !== undefined
      ? Math.max(0, Math.round(Number(fields.paidAmount)))
      : Number(cur.paidAmount ?? 0);
  const linkedOrderCode =
    fields.linkedOrderCode !== undefined ? fields.linkedOrderCode : cur.linkedOrderCode;
  const settledByOrderCode =
    fields.settledByOrderCode !== undefined ? fields.settledByOrderCode : cur.settledByOrderCode;
  const priorityShipping =
    fields.priorityShipping !== undefined
      ? Boolean(fields.priorityShipping)
      : Boolean(cur.priorityShipping);
  const status = fields.status !== undefined ? fields.status : cur.status;

  await prisma.sparepartOrder.update({
    where: { id: sparepartOrderId },
    data: {
      paidAmount,
      linkedOrderCode,
      settledByOrderCode,
      priorityShipping,
      status,
    },
  });
}

export async function enrichSparepartOrders<
  T extends { id: string; totalAmount: number; status: string }
>(orders: T[]): Promise<Array<T & B2bBillExtra>> {
  if (orders.length === 0) return [];
  const rows = await prisma.$queryRaw<RawB2bRow[]>`
    SELECT "id", "orderCode", "partnerId", "totalAmount", "paidAmount", "linkedOrderCode", "settledByOrderCode", "priorityShipping", "status"
    FROM "SparepartOrder"
  `;
  const map = new Map<string, RawB2bRow>();
  for (const r of rows) {
    map.set(r.id, r);
  }

  return orders.map((o) => {
    const raw = map.get(o.id);
    const rawPaid = Number(raw?.paidAmount ?? 0);
    const priorityShipping = Boolean(raw?.priorityShipping ?? false);
    if (o.status === "RETURNED" || o.status === "CANCELLED") {
      return {
        ...o,
        paidAmount: 0,
        remainingAmount: 0,
        linkedOrderCode: raw?.linkedOrderCode ?? null,
        settledByOrderCode: raw?.settledByOrderCode ?? null,
        priorityShipping,
      };
    }
    const effectivePaid =
      o.status === "PAID" && rawPaid === 0 ? o.totalAmount : rawPaid;
    const remainingAmount = Math.max(0, o.totalAmount - effectivePaid);

    return {
      ...o,
      paidAmount: effectivePaid,
      remainingAmount,
      linkedOrderCode: raw?.linkedOrderCode ?? null,
      settledByOrderCode: raw?.settledByOrderCode ?? null,
      priorityShipping,
    };
  });
}

export interface AutoDeductionResult {
  totalDeducted: number;
  netToPartnerWallet: number;
  settledBills: Array<{
    orderCode: string;
    deducted: number;
    fullyPaid: boolean;
  }>;
}

/**
 * Saat servis pelanggan selesai & dana Escrow cair, otomatis memotong tagihan sparepart B2B milik Mitra
 * dari uang yang akan cair ke saldo Mitra.
 */
export async function autoDeductPartnerB2bBills(params: {
  partnerId: string;
  trackingCode: string;
  availablePayout: number;
}): Promise<AutoDeductionResult> {
  const { partnerId, trackingCode, availablePayout } = params;
  let remainingPayout = Math.max(0, Math.round(availablePayout));

  const openRows = await prisma.$queryRaw<RawB2bRow[]>`
    SELECT "id", "orderCode", "partnerId", "totalAmount", "paidAmount", "linkedOrderCode", "settledByOrderCode", "status"
    FROM "SparepartOrder"
    WHERE "partnerId" = ${partnerId}
      AND "status" IN ('UNPAID', 'PARTIAL')
    ORDER BY
      CASE WHEN "linkedOrderCode" = ${trackingCode} THEN 0 ELSE 1 END ASC,
      "createdAt" ASC
  `;

  let totalDeducted = 0;
  const settledBills: AutoDeductionResult["settledBills"] = [];

  for (const bill of openRows) {
    if (remainingPayout <= 0) break;

    const total = Number(bill.totalAmount);
    const alreadyPaid = Number(bill.paidAmount ?? 0);
    const owed = Math.max(0, total - alreadyPaid);
    if (owed <= 0) continue;

    const deductNow = Math.min(remainingPayout, owed);
    const newPaid = alreadyPaid + deductNow;
    const fullyPaid = newPaid >= total;
    const nextStatus = fullyPaid ? "PAID" : "PARTIAL";

    const prevSettled = bill.settledByOrderCode ? `${bill.settledByOrderCode}, ` : "";
    const nextSettledBy = prevSettled.includes(trackingCode)
      ? bill.settledByOrderCode
      : `${prevSettled}${trackingCode}`;

    await saveB2bBillExtra(bill.id, {
      paidAmount: newPaid,
      status: nextStatus,
      settledByOrderCode: nextSettledBy,
    });

    remainingPayout -= deductNow;
    totalDeducted += deductNow;
    settledBills.push({
      orderCode: bill.orderCode,
      deducted: deductNow,
      fullyPaid,
    });
  }

  return {
    totalDeducted,
    netToPartnerWallet: remainingPayout,
    settledBills,
  };
}

/**
 * Menangani Tagihan Sparepart B2B saat Order Servis dibatalkan:
 * - RETURN_TO_HUB: Retur barang ke Gudang FixHub -> Tagihan jadi Rp 0 (status RETURNED) & Stok Gudang bertambah kembali (+qty).
 * - KEEP_AS_STOCK: Simpan jadi stok umum bengkel Mitra -> Lepas kaitan linkedOrderCode agar tetap jadi tagihan aktif untuk servis berikutnya.
 */
export async function resolveCancelledOrderB2bBills(params: {
  partnerId: string;
  trackingCode: string;
  choice: "RETURN_TO_HUB" | "KEEP_AS_STOCK";
}): Promise<{ affectedCodes: string[]; choice: "RETURN_TO_HUB" | "KEEP_AS_STOCK" }> {
  const { partnerId, trackingCode, choice } = params;

  const linkedBills = await prisma.sparepartOrder.findMany({
    where: {
      partnerId,
      linkedOrderCode: trackingCode,
      status: { in: ["UNPAID", "PARTIAL"] },
    },
  });

  if (linkedBills.length === 0) {
    return { affectedCodes: [], choice };
  }

  const affectedCodes = linkedBills.map((b) => b.orderCode);

  if (choice === "RETURN_TO_HUB") {
    await prisma.$transaction(async (tx) => {
      for (const bill of linkedBills) {
        let items: Array<{ sku?: string; qty?: number }> = [];
        try {
          items = JSON.parse(bill.itemsJson);
        } catch {
          items = [];
        }

        for (const item of items) {
          if (item.sku && item.qty && item.qty > 0) {
            await tx.sparepart.updateMany({
              where: { sku: item.sku },
              data: { stock: { increment: item.qty } },
            });
          }
        }

        await tx.sparepartOrder.update({
          where: { id: bill.id },
          data: {
            status: "RETURNED",
            paidAmount: 0,
            settledByOrderCode: `RETUR (${trackingCode})`,
          },
        });
      }
    });
  } else {
    // KEEP_AS_STOCK: detach from cancelled repair order so partner keeps part as shop inventory
    await prisma.sparepartOrder.updateMany({
      where: { id: { in: linkedBills.map((b) => b.id) } },
      data: { linkedOrderCode: null },
    });
  }

  return { affectedCodes, choice };
}
