import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_NAMES, type PortalRole } from "@/lib/auth-curation";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const portal = (body.portal || "CUSTOMER") as PortalRole;
    if (COOKIE_NAMES[portal]) {
      const cookieStore = await cookies();
      cookieStore.delete(COOKIE_NAMES[portal]);
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
