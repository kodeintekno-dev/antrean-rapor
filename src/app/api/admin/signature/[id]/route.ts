import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Kirim tanda tangan sebagai gambar PNG, agar rekap tidak membawa semua base64 dalam satu response.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const reg = await prisma.registration.findUnique({ where: { id }, select: { signature: true } });
  const match = reg?.signature.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(match[1], "base64"), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
