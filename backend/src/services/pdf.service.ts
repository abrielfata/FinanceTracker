import PDFDocument from 'pdfkit';
import type { CycleReportData } from './report.service';

const formatRupiah = (amount: number): string => {
  const num = Number(amount) || 0;
  const prefix = num < 0 ? '-Rp ' : 'Rp ';
  return prefix + Math.abs(Math.round(num)).toLocaleString('id-ID');
};

export const generateMonthlyReportPdf = (nama: string, report: CycleReportData): Promise<Buffer> => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 44,
      info: {
        Title: `Rapor Siklus FiTrack - ${report.rangeLabel}`,
        Author: 'FiTrack',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - 88;
    const leftX = 44;

    // ─── Header Banner ──────────────────────────────────────────────────────
    doc.rect(0, 0, pageWidth, 132).fill('#003527');

    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(20).text('FiTrack', leftX, 34);
    doc
      .fillColor('#D9EFE6')
      .font('Helvetica')
      .fontSize(10)
      .text(report.rangeLabel, leftX, 38, { width: contentWidth, align: 'right' });

    const firstName = (nama.trim().split(/\s+/)[0] || nama).slice(0, 40);
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(22)
      .text(`Rapor Keuangan · ${firstName}`, leftX, 68);
    doc
      .fillColor('#CFE6DC')
      .font('Helvetica')
      .fontSize(11)
      .text('Ringkasan lengkap siklus keuangan bulanan yang baru selesai.', leftX, 98);

    // ─── Hero Sisa Akhir Siklus ─────────────────────────────────────────────
    let y = 158;
    doc.roundedRect(leftX, y, contentWidth, 74, 12).fillAndStroke('#F4F7F5', '#D9E5DF');

    doc
      .fillColor('#404944')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('SISA AKHIR SIKLUS (DITERUSKAN KE SIKLUS BARU)', leftX + 18, y + 16);
    doc
      .fillColor('#003527')
      .font('Helvetica-Bold')
      .fontSize(24)
      .text(formatRupiah(report.sisaAkhir), leftX + 18, y + 34);

    const isPositive = report.savingRate >= 0;
    const badgeLabel = isPositive
      ? `Hemat ${report.savingRate}%`
      : `Defisit ${Math.abs(report.savingRate)}%`;
    doc
      .roundedRect(leftX + contentWidth - 118, y + 23, 100, 28, 14)
      .fill(isPositive ? '#D1FAE5' : '#FEE2E2');
    doc
      .fillColor(isPositive ? '#065F46' : '#991B1B')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(badgeLabel, leftX + contentWidth - 118, y + 31, { width: 100, align: 'center' });

    // ─── 3 Stat Cards ───────────────────────────────────────────────────────
    y += 92;
    const gap = 12;
    const cardW = (contentWidth - gap * 2) / 3;
    const stats = [
      { label: 'Saldo Awal (Carryover)', value: formatRupiah(report.saldoAwal), color: '#B45309' },
      { label: 'Pemasukan Baru', value: formatRupiah(report.pemasukan), color: '#059669' },
      { label: 'Total Pengeluaran', value: formatRupiah(report.pengeluaran), color: '#E11D48' },
    ];

    stats.forEach((stat, idx) => {
      const x = leftX + idx * (cardW + gap);
      doc.roundedRect(x, y, cardW, 64, 10).fillAndStroke('#FAFAFA', '#E5E7EB');
      doc
        .fillColor('#59625D')
        .font('Helvetica')
        .fontSize(9.5)
        .text(stat.label, x + 14, y + 14, { width: cardW - 28 });
      doc
        .fillColor(stat.color)
        .font('Helvetica-Bold')
        .fontSize(14)
        .text(stat.value, x + 14, y + 34, { width: cardW - 28 });
    });

    // ─── Top 3 Kategori Pengeluaran ─────────────────────────────────────────
    y += 90;
    doc
      .fillColor('#003527')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('TOP 3 KATEGORI PENGELUARAN', leftX, y);
    y += 20;
    doc.moveTo(leftX, y).lineTo(leftX + contentWidth, y).strokeColor('#E5E7EB').lineWidth(1).stroke();
    y += 16;

    const barColors = ['#003527', '#2D6A56', '#6B9A8A'];
    if (report.topCategories.length === 0) {
      doc
        .fillColor('#59625D')
        .font('Helvetica')
        .fontSize(11)
        .text('Belum ada pengeluaran tercatat pada siklus ini.', leftX, y);
      y += 26;
    } else {
      report.topCategories.forEach((cat, idx) => {
        doc
          .fillColor('#151C27')
          .font('Helvetica-Bold')
          .fontSize(11)
          .text(`${idx + 1}. ${cat.kategori}`, leftX, y, { width: contentWidth * 0.55 });
        doc
          .fillColor('#404944')
          .font('Helvetica-Bold')
          .fontSize(11)
          .text(`${formatRupiah(cat.total)} · ${cat.persen}%`, leftX, y, {
            width: contentWidth,
            align: 'right',
          });

        y += 18;
        doc.roundedRect(leftX, y, contentWidth, 9, 4.5).fill('#ECEEE9');
        const fillW = Math.max(8, (contentWidth * Math.min(100, cat.persen)) / 100);
        doc.roundedRect(leftX, y, fillW, 9, 4.5).fill(barColors[idx] || '#6B9A8A');
        y += 24;
      });
    }

    // ─── Evaluasi Budget & Tagihan ──────────────────────────────────────────
    y += 18;
    doc
      .fillColor('#003527')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('EVALUASI BUDGET & TAGIHAN RUTIN', leftX, y);
    y += 20;
    doc.moveTo(leftX, y).lineTo(leftX + contentWidth, y).strokeColor('#E5E7EB').lineWidth(1).stroke();
    y += 16;

    const halfW = (contentWidth - gap) / 2;
    const budgetMain =
      report.budgetTotal === 0 ? 'Belum diatur' : `${report.budgetAman} / ${report.budgetTotal} Aman`;
    const budgetSub =
      report.budgetTotal === 0
        ? 'Atur budget di menu Budget untuk memantau batas.'
        : report.budgetOver > 0
        ? `${report.budgetOver} kategori melebihi limit bulan ini.`
        : 'Seluruh budget kategori terkendali.';

    const tagihanMain =
      report.tagihanTotal === 0 ? 'Tidak ada' : `${report.tagihanLunas} / ${report.tagihanTotal} Lunas`;
    const tagihanSub =
      report.tagihanTotal === 0
        ? 'Tidak ada tagihan rutin tercatat.'
        : report.tagihanLunas === report.tagihanTotal
        ? 'Semua tagihan rutin sudah lunas tepat waktu.'
        : `${report.tagihanTotal - report.tagihanLunas} tagihan belum dibayar.`;

    doc.roundedRect(leftX, y, halfW, 74, 10).fillAndStroke('#FFFFFF', '#E5E7EB');
    doc.fillColor('#59625D').font('Helvetica-Bold').fontSize(9.5).text('Budget Bulanan', leftX + 16, y + 14);
    doc.fillColor('#151C27').font('Helvetica-Bold').fontSize(15).text(budgetMain, leftX + 16, y + 32);
    doc
      .fillColor('#59625D')
      .font('Helvetica')
      .fontSize(9.5)
      .text(budgetSub, leftX + 16, y + 53, { width: halfW - 32 });

    const rightX = leftX + halfW + gap;
    doc.roundedRect(rightX, y, halfW, 74, 10).fillAndStroke('#FFFFFF', '#E5E7EB');
    doc.fillColor('#59625D').font('Helvetica-Bold').fontSize(9.5).text('Tagihan Rutin', rightX + 16, y + 14);
    doc.fillColor('#151C27').font('Helvetica-Bold').fontSize(15).text(tagihanMain, rightX + 16, y + 32);
    doc
      .fillColor('#59625D')
      .font('Helvetica')
      .fontSize(9.5)
      .text(tagihanSub, rightX + 16, y + 53, { width: halfW - 32 });

    // ─── Footer ─────────────────────────────────────────────────────────────
    const footerY = doc.page.height - 64;
    doc.moveTo(leftX, footerY - 12).lineTo(leftX + contentWidth, footerY - 12).strokeColor('#E5E7EB').stroke();
    doc
      .fillColor('#6B7280')
      .font('Helvetica')
      .fontSize(9)
      .text(
        `Dibuat otomatis oleh FiTrack · Periode ${report.rangeLabel} · Kelola preferensi laporan di menu Pengaturan Akun.`,
        leftX,
        footerY,
        { width: contentWidth, align: 'center' }
      );

    doc.end();
  });
};
