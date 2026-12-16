import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { ensureSeeded } from "./seed";
import {
  COOKIE_NAMES,
  signSessionToken,
  verifySessionToken,
  type PortalRole,
} from "./session-token";

export { COOKIE_NAMES, signSessionToken, verifySessionToken, type PortalRole };

export const ADMIN_INVITE_CODE = process.env.ADMIN_INVITE_CODE || "FIXHUB-ADMIN-2026";

export function hashPassword(password: string): string {
  return crypto
    .createHash("sha256")
    .update(`fixhub_pw_v1:${password}`)
    .digest("hex");
}

function makeId(): string {
  return crypto.randomBytes(12).toString("hex");
}

export interface UserAccountRow {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  phone: string | null;
  address: string | null;
  jobTitle: string | null;
  role: PortalRole;
  partnerId: string | null;
  createdAt: string;
}

export interface PartnerCurationFields {
  curationStatus: string;
  curationNote: string | null;
  nikKtp: string | null;
  nibNumber: string | null;
  experienceYears: number;
  certifications: string | null;
  toolsChecklist: string[];
  bankName: string | null;
  bankAccountNumber: string | null;
  bankAccountHolder: string | null;
  sopAgreed: boolean;
}

interface RawPartnerCurationRow {
  id: string;
  curationStatus: string | null;
  curationNote: string | null;
  nikKtp: string | null;
  nibNumber: string | null;
  experienceYears: number | bigint | null;
  certifications: string | null;
  toolsChecklist: string | null;
  bankName: string | null;
  bankAccountNumber: string | null;
  bankAccountHolder: string | null;
  sopAgreed: number | bigint | boolean | null;
}

export async function savePartnerCurationFields(
  partnerId: string,
  fields: Partial<{
    curationStatus: string;
    curationNote: string | null;
    nikKtp: string | null;
    nibNumber: string | null;
    experienceYears: number;
    certifications: string | null;
    toolsChecklist: string[];
    bankName: string | null;
    bankAccountNumber: string | null;
    bankAccountHolder: string | null;
    sopAgreed: boolean;
  }>
): Promise<void> {
  const rows = await prisma.$queryRaw<RawPartnerCurationRow[]>`
    SELECT "id", "curationStatus", "curationNote", "nikKtp", "nibNumber", "experienceYears",
           "certifications", "toolsChecklist", "bankName", "bankAccountNumber", "bankAccountHolder", "sopAgreed"
    FROM "Partner"
    WHERE "id" = ${partnerId}
    LIMIT 1
  `;
  const cur = rows[0];
  if (!cur) return;

  const curationStatus = fields.curationStatus ?? cur.curationStatus ?? "APPROVED";
  const curationNote =
    fields.curationNote !== undefined ? fields.curationNote : cur.curationNote;
  const nikKtp = fields.nikKtp !== undefined ? fields.nikKtp : cur.nikKtp;
  const nibNumber = fields.nibNumber !== undefined ? fields.nibNumber : cur.nibNumber;
  const experienceYears =
    fields.experienceYears !== undefined
      ? Math.max(0, Math.round(fields.experienceYears))
      : Number(cur.experienceYears ?? 3);
  const certifications =
    fields.certifications !== undefined ? fields.certifications : cur.certifications;
  const toolsJson =
    fields.toolsChecklist !== undefined
      ? JSON.stringify(fields.toolsChecklist)
      : cur.toolsChecklist;
  const bankName = fields.bankName !== undefined ? fields.bankName : cur.bankName;
  const bankAccountNumber =
    fields.bankAccountNumber !== undefined
      ? fields.bankAccountNumber
      : cur.bankAccountNumber;
  const bankAccountHolder =
    fields.bankAccountHolder !== undefined
      ? fields.bankAccountHolder
      : cur.bankAccountHolder;
  const sopAgreed =
    fields.sopAgreed !== undefined
      ? Boolean(fields.sopAgreed)
      : cur.sopAgreed !== null && cur.sopAgreed !== undefined
      ? Boolean(cur.sopAgreed)
      : true;

  await prisma.partner.update({
    where: { id: partnerId },
    data: {
      curationStatus,
      curationNote,
      nikKtp,
      nibNumber,
      experienceYears,
      certifications,
      toolsChecklist: toolsJson,
      bankName,
      bankAccountNumber,
      bankAccountHolder,
      sopAgreed,
    },
  });
}

