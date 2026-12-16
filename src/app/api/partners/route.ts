import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  enrichPartnersWithCuration,
  ensureAuthAccountsSeeded,
  getPortalSession,
  savePartnerCurationFields,
} from "@/lib/auth-curation";

export async function GET(req: Request) {
  try {
    await ensureAuthAccountsSeeded();
    const { searchParams } = new URL(req.url);
    const verifiedOnly = searchParams.get("verifiedOnly") === "true";

    const rawPartners = await prisma.partner.findMany({
      where: verifiedOnly ? { verified: true } : undefined,
      orderBy: [{ isPro: "desc" }, { rating: "desc" }],
    });

    const partners = await enrichPartnersWithCuration(rawPartners);
    return NextResponse.json({ partners });
  } catch (error) {
    console.error("Partners GET error:", error);
    return NextResponse.json({ error: "Gagal memuat mitra." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const adminSession = await getPortalSession("ADMIN");
    if (!adminSession.user) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Admin yang dapat mengubah status kurasi mitra." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { id, verified, isPro, curationAction, curationNote } = body;
    if (!id) {
      return NextResponse.json({ error: "Partner ID wajib diisi." }, { status: 400 });
    }

    if (curationAction === "APPROVE") {
      await prisma.partner.update({
        where: { id },
        data: { verified: true },
      });
      await savePartnerCurationFields(id, {
        curationStatus: "APPROVED",
        curationNote:
          curationNote ||
          "Lolos kurasi KYC, sertifikasi, kelengkapan alat bengkel & SOP FixHub.",
      });
    } else if (curationAction === "REJECT") {
      await prisma.partner.update({
        where: { id },
        data: { verified: false },
      });
      await savePartnerCurationFields(id, {
        curationStatus: "REJECTED",
        curationNote:
          curationNote ||
          "Berkas belum memenuhi syarat standar peralatan/identitas bengkel FixHub.",
      });
    } else {
      await prisma.partner.update({
        where: { id },
        data: {
          ...(typeof verified === "boolean" ? { verified } : {}),
          ...(typeof isPro === "boolean" ? { isPro } : {}),
        },
      });
      if (typeof verified === "boolean") {
        await savePartnerCurationFields(id, {
          curationStatus: verified ? "APPROVED" : "PENDING",
        });
      }
    }

    const updated = await prisma.partner.findUniqueOrThrow({ where: { id } });
    const [partner] = await enrichPartnersWithCuration([updated]);
    return NextResponse.json({ partner });
  } catch (error) {
    console.error("Partners PATCH error:", error);
    return NextResponse.json({ error: "Gagal memperbarui mitra." }, { status: 500 });
  }
}
