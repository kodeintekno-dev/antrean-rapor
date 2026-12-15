import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual, createHash } from "crypto";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";

function safeEqual(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!rateLimit(`login:${clientIp(req)}`, 5, 60_000)) {
    return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi sebentar lagi." }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  const password = String(body.password ?? "");
  const expectedPass = process.env.ADMIN_PASSWORD;
  if (!expectedPass || !process.env.SESSION_SECRET) {
    return NextResponse.json(
      { error: "ADMIN_PASSWORD atau SESSION_SECRET belum diatur di environment" },
      { status: 500 },
    );
  }
  if (!safeEqual(password, expectedPass)) {
    return NextResponse.json({ error: "Password salah" }, { status: 401 });
  }
  const token = await createSessionToken("admin");
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}
