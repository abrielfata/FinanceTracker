import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ExportData } from './helpers';

interface PdfOptions {
  userName?: string;
  userEmail?: string;
}

const BULAN_NAMA = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des',
];

const formatRp = (amount: number): string => {
  const num = Number(amount) || 0;
  const prefix = num < 0 ? '-Rp ' : 'Rp ';
  return prefix + Math.abs(Math.round(num)).toLocaleString('id-ID');
};

const formatDateShort = (dateStr: string): string => {
  if (!dateStr) return '-';
  const parts = String(dateStr).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return String(dateStr);
  const [y, m, d] = parts;
  return `${d} ${BULAN_NAMA[(m || 1) - 1] || ''} ${y}`;
};

const PRIMARY_RGB: [number, number, number] = [0, 53, 39];       // #003527
const PRIMARY_LIGHT: [number, number, number] = [244, 247, 245];  // #F4F7F5
const BORDER_RGB: [number, number, number] = [229, 231, 235];     // #E5E7EB
const TEXT_DARK: [number, number, number] = [21, 28, 39];         // #151C27
const TEXT_MUTED: [number, number, number] = [89, 98, 93];        // #59625D
const EMERALD_RGB: [number, number, number] = [5, 150, 105];      // #059669
const ROSE_RGB: [number, number, number] = [225, 29, 72];         // #E11D48
const AMBER_RGB: [number, number, number] = [180, 83, 9];         // #B45309

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

