import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

export const MAX_NOMINAL = 9_000_000_000_000_000;

export const getDaysInMonth = (year: number, month: number): number =>
  new Date(year, month, 0).getDate();

export const clampDay = (year: number, month: number, day: number): number =>
  Math.max(1, Math.min(day, getDaysInMonth(year, month)));

export const formatDateParts = (year: number, month: number, day: number): string =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

export const parseDateParts = (dateStr: string): { year: number; month: number; day: number } => {
  const [year, month, day] = dateStr.split('-').map(Number);
  return { year, month, day };
};

export const getTodayLocalString = (): string => {
  const now = new Date();
  return formatDateParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
};

export const getSiklusDateRange = (siklusTgl: number = 26, referenceDate: Date = new Date()) => {
  const currentBulan = referenceDate.getMonth() + 1;
  const currentTahun = referenceDate.getFullYear();
  const today = referenceDate.getDate();

  if (siklusTgl <= 1) {
    return {
      start: formatDateParts(currentTahun, currentBulan, 1),
      end: formatDateParts(currentTahun, currentBulan, getDaysInMonth(currentTahun, currentBulan)),
    };
  }

  const effectiveThreshold = clampDay(currentTahun, currentBulan, siklusTgl);

  let startYear = currentTahun;
  let startMonth = currentBulan;
  let endYear = currentTahun;
  let endMonth = currentBulan;

  if (today >= effectiveThreshold) {
    endMonth = currentBulan + 1;
    if (endMonth > 12) {
      endMonth = 1;
      endYear += 1;
    }
  } else {
    startMonth = currentBulan - 1;
    if (startMonth === 0) {
      startMonth = 12;
      startYear -= 1;
    }
  }

  return {
    start: formatDateParts(startYear, startMonth, clampDay(startYear, startMonth, siklusTgl)),
    end: formatDateParts(endYear, endMonth, clampDay(endYear, endMonth, siklusTgl - 1)),
  };
};

export const getCurrentCycleBulanTahun = (siklusTgl: number = 26, referenceDate: Date = new Date()) => {
  const currentBulan = referenceDate.getMonth() + 1;
  const currentTahun = referenceDate.getFullYear();
  const today = referenceDate.getDate();

  if (siklusTgl <= 1) {
    return { bulan: currentBulan, tahun: currentTahun };
  }

  const effectiveThreshold = clampDay(currentTahun, currentBulan, siklusTgl);

  if (today >= effectiveThreshold) {
    let bulan = currentBulan + 1;
    let tahun = currentTahun;
    if (bulan > 12) {
      bulan = 1;
      tahun += 1;
    }
    return { bulan, tahun };
  }

  return { bulan: currentBulan, tahun: currentTahun };
};

export const getCycleBulanTahunFromRange = (_startDate: string, endDate: string) => {
  if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    const { year, month } = parseDateParts(endDate);
    return { bulan: month, tahun: year };
  }
  const now = new Date();
  return { bulan: now.getMonth() + 1, tahun: now.getFullYear() };
};

// Format number to Indonesian Rupiah
export const formatRupiah = (amount: number): string => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

