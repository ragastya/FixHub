import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  COOKIE_NAMES,
  findUserByEmail,
  hashPassword,
  signSessionToken,
  type PortalRole,
} from "@/lib/auth-curation";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const portal = (body.portal || "CUSTOMER") as PortalRole;
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!["CUSTOMER", "PARTNER", "ADMIN"].includes(portal)) {
      return NextResponse.json({ error: "Portal tidak valid." }, { status: 400 });
    }
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email dan kata sandi wajib diisi." },
        { status: 400 }
      );
    }

    const user = await findUserByEmail(email);
    if (!user || user.passwordHash !== hashPassword(password)) {
      return NextResponse.json(
        { error: "Email atau kata sandi tidak sesuai." },
        { status: 401 }
      );
    }

    if (user.role !== portal) {
      const portalNames: Record<PortalRole, string> = {
        CUSTOMER: "FixHub Pelanggan",
        PARTNER: "FixHub Mitra",
        ADMIN: "FixHub Admin",
      };
      return NextResponse.json(
        {
          error: `Akun ini terdaftar sebagai ${portalNames[user.role]}. Silakan login di portal yang sesuai.`,
        },
        { status: 403 }
      );
    }

    const token = signSessionToken(user.id);
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAMES[portal], token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });

    const { passwordHash: _pw, ...safeUser } = user;
    void _pw;
    return NextResponse.json({ user: safeUser });
  } catch (error) {
    console.error("Login POST error:", error);
    return NextResponse.json({ error: "Gagal memproses login." }, { status: 500 });
  }
}