export const exportToPdf = (data: ExportData, filename: string, options: PdfOptions = {}) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const transaksi = Array.isArray(data.transaksi) ? data.transaksi : [];
  const tagihan = Array.isArray(data.tagihan) ? data.tagihan : [];
  const budget = Array.isArray(data.budget) ? data.budget : [];
  const savingGoals = Array.isArray(data.savingGoals) ? data.savingGoals : [];

  const sortedDates = transaksi
    .map((t) => String(t.tanggal || '').slice(0, 10))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  const periodeLabel =
    sortedDates.length > 0
      ? `${formatDateShort(sortedDates[0])} – ${formatDateShort(sortedDates[sortedDates.length - 1])}`
      : 'Semua Periode';

  const printedAt = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  // ─── Header Banner ────────────────────────────────────────────────────────
  doc.setFillColor(...PRIMARY_RGB);
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('FiTrack', margin, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(214, 236, 226);
  doc.text('Laporan Keuangan Pribadi', margin, 20.5);

  doc.setFontSize(8.5);
  doc.setTextColor(235, 246, 241);
  doc.text(`Periode: ${periodeLabel}`, pageWidth - margin, 13.5, { align: 'right' });
  doc.text(`Dicetak: ${printedAt}`, pageWidth - margin, 19, { align: 'right' });
  if (options.userName || options.userEmail) {
    const owner = options.userName
      ? `${options.userName}${options.userEmail ? ` (${options.userEmail})` : ''}`
      : options.userEmail!;
    doc.text(owner, pageWidth - margin, 24.5, { align: 'right' });
  }

  // ─── Helper Section Heading ───────────────────────────────────────────────
  const drawSectionTitle = (title: string, yPos: number): number => {
    let y = yPos;
    if (y > pageHeight - 40) {
      doc.addPage();
      y = margin + 4;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...PRIMARY_RGB);
    doc.text(title.toUpperCase(), margin, y);
    doc.setDrawColor(...BORDER_RGB);
    doc.setLineWidth(0.35);
    doc.line(margin, y + 2, pageWidth - margin, y + 2);
    return y + 6;
  };

  // ─── 1. Ringkasan Keuangan (Executive Summary Cards) ──────────────────────
  const totalPemasukan = transaksi.reduce(
    (sum, item) => (item.jenis === 'pemasukan' ? sum + Number(item.nominal || 0) : sum),
    0
  );
  const totalPengeluaran = transaksi.reduce(
    (sum, item) => (item.jenis === 'pengeluaran' ? sum + Number(item.nominal || 0) : sum),
    0
  );
  const selisih = totalPemasukan - totalPengeluaran;
  const savingRate =
    totalPemasukan > 0 ? Math.round((selisih / totalPemasukan) * 100) : 0;

  let cursorY = 44;
  cursorY = drawSectionTitle('1. Ringkasan Keuangan', cursorY);

  const gap = 4;
  const cardW = (contentWidth - gap * 2) / 3;
  const cardH = 21;

  const summaryCards: Array<{
    label: string;
    value: string;
    sub: string;
    color: [number, number, number];
    bg: [number, number, number];
  }> = [
    {
      label: 'TOTAL PEMASUKAN',
      value: formatRp(totalPemasukan),
      sub: `${transaksi.filter((t) => t.jenis === 'pemasukan').length} transaksi masuk`,
      color: EMERALD_RGB,
      bg: [244, 251, 247],
    },
    {
      label: 'TOTAL PENGELUARAN',
      value: formatRp(totalPengeluaran),
      sub: `${transaksi.filter((t) => t.jenis === 'pengeluaran').length} transaksi keluar`,
      color: ROSE_RGB,
      bg: [255, 245, 246],
    },
    {
      label: selisih >= 0 ? 'SURPLUS BERSIH' : 'DEFISIT BERSIH',
      value: `${selisih >= 0 ? '' : ''}${formatRp(selisih)}`,
      sub: totalPemasukan > 0 ? `Rasio hemat: ${savingRate}%` : 'Belum ada pemasukan',
      color: selisih >= 0 ? PRIMARY_RGB : AMBER_RGB,
      bg: selisih >= 0 ? PRIMARY_LIGHT : [255, 250, 235],
    },
  ];

  summaryCards.forEach((card, idx) => {
    const x = margin + idx * (cardW + gap);
    doc.setFillColor(...card.bg);
    doc.setDrawColor(...BORDER_RGB);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, cursorY, cardW, cardH, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(card.label, x + 4, cursorY + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...card.color);
    doc.text(card.value, x + 4, cursorY + 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(card.sub, x + 4, cursorY + 18);
  });

  cursorY += cardH + 10;

  // ─── 2. Ringkasan Pengeluaran per Kategori ────────────────────────────────
  const expenseByCat = new Map<string, number>();
  transaksi.forEach((t) => {
    if (t.jenis === 'pengeluaran') {
      const key = t.kategori || 'Lainnya';
      expenseByCat.set(key, (expenseByCat.get(key) || 0) + Number(t.nominal || 0));
    }
  });
  const categoryRows = Array.from(expenseByCat.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([kategori, total], idx) => {
      const pct = totalPengeluaran > 0 ? ((total / totalPengeluaran) * 100).toFixed(1) : '0.0';
      return [String(idx + 1), kategori, formatRp(total), `${pct}%`];
    });

  if (categoryRows.length > 0) {
    cursorY = drawSectionTitle('2. Ringkasan Pengeluaran per Kategori', cursorY);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['No', 'Kategori', 'Total Pengeluaran', 'Porsi']],
      body: categoryRows,
      foot: [['', 'TOTAL', formatRp(totalPengeluaran), '100.0%']],
      theme: 'grid',
      headStyles: {
        fillColor: PRIMARY_RGB,
        textColor: 255,
        fontSize: 8.5,
        fontStyle: 'bold',
      },
      bodyStyles: {
        fontSize: 8.3,
        textColor: TEXT_DARK,
        cellPadding: 2.6,
      },
      footStyles: {
        fillColor: PRIMARY_LIGHT,
        textColor: PRIMARY_RGB,
        fontSize: 8.5,
        fontStyle: 'bold',
      },
      alternateRowStyles: { fillColor: [250, 250, 248] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 12 },
        2: { halign: 'right', cellWidth: 42 },
        3: { halign: 'right', cellWidth: 22 },
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 10;
  }

  // ─── 3. Rincian Riwayat Transaksi ─────────────────────────────────────────
  const sectionTxNum = categoryRows.length > 0 ? 3 : 2;
  cursorY = drawSectionTitle(`${sectionTxNum}. Rincian Transaksi`, cursorY);
  if (transaksi.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...TEXT_MUTED);
    doc.text('Belum ada transaksi tercatat.', margin, cursorY + 4);
    cursorY += 12;
  } else {
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Tanggal', 'Kategori', 'Catatan', 'Jenis', 'Nominal']],
      body: transaksi.map((item) => [
        formatDateShort(item.tanggal),
        item.kategori || '-',
        item.deskripsi || '-',
        item.jenis === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran',
        formatRp(item.nominal),
      ]),
      theme: 'striped',
      headStyles: {
        fillColor: PRIMARY_RGB,
        textColor: 255,
        fontSize: 8.3,
        fontStyle: 'bold',
      },
      bodyStyles: {
        fontSize: 8,
        textColor: TEXT_DARK,
        cellPadding: 2.4,
      },
      alternateRowStyles: { fillColor: [248, 250, 249] },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 34 },
        3: { halign: 'center', cellWidth: 24 },
        4: { halign: 'right', cellWidth: 32, fontStyle: 'bold' },
      },
      didParseCell: (hookData) => {
        if (hookData.section === 'body' && (hookData.column.index === 3 || hookData.column.index === 4)) {
          const jenisText = String(hookData.row.raw && Array.isArray(hookData.row.raw) ? hookData.row.raw[3] : '');
          hookData.cell.styles.textColor = jenisText === 'Pemasukan' ? EMERALD_RGB : ROSE_RGB;
        }
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 10;
  }

  let nextSectionNum = sectionTxNum + 1;

  // ─── 4. Tagihan Rutin ─────────────────────────────────────────────────────
  if (tagihan.length > 0) {
    cursorY = drawSectionTitle(`${nextSectionNum++}. Daftar Tagihan Rutin`, cursorY);
    const totalTagihan = tagihan.reduce((sum, item) => sum + Number(item.nominal || 0), 0);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Nama Tagihan', 'Kategori', 'Jatuh Tempo', 'Catatan', 'Nominal']],
      body: tagihan.map((item) => [
        item.nama,
        item.kategori,
        `Tgl ${item.tanggalJatuhTempo}`,
        item.catatan || '-',
        formatRp(item.nominal),
      ]),
      foot: [['TOTAL TAGIHAN RUTIN', '', '', '', formatRp(totalTagihan)]],
      theme: 'grid',
      headStyles: { fillColor: PRIMARY_RGB, textColor: 255, fontSize: 8.3, fontStyle: 'bold' },
      bodyStyles: { fontSize: 8, textColor: TEXT_DARK, cellPadding: 2.4 },
      footStyles: { fillColor: PRIMARY_LIGHT, textColor: PRIMARY_RGB, fontSize: 8.3, fontStyle: 'bold' },
      columnStyles: {
        2: { halign: 'center', cellWidth: 23 },
        4: { halign: 'right', cellWidth: 32 },
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 10;
  }

  // ─── 5. Alokasi Budget Bulanan ────────────────────────────────────────────
  if (budget.length > 0) {
    cursorY = drawSectionTitle(`${nextSectionNum++}. Alokasi Budget`, cursorY);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Periode', 'Kategori', 'Catatan', 'Nominal Budget']],
      body: budget.map((item) => [
        `${BULAN_NAMA[(item.bulan || 1) - 1] || item.bulan} ${item.tahun}`,
        item.kategori,
        item.deskripsi || '-',
        formatRp(item.nominal),
      ]),
      theme: 'grid',
      headStyles: { fillColor: PRIMARY_RGB, textColor: 255, fontSize: 8.3, fontStyle: 'bold' },
      bodyStyles: { fontSize: 8, textColor: TEXT_DARK, cellPadding: 2.4 },
      columnStyles: {
        0: { halign: 'center', cellWidth: 26 },
        3: { halign: 'right', cellWidth: 36 },
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 10;
  }

  // ─── 6. Target Tabungan ───────────────────────────────────────────────────
  if (savingGoals.length > 0) {
    cursorY = drawSectionTitle(`${nextSectionNum++}. Target Tabungan`, cursorY);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Nama Target', 'Kategori', 'Terkumpul', 'Target', 'Progres', 'Status']],
      body: savingGoals.map((item) => {
        const terkumpul = Number(item.terkumpulNominal || 0);
        const target = Number(item.targetNominal || 0);
        const pct = target > 0 ? Math.min(100, Math.round((terkumpul / target) * 100)) : 0;
        return [
          item.nama,
          item.kategori,
          formatRp(terkumpul),
          formatRp(target),
          `${pct}%`,
          item.isCompleted || pct >= 100 ? 'Tercapai' : 'Berjalan',
        ];
      }),
      theme: 'grid',
      headStyles: { fillColor: PRIMARY_RGB, textColor: 255, fontSize: 8.3, fontStyle: 'bold' },
      bodyStyles: { fontSize: 8, textColor: TEXT_DARK, cellPadding: 2.4 },
      columnStyles: {
        2: { halign: 'right', cellWidth: 29 },
        3: { halign: 'right', cellWidth: 29 },
        4: { halign: 'center', cellWidth: 18 },
        5: { halign: 'center', cellWidth: 20 },
      },
    });
  }

  // ─── Footer di Setiap Halaman ─────────────────────────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER_RGB);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...TEXT_MUTED);
    doc.text('Dokumen laporan keuangan dibuat otomatis oleh FiTrack', margin, pageHeight - 7);
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - margin, pageHeight - 7, { align: 'right' });
  }

  doc.save(`${filename}.pdf`);
};
