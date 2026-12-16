import { prisma } from "./prisma";

export interface OrderInvoiceFields {
  partCost: number;
  laborCost: number;
  returnShippingFee: number;
  damageReport: string | null;
  partsToReplace: string | null;
  b2bDeducted: number;
  customerRating: number | null;
  customerReview: string | null;
}

interface RawInvoiceRow {
  id: string;
  partCost: number | bigint | null;
  laborCost: number | bigint | null;
  returnShippingFee: number | bigint | null;
  damageReport: string | null;
  partsToReplace: string | null;
  b2bDeducted: number | bigint | null;
  customerRating: number | bigint | null;
  customerReview: string | null;
}

export async function saveOrderInvoiceFields(
  orderId: string,
  fields: Partial<OrderInvoiceFields>
): Promise<void> {
  const current = await getOrderInvoiceFields(orderId);
  const partCost =
    fields.partCost !== undefined ? Math.max(0, Math.round(Number(fields.partCost))) : current.partCost;
  const laborCost =
    fields.laborCost !== undefined ? Math.max(0, Math.round(Number(fields.laborCost))) : current.laborCost;
  const returnShippingFee =
    fields.returnShippingFee !== undefined
      ? Math.max(0, Math.round(Number(fields.returnShippingFee)))
      : current.returnShippingFee;
  const damageReport =
    fields.damageReport !== undefined ? fields.damageReport : current.damageReport;
  const partsToReplace =
    fields.partsToReplace !== undefined ? fields.partsToReplace : current.partsToReplace;
  const b2bDeducted =
    fields.b2bDeducted !== undefined
      ? Math.max(0, Math.round(Number(fields.b2bDeducted)))
      : current.b2bDeducted;

  await prisma.$executeRaw`
    UPDATE "RepairOrder"
    SET "partCost" = ${partCost},
        "laborCost" = ${laborCost},
        "returnShippingFee" = ${returnShippingFee},
        "damageReport" = ${damageReport},
        "partsToReplace" = ${partsToReplace},
        "b2bDeducted" = ${b2bDeducted}
    WHERE "id" = ${orderId}
  `;
}

export async function getOrderInvoiceFields(orderId: string): Promise<OrderInvoiceFields> {
  const rows = await prisma.$queryRaw<RawInvoiceRow[]>`
    SELECT "id", "partCost", "laborCost", "returnShippingFee", "damageReport", "partsToReplace", "b2bDeducted", "customerRating", "customerReview"
    FROM "RepairOrder"
    WHERE "id" = ${orderId}
    LIMIT 1
  `;
  const row = rows[0];
  return {
    partCost: Number(row?.partCost ?? 0),
    laborCost: Number(row?.laborCost ?? 0),
    returnShippingFee: Number(row?.returnShippingFee ?? 0),
    damageReport: row?.damageReport ?? null,
    partsToReplace: row?.partsToReplace ?? null,
    b2bDeducted: Number(row?.b2bDeducted ?? 0),
    customerRating:
      row?.customerRating !== null && row?.customerRating !== undefined
        ? Number(row.customerRating)
        : null,
    customerReview: row?.customerReview ?? null,
  };
}

export async function enrichOrderWithInvoice<T extends { id: string }>(
  order: T
): Promise<T & OrderInvoiceFields> {
  const inv = await getOrderInvoiceFields(order.id);
  return { ...order, ...inv };
}

export async function enrichOrdersWithInvoice<T extends { id: string }>(
  orders: T[]
): Promise<Array<T & OrderInvoiceFields>> {
  if (orders.length === 0) return [];
  const rows = await prisma.$queryRaw<RawInvoiceRow[]>`
    SELECT "id", "partCost", "laborCost", "returnShippingFee", "damageReport", "partsToReplace", "b2bDeducted", "customerRating", "customerReview"
    FROM "RepairOrder"
  `;
  const map = new Map<string, OrderInvoiceFields>();
  for (const r of rows) {
    map.set(r.id, {
      partCost: Number(r.partCost ?? 0),
      laborCost: Number(r.laborCost ?? 0),
      returnShippingFee: Number(r.returnShippingFee ?? 0),
      damageReport: r.damageReport ?? null,
      partsToReplace: r.partsToReplace ?? null,
      b2bDeducted: Number(r.b2bDeducted ?? 0),
      customerRating:
        r.customerRating !== null && r.customerRating !== undefined
          ? Number(r.customerRating)
          : null,
      customerReview: r.customerReview ?? null,
    });
  }
  return orders.map((o) => ({
    ...o,
    ...(map.get(o.id) ?? {
      partCost: 0,
      laborCost: 0,
      returnShippingFee: 0,
      damageReport: null,
      partsToReplace: null,
      b2bDeducted: 0,
      customerRating: null,
      customerReview: null,
    }),
  }));
}
