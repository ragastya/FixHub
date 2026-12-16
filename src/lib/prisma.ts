import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prismaKalkulatorV2: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prismaKalkulatorV2 ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prismaKalkulatorV2 = prisma;
}
