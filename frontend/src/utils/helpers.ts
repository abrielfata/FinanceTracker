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

const computeSiklus = (siklusTgl: number = 26, referenceDate: Date = new Date()) => {
  const currentBulan = referenceDate.getMonth() + 1;
  const currentTahun = referenceDate.getFullYear();
  const today = referenceDate.getDate();

  if (siklusTgl <= 1) {
    return {
      start: formatDateParts(currentTahun, currentBulan, 1),
      end: formatDateParts(currentTahun, currentBulan, getDaysInMonth(currentTahun, currentBulan)),
      bulan: currentBulan,
      tahun: currentTahun,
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
    bulan: endMonth,
    tahun: endYear,
  };
};

export const getSiklusDateRange = (siklusTgl: number = 26, referenceDate: Date = new Date()) => {
  const { start, end } = computeSiklus(siklusTgl, referenceDate);
  return { start, end };
};

export const getCurrentCycleBulanTahun = (siklusTgl: number = 26, referenceDate: Date = new Date()) => {
  const { bulan, tahun } = computeSiklus(siklusTgl, referenceDate);
  return { bulan, tahun };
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

// Kategori icons (Material Symbols)
export const KATEGORI_CONFIG: Array<{
  name: string;
  type: 'pengeluaran' | 'pemasukan' | 'lainnya';
  icon: string;
  color: string;
  legacy?: boolean;
}> = [
  // Pengeluaran Aktif (bebas duplikat)
  { name: 'Makan & Minum', type: 'pengeluaran', icon: 'restaurant', color: 'bg-orange-100 text-orange-700' },
  { name: 'Nongkrong & Cafe', type: 'pengeluaran', icon: 'local_cafe', color: 'bg-amber-100 text-amber-700' },
  { name: 'Belanja Pribadi', type: 'pengeluaran', icon: 'shopping_bag', color: 'bg-pink-100 text-pink-700' },
  { name: 'Date & Pasangan', type: 'pengeluaran', icon: 'favorite', color: 'bg-rose-100 text-rose-700' },
  { name: 'Transportasi', type: 'pengeluaran', icon: 'directions_car', color: 'bg-blue-100 text-blue-700' },
  { name: 'Bensin / BBM', type: 'pengeluaran', icon: 'local_gas_station', color: 'bg-blue-100 text-blue-700' },
  { name: 'Parkir & Tol', type: 'pengeluaran', icon: 'local_parking', color: 'bg-slate-100 text-slate-600' },
  { name: 'Hiburan', type: 'pengeluaran', icon: 'movie', color: 'bg-purple-100 text-purple-600' },
  { name: 'Kesehatan & Skincare', type: 'pengeluaran', icon: 'medical_services', color: 'bg-red-100 text-red-700' },
  { name: 'Pendidikan', type: 'pengeluaran', icon: 'school', color: 'bg-indigo-100 text-indigo-600' },
  { name: 'Tagihan', type: 'pengeluaran', icon: 'receipt', color: 'bg-yellow-100 text-yellow-700' },
  { name: 'Tabungan', type: 'pengeluaran', icon: 'savings', color: 'bg-teal-100 text-teal-700' },

  // Kategori Legacy (tetap dipertahankan untuk ikon/warna & edit riwayat lama, disembunyikan dari pilihan buat baru)
  { name: 'Makan Harian', type: 'pengeluaran', icon: 'restaurant', color: 'bg-orange-100 text-orange-700', legacy: true },
  { name: 'Makanan & Minuman', type: 'pengeluaran', icon: 'flatware', color: 'bg-orange-100 text-orange-700', legacy: true },
  { name: 'Belanja', type: 'pengeluaran', icon: 'shopping_cart', color: 'bg-pink-100 text-pink-700', legacy: true },
  { name: 'Ojek Online & Transportasi', type: 'pengeluaran', icon: 'two_wheeler', color: 'bg-sky-100 text-sky-700', legacy: true },
  { name: 'Hiburan & Rekreasi', type: 'pengeluaran', icon: 'movie', color: 'bg-purple-100 text-purple-600', legacy: true },
  { name: 'Kesehatan', type: 'pengeluaran', icon: 'health_and_safety', color: 'bg-red-100 text-red-700', legacy: true },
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