export async function enrichPartnersWithCuration<T extends { id: string; verified: boolean }>(
  partners: T[]
): Promise<Array<T & PartnerCurationFields>> {
  if (partners.length === 0) return [];
  const rows = await prisma.$queryRaw<RawPartnerCurationRow[]>`
    SELECT "id", "curationStatus", "curationNote", "nikKtp", "nibNumber", "experienceYears",
           "certifications", "toolsChecklist", "bankName", "bankAccountNumber", "bankAccountHolder", "sopAgreed"
    FROM "Partner"
  `;
  const map = new Map<string, RawPartnerCurationRow>();
  for (const r of rows) map.set(r.id, r);

  return partners.map((p) => {
    const raw = map.get(p.id);
    let parsedTools: string[] = [];
    if (raw?.toolsChecklist) {
      try {
        parsedTools = JSON.parse(raw.toolsChecklist);
      } catch {
        parsedTools = [];
      }
    } else if (p.verified) {
      parsedTools = [
        "ESD-Safe Mat & Gelang Anti-Statis",
        "Multimeter Digital & DC Power Supply",
        "Soldering & Hot Air Rework Station",
        "Mikroskop Servis Digital",
      ];
    }

    return {
      ...p,
      curationStatus: raw?.curationStatus || (p.verified ? "APPROVED" : "PENDING"),
      curationNote: raw?.curationNote ?? null,
      nikKtp: raw?.nikKtp ?? null,
      nibNumber: raw?.nibNumber ?? null,
      experienceYears: Number(raw?.experienceYears ?? 3),
      certifications: raw?.certifications ?? null,
      toolsChecklist: parsedTools,
      bankName: raw?.bankName ?? null,
      bankAccountNumber: raw?.bankAccountNumber ?? null,
      bankAccountHolder: raw?.bankAccountHolder ?? null,
      sopAgreed: Boolean(raw?.sopAgreed ?? true),
    };
  });
}

let authSeedPromise: Promise<void> | null = null;

export async function ensureAuthAccountsSeeded(): Promise<void> {
  await ensureSeeded();
  if (!authSeedPromise) {
    authSeedPromise = runAuthSeed()
      .catch((err) => console.error("Auth seed error:", err))
      .finally(() => {
        authSeedPromise = null;
      });
  }
  return authSeedPromise;
}