// Format compact rupiah (1.250.000 → Rp 1,25 Jt)
export const formatRupiahCompact = (amount: number): string => {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(2).replace('.', ',')} Jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${(abs / 1_000).toFixed(0)} Rb`;
  }
  return formatRupiah(amount);
};

// Nama bulan dalam Bahasa Indonesia
export const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const formatBulanTahun = (bulan: number, tahun: number): string =>
  `${NAMA_BULAN[bulan - 1]} ${tahun}`;

// Format date to DD Mon YYYY (1 Sep 2024) safely without UTC shift
export const formatTanggal = (dateStr: string): string => {
  if (!dateStr) return '-';
  let date: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const { year, month, day } = parseDateParts(dateStr);
    date = new Date(year, month - 1, day);
  } else {
    date = new Date(dateStr);
  }
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

// Get calendar day difference to due date for a given month/year (negative = overdue, 0 = today)
export const hariMenujuJatuhTempo = (
  tanggalJatuhTempo: number,
  targetBulan?: number,
  targetTahun?: number
): number => {
  const now = new Date();
  const bulan = targetBulan ?? now.getMonth() + 1;
  const tahun = targetTahun ?? now.getFullYear();
  const dueDay = clampDay(tahun, bulan, tanggalJatuhTempo);

  const dueUtc = Date.UTC(tahun, bulan - 1, dueDay);
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((dueUtc - todayUtc) / (1000 * 60 * 60 * 24));
};

// Budget status
export const getBudgetStatus = (terpakai: number, nominal: number): 'aman' | 'warning' | 'over' => {
  const persen = nominal > 0 ? (terpakai / nominal) * 100 : 0;
  if (persen >= 100) return 'over';
  if (persen >= 75) return 'warning';
  return 'aman';
};

export const getBudgetPersen = (terpakai: number, nominal: number) => {
  if (nominal <= 0) return 0;
  const persen = (terpakai / nominal) * 100;
  return Math.min(Math.round(persen), 100);
};

export interface ExportData {
  transaksi: any[];
  tagihan: any[];
  budget: any[];
  savingGoals?: any[];
}

export const exportToExcel = async (data: ExportData, filename: string) => {
  const workbook = new ExcelJS.Workbook();

  // Header Style
  const headerStyle = {
    font: { bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } } as ExcelJS.Fill,
    alignment: { vertical: 'middle', horizontal: 'center' } as Partial<ExcelJS.Alignment>,
  };

  // --- SHEET 1: TRANSAKSI ---
  if (data.transaksi?.length > 0) {
    const ws1 = workbook.addWorksheet('Transaksi');
    ws1.columns = [
      { header: 'Tanggal', key: 'tanggal', width: 15 },
      { header: 'Kategori', key: 'kategori', width: 25 },
      { header: 'Deskripsi', key: 'deskripsi', width: 40 },
      { header: 'Jenis', key: 'jenis', width: 15 },
      { header: 'Nominal', key: 'nominal', width: 20 },
    ];

    ws1.getRow(1).font = headerStyle.font;
    ws1.getRow(1).fill = headerStyle.fill;
    ws1.getRow(1).alignment = headerStyle.alignment;

    data.transaksi.forEach((item) => {
      ws1.addRow({
        tanggal: item.tanggal,
        kategori: item.kategori,
        deskripsi: item.deskripsi || '-',
        jenis: item.jenis.toUpperCase(),
        nominal: item.nominal,
      });
    });

    ws1.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        row.getCell('tanggal').alignment = { horizontal: 'center' };
        const jenisCell = row.getCell('jenis');
        jenisCell.alignment = { horizontal: 'center' };
        jenisCell.font = { color: { argb: jenisCell.value === 'PEMASUKAN' ? 'FF10B981' : 'FFEF4444' }, bold: true };
        row.getCell('nominal').numFmt = '"Rp"#,##0;[Red]\\-"Rp"#,##0';
      }
    });

    const totalPemasukan = data.transaksi.reduce((sum, item) => (item.jenis === 'pemasukan' ? sum + Number(item.nominal) : sum), 0);
    const totalPengeluaran = data.transaksi.reduce((sum, item) => (item.jenis === 'pengeluaran' ? sum + Number(item.nominal) : sum), 0);
    const selisih = totalPemasukan - totalPengeluaran;

    ws1.addRow({});
    const summaryStart = ws1.rowCount + 1;

    ws1.addRow({ deskripsi: 'TOTAL PEMASUKAN', nominal: totalPemasukan });
    ws1.addRow({ deskripsi: 'TOTAL PENGELUARAN', nominal: totalPengeluaran });
    ws1.addRow({ deskripsi: 'SELISIH BERSIH', nominal: selisih });

    [summaryStart, summaryStart + 1, summaryStart + 2].forEach((rowNum, i) => {
      const row = ws1.getRow(rowNum);
      const descCell = row.getCell('deskripsi');
      const nomCell = row.getCell('nominal');

      descCell.font = { bold: true };
      descCell.alignment = { horizontal: 'right' };
      nomCell.numFmt = '"Rp"#,##0;[Red]\\-"Rp"#,##0';

      if (i === 0) nomCell.font = { color: { argb: 'FF10B981' }, bold: true };
      if (i === 1) nomCell.font = { color: { argb: 'FFEF4444' }, bold: true };
      if (i === 2) nomCell.font = { color: { argb: selisih >= 0 ? 'FF10B981' : 'FFEF4444' }, bold: true };
    });
  }

  // --- SHEET 2: TAGIHAN ---
  if (data.tagihan?.length > 0) {
    const ws2 = workbook.addWorksheet('Tagihan');
    ws2.columns = [
      { header: 'Nama Tagihan', key: 'nama', width: 30 },
      { header: 'Kategori', key: 'kategori', width: 20 },
      { header: 'Tgl Jatuh Tempo', key: 'tanggal', width: 15 },
      { header: 'Nominal', key: 'nominal', width: 20 },
      { header: 'Catatan', key: 'catatan', width: 40 },
    ];

    ws2.getRow(1).font = headerStyle.font;
    ws2.getRow(1).fill = headerStyle.fill;
    ws2.getRow(1).alignment = headerStyle.alignment;

    data.tagihan.forEach((item) => {
      ws2.addRow({
        nama: item.nama,
        kategori: item.kategori,
        tanggal: `Tgl ${item.tanggalJatuhTempo}`,
        nominal: item.nominal,
        catatan: item.catatan || '-',
      });
    });

    ws2.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        row.getCell('tanggal').alignment = { horizontal: 'center' };
        row.getCell('nominal').numFmt = '"Rp"#,##0;[Red]\\-"Rp"#,##0';
      }
    });
  }

  // --- SHEET 3: BUDGET ---
  if (data.budget?.length > 0) {
    const ws3 = workbook.addWorksheet('Budget');
    ws3.columns = [
      { header: 'Tahun', key: 'tahun', width: 10 },
      { header: 'Bulan', key: 'bulan', width: 10 },
      { header: 'Kategori', key: 'kategori', width: 25 },
      { header: 'Nominal Budget', key: 'nominal', width: 20 },
    ];

    ws3.getRow(1).font = headerStyle.font;
    ws3.getRow(1).fill = headerStyle.fill;
    ws3.getRow(1).alignment = headerStyle.alignment;

    data.budget.forEach((item) => {
      ws3.addRow({
        tahun: item.tahun,
        bulan: item.bulan,
        kategori: item.kategori,
        nominal: item.nominal,
      });
    });

    ws3.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        row.getCell('tahun').alignment = { horizontal: 'center' };
        row.getCell('bulan').alignment = { horizontal: 'center' };
        row.getCell('nominal').numFmt = '"Rp"#,##0;[Red]\\-"Rp"#,##0';
      }
    });
  }

  // --- SHEET 4: TARGET TABUNGAN ---
  if (data.savingGoals && data.savingGoals.length > 0) {
    const ws4 = workbook.addWorksheet('Target Tabungan');
    ws4.columns = [
      { header: 'Nama Target', key: 'nama', width: 30 },
      { header: 'Kategori', key: 'kategori', width: 18 },
      { header: 'Terkumpul', key: 'terkumpul', width: 20 },
      { header: 'Target Nominal', key: 'target', width: 20 },
      { header: 'Target Bulan', key: 'targetBulan', width: 15 },
      { header: 'Status', key: 'status', width: 15 },
    ];

    ws4.getRow(1).font = headerStyle.font;
    ws4.getRow(1).fill = headerStyle.fill;
    ws4.getRow(1).alignment = headerStyle.alignment;

    data.savingGoals.forEach((item) => {
      ws4.addRow({
        nama: item.nama,
        kategori: item.kategori,
        terkumpul: item.terkumpulNominal,
        target: item.targetNominal,
        targetBulan: item.targetBulan || '-',
        status: item.isCompleted ? 'Tercapai' : 'Berjalan',
      });
    });

    ws4.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        row.getCell('terkumpul').numFmt = '"Rp"#,##0;[Red]\\-"Rp"#,##0';
        row.getCell('target').numFmt = '"Rp"#,##0;[Red]\\-"Rp"#,##0';
        row.getCell('targetBulan').alignment = { horizontal: 'center' };
        row.getCell('status').alignment = { horizontal: 'center' };
      }
    });
  }

  if (workbook.worksheets.length === 0) {
    workbook.addWorksheet('No Data');
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  saveAs(blob, `${filename}.xlsx`);
};

// Kategori icons (Material Symbols)
export const KATEGORI_CONFIG: Array<{
  name: string;
  type: 'pengeluaran' | 'pemasukan' | 'lainnya';
  icon: string;
  color: string;
  legacy?: boolean;
}> = [
  // Pengeluaran Aktif (bebas duplikat)
  { name: 'Makan & Minum', type: 'pengeluaran', icon: 'restaurant', color: 'bg-orange-100 text-orange-600' },
  { name: 'Nongkrong & Cafe', type: 'pengeluaran', icon: 'local_cafe', color: 'bg-amber-100 text-amber-700' },
  { name: 'Belanja Pribadi', type: 'pengeluaran', icon: 'shopping_bag', color: 'bg-pink-100 text-pink-600' },
  { name: 'Date & Pasangan', type: 'pengeluaran', icon: 'favorite', color: 'bg-rose-100 text-rose-600' },
  { name: 'Transportasi', type: 'pengeluaran', icon: 'directions_car', color: 'bg-blue-100 text-blue-600' },
  { name: 'Bensin / BBM', type: 'pengeluaran', icon: 'local_gas_station', color: 'bg-blue-100 text-blue-600' },
  { name: 'Parkir & Tol', type: 'pengeluaran', icon: 'local_parking', color: 'bg-slate-100 text-slate-600' },
  { name: 'Hiburan', type: 'pengeluaran', icon: 'movie', color: 'bg-purple-100 text-purple-600' },
  { name: 'Kesehatan & Skincare', type: 'pengeluaran', icon: 'medical_services', color: 'bg-red-100 text-red-600' },
  { name: 'Pendidikan', type: 'pengeluaran', icon: 'school', color: 'bg-indigo-100 text-indigo-600' },
  { name: 'Tagihan', type: 'pengeluaran', icon: 'receipt', color: 'bg-yellow-100 text-yellow-700' },
  { name: 'Tabungan', type: 'pengeluaran', icon: 'savings', color: 'bg-teal-100 text-teal-700' },

  // Kategori Legacy (tetap dipertahankan untuk ikon/warna & edit riwayat lama, disembunyikan dari pilihan buat baru)
  { name: 'Makan Harian', type: 'pengeluaran', icon: 'restaurant', color: 'bg-orange-100 text-orange-600', legacy: true },
  { name: 'Makanan & Minuman', type: 'pengeluaran', icon: 'flatware', color: 'bg-orange-100 text-orange-600', legacy: true },
  { name: 'Belanja', type: 'pengeluaran', icon: 'shopping_cart', color: 'bg-pink-100 text-pink-600', legacy: true },
  { name: 'Ojek Online & Transportasi', type: 'pengeluaran', icon: 'two_wheeler', color: 'bg-sky-100 text-sky-700', legacy: true },
  { name: 'Hiburan & Rekreasi', type: 'pengeluaran', icon: 'movie', color: 'bg-purple-100 text-purple-600', legacy: true },
  { name: 'Kesehatan', type: 'pengeluaran', icon: 'health_and_safety', color: 'bg-red-100 text-red-600', legacy: true },
  { name: 'Pendidikan & Skripsi', type: 'pengeluaran', icon: 'school', color: 'bg-indigo-100 text-indigo-600', legacy: true },
  { name: 'Tagihan & Utilitas', type: 'pengeluaran', icon: 'receipt', color: 'bg-yellow-100 text-yellow-700', legacy: true },
  { name: 'Tabungan & Sedekah', type: 'pengeluaran', icon: 'savings', color: 'bg-teal-100 text-teal-700', legacy: true },

  // Pemasukan
  { name: 'Gaji', type: 'pemasukan', icon: 'account_balance_wallet', color: 'bg-emerald-100 text-emerald-700' },
  { name: 'Bonus', type: 'pemasukan', icon: 'redeem', color: 'bg-yellow-100 text-yellow-700' },
  { name: 'Hasil Investasi', type: 'pemasukan', icon: 'trending_up', color: 'bg-blue-100 text-blue-700' },
  { name: 'Pemberian', type: 'pemasukan', icon: 'volunteer_activism', color: 'bg-pink-100 text-pink-700' },
  { name: 'Uang Saku', type: 'pemasukan', icon: 'payments', color: 'bg-emerald-100 text-emerald-700' },
  { name: 'Beasiswa', type: 'pemasukan', icon: 'school', color: 'bg-indigo-100 text-indigo-700' },
  { name: 'Kerja Sampingan', type: 'pemasukan', icon: 'work', color: 'bg-teal-100 text-teal-700' },
  { name: 'Hasil Jualan', type: 'pemasukan', icon: 'storefront', color: 'bg-yellow-100 text-yellow-700' },
  { name: 'Lainnya', type: 'lainnya', icon: 'category', color: 'bg-gray-100 text-gray-600' },
];

export const KATEGORI_ICON = Object.fromEntries(KATEGORI_CONFIG.map((k) => [k.name, k.icon])) as Record<string, string>;
export const KATEGORI_COLOR = Object.fromEntries(KATEGORI_CONFIG.map((k) => [k.name, k.color])) as Record<string, string>;
export const KATEGORI_PENGELUARAN = KATEGORI_CONFIG.filter((k) => !k.legacy && (k.type === 'pengeluaran' || k.type === 'lainnya')).map((k) => k.name);
export const KATEGORI_PEMASUKAN = KATEGORI_CONFIG.filter((k) => !k.legacy && (k.type === 'pemasukan' || k.type === 'lainnya')).map((k) => k.name);
export const KATEGORI_BUDGET = KATEGORI_PENGELUARAN;
export const KATEGORI_LIST = Array.from(new Set(KATEGORI_CONFIG.filter((k) => !k.legacy).map((k) => k.name)));

export const getGreeting = (): string => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
};
