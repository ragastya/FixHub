import { NextResponse } from "next/server";
import { runSmartDiagnostics, type DeviceType } from "@/lib/diagnostics";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const deviceType = (body.deviceType || "LAPTOP") as DeviceType;
    const deviceBrand = String(body.deviceBrand || "Generic").trim();
    const deviceModel = String(body.deviceModel || "Standard").trim();
    const selectedSymptoms = Array.isArray(body.selectedSymptoms)
      ? body.selectedSymptoms.map(String)
      : [];
    const symptomNotes = String(body.symptomNotes || "");

    const diagnosis = runSmartDiagnostics({
      deviceType,
      deviceBrand,
      deviceModel,
      selectedSymptoms,
      symptomNotes,
    });

    const partners = await prisma.partner.findMany({
      where: { verified: true },
      orderBy: [{ isPro: "desc" }, { rating: "desc" }],
    });

    return NextResponse.json({ diagnosis, partners });
  } catch (error) {
    console.error("Diagnose error:", error);
    return NextResponse.json(
      { error: "Gagal memproses diagnosa AI." },
      { status: 500 }
    );
  }
}
