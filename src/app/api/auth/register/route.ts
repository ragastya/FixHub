import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_INVITE_CODE,
  COOKIE_NAMES,
  createUserAccount,
  findUserByEmail,
  savePartnerCurationFields,
  signSessionToken,
  type PortalRole,
} from "@/lib/auth-curation";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const portal = (body.portal || "CUSTOMER") as PortalRole;
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const name = String(body.name || "").trim();
    const phone = String(body.phone || "").trim();
    const address = String(body.address || "").trim();

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: "Nama lengkap, email, dan kata sandi wajib diisi." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Kata sandi minimal 6 karakter." },
        { status: 400 }
      );
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: "Email tersebut sudah terdaftar. Silakan gunakan halaman Masuk." },
        { status: 400 }
      );
    }

    // 1. REGISTER FIXHUB MITRA (WITH KYC, TOOLING AUDIT, BANK & SOP REQUIREMENTS)
    if (portal === "PARTNER") {
      const shopName = String(body.shopName || "").trim();
      const city = String(body.city || "").trim();
      const district = String(body.district || "").trim();
      const specialty = String(body.specialty || "").trim();
      const nikKtp = String(body.nikKtp || "").replace(/\D/g, "");
      const nibNumber = String(body.nibNumber || "").trim();
      const experienceYears = Number(body.experienceYears || 0);
      const certifications = String(body.certifications || "").trim();
      const toolsChecklist: string[] = Array.isArray(body.toolsChecklist)
        ? body.toolsChecklist.map(String)
        : [];
      const bankName = String(body.bankName || "").trim();
      const bankAccountNumber = String(body.bankAccountNumber || "").trim();
      const bankAccountHolder = String(body.bankAccountHolder || "").trim();
      const sopAgreed = Boolean(body.sopAgreed);

      if (!shopName || !city || !district || !address || !phone || !specialty) {
        return NextResponse.json(
          { error: "Data identitas bengkel, alamat lengkap, nomor WhatsApp, dan spesialisasi wajib diisi." },
          { status: 400 }
        );
      }
      if (nikKtp.length < 16) {
        return NextResponse.json(
          { error: "NIK KTP pemilik/teknisi wajib terdiri dari 16 digit angka yang valid." },
          { status: 400 }
        );
      }
      if (toolsChecklist.length < 3) {
        return NextResponse.json(
          { error: "Bengkel wajib memiliki minimal 3 peralatan servis standar (ESD/Multimeter/Solder/dll.)." },
          { status: 400 }
        );
      }
      if (!bankName || !bankAccountNumber || !bankAccountHolder) {
        return NextResponse.json(
          { error: "Data rekening bank/e-wallet untuk pencairan dana (Cash Out) wajib dilengkapi." },
          { status: 400 }
        );
      }
      if (!sopAgreed) {
        return NextResponse.json(
          { error: "Anda wajib menyetujui Pakta Integritas SOP Digital Seal & E-Warranty FixHub." },
          { status: 400 }
        );
      }

      const partner = await prisma.partner.create({
        data: {
          name,
          shopName,
          city,
          district,
          address,
          phone,
          specialty,
          rating: 5.0,
          reviewCount: 0,
          verified: false,
          isPro: false,
        },
      });

      await savePartnerCurationFields(partner.id, {
        curationStatus: "PENDING",
        curationNote: null,
        nikKtp,
        nibNumber: nibNumber || null,
        experienceYears: Math.max(1, experienceYears),
        certifications: certifications || "Portofolio Bengkel Mandiri",
        toolsChecklist,
        bankName,
        bankAccountNumber,
        bankAccountHolder,
        sopAgreed: true,
      });

      const user = await createUserAccount({
        email,
        password,
        name,
        phone,
        address,
        jobTitle: "Pemilik & Teknisi Utama",
        role: "PARTNER",
        partnerId: partner.id,
      });

      const cookieStore = await cookies();
      cookieStore.set(COOKIE_NAMES.PARTNER, signSessionToken(user.id), {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 14,
      });

      const { passwordHash: _pw, ...safeUser } = user;
      void _pw;
      return NextResponse.json({ user: safeUser, partner }, { status: 201 });
    }

    // 2. REGISTER FIXHUB ADMIN (REQUIRES AUTHORIZATION CODE)
    if (portal === "ADMIN") {
      const inviteCode = String(body.inviteCode || "").trim();
      if (inviteCode !== ADMIN_INVITE_CODE) {
        return NextResponse.json(
          {
            error: `Kode Otorisasi Admin tidak valid (Gunakan kode: ${ADMIN_INVITE_CODE}).`,
          },
          { status: 403 }
        );
      }

      const user = await createUserAccount({
        email,
        password,
        name,
        phone,
        address,
        jobTitle: String(body.jobTitle || "Platform Curator & Operations Admin"),
        role: "ADMIN",
      });

      const cookieStore = await cookies();
      cookieStore.set(COOKIE_NAMES.ADMIN, signSessionToken(user.id), {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 14,
      });

      const { passwordHash: _pw, ...safeUser } = user;
      void _pw;
      return NextResponse.json({ user: safeUser }, { status: 201 });
    }

    // 3. REGISTER FIXHUB PELANGGAN (CUSTOMER)
    const user = await createUserAccount({
      email,
      password,
      name,
      phone,
      address,
      role: "CUSTOMER",
    });

    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAMES.CUSTOMER, signSessionToken(user.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });

    const { passwordHash: _pw, ...safeUser } = user;
    void _pw;
    return NextResponse.json({ user: safeUser }, { status: 201 });
  } catch (error) {
    console.error("Register POST error:", error);
    return NextResponse.json(
      { error: "Gagal mendaftarkan akun baru." },
      { status: 500 }
    );
  }
}