async function runAuthSeed() {
  const existing = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "UserAccount" LIMIT 1
  `;
  if (existing.length > 0) return;

  const partners = await prisma.partner.findMany({ orderBy: { createdAt: "asc" } });
  const now = new Date();
  const pwDefault = hashPassword("123456");
  const pwAdmin = hashPassword("admin123");

  // 1. Admin Account
  await prisma.userAccount.create({
    data: {
      id: makeId(),
      email: "admin@fixhub.id",
      passwordHash: pwAdmin,
      name: "Ragastya Arie (Admin FixHub)",
      phone: "0811-9000-454",
      address: "Kampus JGU, Grand Depok City",
      jobTitle: "Head of Platform Operations & Partner Curation",
      role: "ADMIN",
      partnerId: null,
      createdAt: now,
    },
  });

  // 2. Customer Account
  await prisma.userAccount.create({
    data: {
      id: makeId(),
      email: "nadia.putri@jgu.ac.id",
      passwordHash: pwDefault,
      name: "Nadia Putri",
      phone: "0812-3456-7890",
      address: "Kampus JGU, Jl. Boulevard Grand Depok City",
      jobTitle: null,
      role: "CUSTOMER",
      partnerId: null,
      createdAt: now,
    },
  });

  // 3. Approved Partner Accounts + KYC Data
  const partnerEmails = [
    "rizky@techcare.id",
    "andi@margondapro.id",
    "budi@kalimulyafix.id",
    "siti@jakselclinic.id",
  ];

  for (let i = 0; i < partners.length; i++) {
    const pt = partners[i];
    const email = partnerEmails[i] || `mitra${i + 1}@fixhub.id`;
    await savePartnerCurationFields(pt.id, {
      curationStatus: "APPROVED",
      nikKtp: `327601150895000${i + 1}`,
      nibNumber: `912030088120${i + 1}`,
      experienceYears: 4 + i,
      certifications: "Sertifikasi Kompetensi Teknisi Laptop & Micro-Soldering BNSP",
      toolsChecklist: [
        "ESD-Safe Mat & Gelang Anti-Statis",
        "Multimeter Digital & DC Power Supply",
        "Soldering & Hot Air Rework Station",
        "Mikroskop Servis Digital",
        "Alat Pres & Separator LCD",
      ],
      bankName: "BCA",
      bankAccountNumber: `712099881${i + 1}`,
      bankAccountHolder: pt.name,
      sopAgreed: true,
    });

    await prisma.userAccount.create({
      data: {
        id: makeId(),
        email,
        passwordHash: pwDefault,
        name: pt.name,
        phone: pt.phone,
        address: pt.address,
        jobTitle: "Pemilik & Teknisi Utama",
        role: "PARTNER",
        partnerId: pt.id,
        createdAt: now,
      },
    });
  }

  // 4. Seed 1 Sample PENDING Partner Applicant so Admin immediately sees Curation Notification!
  const pendingPartner = await prisma.partner.create({
    data: {
      name: "Hendro Kusuma",
      shopName: "Beji Motherboard & Gadget Studio",
      city: "Depok",
      district: "Beji Timur",
      address: "Jl. Taufiqurrahman No. 14, Beji Timur, Depok",
      phone: "0813-8877-6655",
      specialty: "Laptop Motherboard, BGA Rework & MacBook",
      rating: 5.0,
      reviewCount: 0,
      verified: false,
      isPro: false,
    },
  });

  await savePartnerCurationFields(pendingPartner.id, {
    curationStatus: "PENDING",
    curationNote: null,
    nikKtp: "3276052204960004",
    nibNumber: "9120400995511",
    experienceYears: 5,
    certifications: "Sertifikat Pelatihan BGA Rework & Schematic Reading Laptop",
    toolsChecklist: [
      "ESD-Safe Mat & Gelang Anti-Statis",
      "Multimeter Digital & DC Power Supply",
      "Soldering & Hot Air Rework Station",
      "Mikroskop Servis Digital",
    ],
    bankName: "Mandiri",
    bankAccountNumber: "1570009988112",
    bankAccountHolder: "Hendro Kusuma",
    sopAgreed: true,
  });

  await prisma.userAccount.create({
    data: {
      id: makeId(),
      email: "hendro@bejilaptop.id",
      passwordHash: pwDefault,
      name: "Hendro Kusuma",
      phone: "0813-8877-6655",
      address: "Jl. Taufiqurrahman No. 14, Beji Timur, Depok",
      jobTitle: "Pemilik & Teknisi Utama",
      role: "PARTNER",
      partnerId: pendingPartner.id,
      createdAt: now,
    },
  });
}

export async function findUserByEmail(email: string): Promise<UserAccountRow | null> {
  await ensureAuthAccountsSeeded();
  const cleanEmail = email.trim().toLowerCase();
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      email: string;
      passwordHash: string;
      name: string;
      phone: string | null;
      address: string | null;
      jobTitle: string | null;
      role: string;
      partnerId: string | null;
      createdAt: unknown;
    }>
  >`
    SELECT "id", "email", "passwordHash", "name", "phone", "address", "jobTitle", "role", "partnerId", "createdAt"
    FROM "UserAccount"
    WHERE LOWER("email") = ${cleanEmail}
    LIMIT 1
  `;
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    email: r.email,
    passwordHash: r.passwordHash,
    name: r.name,
    phone: r.phone,
    address: r.address,
    jobTitle: r.jobTitle,
    role: r.role as PortalRole,
    partnerId: r.partnerId,
    createdAt: String(r.createdAt),
  };
}

export async function findUserById(id: string): Promise<UserAccountRow | null> {
  await ensureAuthAccountsSeeded();
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      email: string;
      passwordHash: string;
      name: string;
      phone: string | null;
      address: string | null;
      jobTitle: string | null;
      role: string;
      partnerId: string | null;
      createdAt: unknown;
    }>
  >`
    SELECT "id", "email", "passwordHash", "name", "phone", "address", "jobTitle", "role", "partnerId", "createdAt"
    FROM "UserAccount"
    WHERE "id" = ${id}
    LIMIT 1
  `;
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    email: r.email,
    passwordHash: r.passwordHash,
    name: r.name,
    phone: r.phone,
    address: r.address,
    jobTitle: r.jobTitle,
    role: r.role as PortalRole,
    partnerId: r.partnerId,
    createdAt: String(r.createdAt),
  };
}

export async function createUserAccount(params: {
  email: string;
  password: string;
  name: string;
  phone?: string;
  address?: string;
  jobTitle?: string;
  role: PortalRole;
  partnerId?: string | null;
}): Promise<UserAccountRow> {
  const id = makeId();
  const email = params.email.trim().toLowerCase();
  const passwordHash = hashPassword(params.password);
  const now = new Date();
  const nowIso = now.toISOString();

  await prisma.userAccount.create({
    data: {
      id,
      email,
      passwordHash,
      name: params.name.trim(),
      phone: params.phone?.trim() || null,
      address: params.address?.trim() || null,
      jobTitle: params.jobTitle?.trim() || null,
      role: params.role,
      partnerId: params.partnerId || null,
      createdAt: now,
    },
  });

  return {
    id,
    email,
    passwordHash,
    name: params.name.trim(),
    phone: params.phone?.trim() || null,
    address: params.address?.trim() || null,
    jobTitle: params.jobTitle?.trim() || null,
    role: params.role,
    partnerId: params.partnerId || null,
    createdAt: nowIso,
  };
}

export async function getPortalSession(portal: PortalRole) {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAMES[portal])?.value;
  const userId = verifySessionToken(token);
  if (!userId) return { user: null, partner: null };

  const user = await findUserById(userId);
  if (!user || user.role !== portal) {
    return { user: null, partner: null };
  }

  let partner = null;
  if (user.partnerId) {
    const rawPartner = await prisma.partner.findUnique({
      where: { id: user.partnerId },
    });
    if (rawPartner) {
      const [enriched] = await enrichPartnersWithCuration([rawPartner]);
      partner = enriched;
    }
  }

  const { passwordHash: _pw, ...safeUser } = user;
  void _pw;
  return { user: safeUser, partner };
}
