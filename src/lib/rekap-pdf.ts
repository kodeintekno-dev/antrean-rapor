import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { statusLabel, formatTime, type Status } from "@/lib/status";

export type PdfRow = {
  studentId: string;
  studentName: string;
  queueNumber: number | null;
  registrationId: string | null;
  status: Status | null;
  registeredAt: string | null;
  calledAt: string | null;
  completedAt: string | null;
};
export type PdfClass = { id: string; name: string; rows: PdfRow[] };

// Area kosong pada kop surat (A4 = 210 x 297 mm): header ~22% atas, footer ~10% bawah.
const MARGIN_TOP = 45;
const MARGIN_BOTTOM = 32;
const MARGIN_X = 15;
const SIG_W = 30;
const SIG_H = 12;

async function toDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result as string);
      fr.onerror = () => resolve(null);
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function buildRekapPdf(report: PdfClass[], periodName = ""): Promise<Blob> {
  const kop = await toDataUrl("/kop-surat.jpg");
  const sigs = new Map<string, string>();
  const ids = report.flatMap((c) => c.rows.map((r) => r.registrationId).filter((v): v is string => !!v));
  await Promise.all(
    ids.map(async (id) => {
      const d = await toDataUrl(`/api/admin/signature/${id}`);
      if (d) sigs.set(id, d);
    }),
  );

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const drawn = new Set<number>();
  const drawBackground = () => {
    const n = doc.getCurrentPageInfo().pageNumber;
    if (drawn.has(n)) return;
    drawn.add(n);
    if (kop) doc.addImage(kop, "JPEG", 0, 0, pageW, pageH);
  };

  drawBackground();
  doc.setTextColor(11, 42, 74);
  doc.setFont("helvetica", "bold").setFontSize(14);
  doc.text("REKAP PENGAMBILAN RAPOR", pageW / 2, MARGIN_TOP, { align: "center" });
  doc.setFont("helvetica", "normal").setFontSize(9);
  const tanggal = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" }).format(new Date());
  doc.text(periodName ? `${periodName} • ${tanggal}` : tanggal, pageW / 2, MARGIN_TOP + 5, { align: "center" });

  let y = MARGIN_TOP + 12;
  for (const c of report) {
    if (y > pageH - MARGIN_BOTTOM - 30) {
      doc.addPage();
      drawBackground();
      y = MARGIN_TOP;
    }
    const hadir = c.rows.filter((r) => r.status).length;
    doc.setFont("helvetica", "bold").setFontSize(11);
    doc.text(`Kelas ${c.name} (${hadir}/${c.rows.length} hadir)`, MARGIN_X, y);

    autoTable(doc, {
      startY: y + 3,
      margin: { top: MARGIN_TOP, bottom: MARGIN_BOTTOM, left: MARGIN_X, right: MARGIN_X },
      head: [["No.", "Nama Siswa", "Jam Registrasi", "Jam Dipanggil", "Jam Selesai", "Status", "Tanda Tangan"]],
      body: c.rows.map((r) => [
        r.queueNumber ?? "-",
        r.studentName,
        formatTime(r.registeredAt),
        formatTime(r.calledAt),
        formatTime(r.completedAt),
        r.status ? statusLabel[r.status] : "Belum Hadir",
        { content: "", sigId: r.registrationId } as unknown as string,
      ]),
      theme: "grid",
      styles: { fontSize: 8.5, valign: "middle", cellPadding: 1.5, minCellHeight: SIG_H + 2 },
      headStyles: { fillColor: [11, 42, 74], textColor: 255, minCellHeight: 8 },
      columnStyles: {
        0: { cellWidth: 12, halign: "center" },
        2: { cellWidth: 24 },
        3: { cellWidth: 24 },
        4: { cellWidth: 24 },
        5: { cellWidth: 22 },
        6: { cellWidth: SIG_W + 4 },
      },
      willDrawPage: drawBackground,
      didDrawCell: (data) => {
        if (data.section !== "body" || data.column.index !== 6) return;
        const raw = data.cell.raw as { sigId?: string | null } | string | undefined;
        const id = raw && typeof raw === "object" ? raw.sigId : null;
        const img = id ? sigs.get(id) : null;
        if (img) {
          doc.addImage(img, "PNG", data.cell.x + 2, data.cell.y + 1, SIG_W, SIG_H);
        } else {
          doc.text("-", data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2, {
            align: "center",
            baseline: "middle",
          });
        }
      },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = ((doc as any).lastAutoTable.finalY as number) + 10;
  }

  return doc.output("blob");
}
