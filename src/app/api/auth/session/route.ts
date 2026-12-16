import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getPortalSession,
  hashPassword,
  savePartnerCurationFields,
  type PortalRole,
} from "@/lib/auth-curation";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const portal = (searchParams.get("portal") || "CUSTOMER") as PortalRole;
    if (!["CUSTOMER", "PARTNER", "ADMIN"].includes(portal)) {
      return NextResponse.json({ user: null, partner: null });
    }
    const session = await getPortalSession(portal);
    return NextResponse.json(session);
  } catch (error) {
    console.error("Session GET error:", error);
    return NextResponse.json({ user: null, partner: null });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const portal = (body.portal || "CUSTOMER") as PortalRole;
    const session = await getPortalSession(portal);

    if (!session.user) {
      return NextResponse.json({ error: "Sesi login tidak ditemukan." }, { status: 401 });
    }

    const name = body.name ? String(body.name).trim() : session.user.name;
    const phone = body.phone !== undefined ? String(body.phone).trim() || null : session.user.phone;
    const address =
      body.address !== undefined ? String(body.address).trim() || null : session.user.address;
    const jobTitle =
      body.jobTitle !== undefined ? String(body.jobTitle).trim() || null : session.user.jobTitle;
    const newPassword = body.newPassword ? String(body.newPassword) : "";

    if (newPassword && newPassword.length < 6) {
      return NextResponse.json(
        { error: "Kata sandi baru minimal 6 karakter." },
        { status: 400 }
      );
    }

    if (newPassword) {
      const pwHash = hashPassword(newPassword);
      await prisma.$executeRaw`
        UPDATE "UserAccount"
        SET "name" = ${name},
            "phone" = ${phone},
            "address" = ${address},
            "jobTitle" = ${jobTitle},
            "passwordHash" = ${pwHash}
        WHERE "id" = ${session.user.id}
      `;
    } else {
      await prisma.$executeRaw`
        UPDATE "UserAccount"
        SET "name" = ${name},
            "phone" = ${phone},
            "address" = ${address},
            "jobTitle" = ${jobTitle}
        WHERE "id" = ${session.user.id}
      `;
    }

    // Update Partner shop & bank profile if PARTNER
    if (portal === "PARTNER" && session.user.partnerId) {
      await prisma.partner.update({
        where: { id: session.user.partnerId },
        data: {
          name,
          ...(body.shopName ? { shopName: String(body.shopName).trim() } : {}),
          ...(body.city ? { city: String(body.city).trim() } : {}),
          ...(body.district ? { district: String(body.district).trim() } : {}),
          ...(address ? { address } : {}),
          ...(phone ? { phone } : {}),
          ...(body.specialty ? { specialty: String(body.specialty).trim() } : {}),
        },
      });

      await savePartnerCurationFields(session.user.partnerId, {
        ...(body.bankName !== undefined ? { bankName: String(body.bankName).trim() } : {}),
        ...(body.bankAccountNumber !== undefined
          ? { bankAccountNumber: String(body.bankAccountNumber).trim() }
          : {}),
        ...(body.bankAccountHolder !== undefined
          ? { bankAccountHolder: String(body.bankAccountHolder).trim() }
          : {}),
        ...(body.certifications !== undefined
          ? { certifications: String(body.certifications).trim() }
          : {}),
        ...(body.resubmitCuration ? { curationStatus: "PENDING" } : {}),
      });
    }

    const updatedSession = await getPortalSession(portal);
    return NextResponse.json(updatedSession);
  } catch (error) {
    console.error("Session PATCH error:", error);
    return NextResponse.json({ error: "Gagal menyimpan profil." }, { status: 500 });
  }
}
