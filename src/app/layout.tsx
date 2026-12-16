import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Antrean Pengambilan Rapor",
  description: "Registrasi wali siswa dan antrean pengambilan rapor realtime",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <header className="no-print sticky top-0 z-40 bg-[#0b2a4a] text-white shadow">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
            <Link href="/" className="font-bold leading-tight">
              Antrean Rapor
              <span className="block text-xs font-normal text-sky-200">Registrasi wali siswa</span>
            </Link>
            <nav className="flex gap-1.5 text-sm sm:gap-2">
              <Link className="rounded-lg bg-white/10 px-3 py-2 hover:bg-white/20" href="/">Registrasi</Link>
              <Link className="rounded-lg bg-white/10 px-3 py-2 hover:bg-white/20" href="/antrean">Antrean</Link>
              {/* prefetch dimatikan: hasil prefetch saat belum login (redirect ke /admin/login)
                  akan tersimpan di router cache dan membuat halaman admin "tidak langsung masuk". */}
              <Link className="rounded-lg bg-amber-400 px-3 py-2 font-semibold text-slate-900 hover:bg-amber-300" href="/admin" prefetch={false}>Admin</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-5">{children}</main>
      </body>
    </html>
  );
}
