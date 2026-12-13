import { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import api from '../lib/axios';
import { formatRupiah, formatTanggal, getSiklusDateRange, getCycleBulanTahunFromRange, KATEGORI_ICON } from '../utils/helpers';
import { Link } from 'react-router-dom';
import DateRangeFilter from '../components/ui/DateRangeFilter';
import Skeleton from '../components/ui/Skeleton';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useAuthStore } from '../store/useAuthStore';

interface DashboardSummary {
  bulan: number;
  tahun: number;
  saldo: number;
  pemasukan: number;
  pengeluaran: number;
  persenSaldo: number;
  sisaSiklusLalu?: number;
  tagihanTerdekat: Array<{
    id: string;
    nama: string;
    nominal: number;
    tanggalJatuhTempo: number;
    kategori: string;
    status: string;
    tagihanBulanId: string;
  }>;
  budgetSummary: Array<{
    id: string;
    kategori: string;
    nominal: number;
    terpakai: number;
    deskripsi?: string | null;
  }>;
  savingGoalsSummary?: {
    totalTerkumpul: number;
    totalTarget: number;
    activeCount: number;
    completedCount: number;
    topGoals: Array<{
      id: string;
      nama: string;
      targetNominal: number;
      terkumpulNominal: number;
      targetBulan?: string | null;
      kategori: string;
      warna: string;
      ikon: string;
      isCompleted: boolean;
    }>;
  };
}

interface TrendItem {
  bulan: number;
  tahun: number;
  pemasukan: number;
  pengeluaran: number;
}

const BULAN_NAMA = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

const PREVIEW_SUMMARY: DashboardSummary = {
  bulan: 12,
  tahun: 2026,
  saldo: 1_200_000,
  pemasukan: 4_000_000,
  pengeluaran: 3_500_000,
  persenSaldo: 30,
  sisaSiklusLalu: 700_000,
  tagihanTerdekat: [],
  budgetSummary: [
    { id: 'budget-date', kategori: 'Date & Pasangan', nominal: 1_000_000, terpakai: 780_000 },
    { id: 'budget-fuel', kategori: 'Bensin / BBM', nominal: 280_000, terpakai: 165_000 },
    { id: 'budget-giving', kategori: 'Tabungan & Sedekah', nominal: 200_000, terpakai: 45_000 },
  ],
  savingGoalsSummary: {
    totalTerkumpul: 29_800_000,
    totalTarget: 110_000_000,
    activeCount: 2,
    completedCount: 0,
    topGoals: [
      { id: 'goal-emergency', nama: 'Dana Darurat', targetNominal: 10_000_000, terkumpulNominal: 800_000, kategori: 'Darurat', warna: '#c92f33', ikon: 'health_and_safety', isCompleted: false },
      { id: 'goal-bonds', nama: 'Obligasi Negara', targetNominal: 100_000_000, terkumpulNominal: 29_000_000, kategori: 'Investasi', warna: '#245842', ikon: 'trending_up', isCompleted: false },
    ],
  },
};

const PREVIEW_TREND: TrendItem[] = [
  { bulan: 7, tahun: 2026, pemasukan: 0, pengeluaran: 0 },
  { bulan: 8, tahun: 2026, pemasukan: 0, pengeluaran: 0 },
  { bulan: 9, tahun: 2026, pemasukan: 5_400_000, pengeluaran: 5_100_000 },
  { bulan: 10, tahun: 2026, pemasukan: 4_100_000, pengeluaran: 4_200_000 },
  { bulan: 11, tahun: 2026, pemasukan: 3_000_000, pengeluaran: 2_400_000 },
  { bulan: 12, tahun: 2026, pemasukan: 3_900_000, pengeluaran: 3_700_000 },
];

interface DashboardProps {
  preview?: boolean;
  previewName?: string;
}

export default function Dashboard({ preview = false, previewName }: DashboardProps) {
  const [data, setData] = useState<DashboardSummary | null>(preview ? PREVIEW_SUMMARY : null);
  const [trendData, setTrendData] = useState<TrendItem[]>(preview ? PREVIEW_TREND : []);
  const [isLoading, setIsLoading] = useState(!preview);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBalanceHidden, setIsBalanceHidden] = useState(() => {
    return localStorage.getItem('fitrack:hide-balance') === 'true';
  });
  const { user } = useAuthStore();
  const siklusTgl = preview ? 28 : (user?.siklusTgl || 26);

  const [startDate, setStartDate] = useState(() => getSiklusDateRange(siklusTgl).start);
  const [endDate, setEndDate] = useState(() => getSiklusDateRange(siklusTgl).end);

  useEffect(() => {
    if (!preview) fetchSummary();
  }, [startDate, endDate, preview]);

  const fetchSummary = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const { bulan, tahun } = getCycleBulanTahunFromRange(startDate, endDate);
      const [summaryRes, trendRes] = await Promise.all([
        api.get('/dashboard/summary', { params: { startDate, endDate, bulan, tahun } }),
        api.get('/dashboard/trend', { params: { startDate, endDate } })
      ]);
      setData(summaryRes.data);
      setTrendData(trendRes.data);
    } catch (error: any) {
      console.error('Failed to fetch dashboard summary', error);
      setErrorMsg(error.response?.data?.message || 'Gagal memuat data dashboard. Server mungkin sedang bangun, silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <>
        <Header title="Dashboard keuangan" previewName={previewName} />
        <main className="px-4 sm:px-6 md:px-[44px] pt-lg max-w-[1500px] mx-auto w-full min-w-0">
           <div className="flex flex-col sm:flex-row justify-between mb-lg gap-4">
             <Skeleton className="w-64 h-12 rounded-xl" />
             <Skeleton className="w-48 h-12 rounded-xl" />
           </div>
           <div className="grid grid-cols-2 md:grid-cols-12 gap-4 md:gap-gutter mb-6 md:mb-lg">
             <Skeleton className="col-span-2 md:col-span-6 min-h-[180px] md:min-h-[416px] rounded-3xl" />
             <Skeleton className="col-span-1 md:col-span-3 min-h-[180px] md:min-h-[416px] rounded-3xl" />
             <Skeleton className="col-span-1 md:col-span-3 min-h-[180px] md:min-h-[416px] rounded-3xl" />
           </div>
           <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter mb-lg">
             <Skeleton className="lg:col-span-7 h-[400px] rounded-3xl" />
             <Skeleton className="lg:col-span-5 h-[400px] rounded-3xl" />
           </div>
           <div>
             <Skeleton className="w-full h-[400px] rounded-3xl" />
           </div>
        </main>
      </>
    );
  }

  if (errorMsg || !data) {
    return (
      <>
        <Header title="Dashboard keuangan" previewName={previewName} />
        <main className="px-4 sm:px-6 md:px-[44px] pt-lg max-w-[1500px] mx-auto w-full min-w-0">
          <div className="bg-surface-container-lowest rounded-3xl p-8 border border-premium-border shadow-premium text-center flex flex-col items-center justify-center min-h-[320px]">
            <div className="w-14 h-14 rounded-full bg-error-container/40 text-error flex items-center justify-center mb-4">
              <span className="material-symbols-outlined text-3xl">cloud_off</span>
            </div>
            <h3 className="font-headline text-headline-md text-on-surface mb-2">Gagal Memuat Dashboard</h3>
            <p className="text-body-sm text-on-surface-variant max-w-md mb-6">
              {errorMsg || 'Terjadi kendala saat mengambil data keuangan Anda.'}
            </p>
            <button
              onClick={fetchSummary}
              className="px-6 py-3 rounded-xl bg-premium-charcoal text-white font-bold text-body-sm hover:bg-premium-charcoal/90 transition-colors flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">refresh</span>
              Coba Lagi
            </button>
          </div>
        </main>
      </>
    );
  }

  const toggleBalance = () => {
    const newState = !isBalanceHidden;
    setIsBalanceHidden(newState);
    localStorage.setItem('fitrack:hide-balance', String(newState));
  };

  const sisaLalu = data.sisaSiklusLalu ?? 0;
  const danaTersedia = sisaLalu + data.pemasukan;

  const chartData = [...trendData].map(d => ({
    name: `${BULAN_NAMA[d.bulan - 1]} ${d.tahun.toString().slice(-2)}`,
    shortName: BULAN_NAMA[d.bulan - 1],
    Pemasukan: d.pemasukan,
    Pengeluaran: d.pengeluaran,
  }));

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-surface-container-lowest p-4 border border-premium-border shadow-premium rounded-xl">
          <p className="font-bold text-on-surface mb-2 border-b border-premium-border pb-2">{label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} className="flex items-center justify-between gap-6 mb-1">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: entry.color }} />
                <span className="text-body-sm text-on-surface-variant">{entry.name}</span>
              </div>
              <span className="font-bold text-body-sm text-on-surface" style={{ color: entry.color }}>
                {formatRupiah(entry.value)}
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <>
      <Header title="Dashboard keuangan" previewName={previewName} />
      <main className="px-4 sm:px-6 md:px-[44px] pt-12 lg:pt-[69px] pb-xxl md:pb-[100px] max-w-[1500px] mx-auto animate-fade-in w-full min-w-0">
        
        {/* Month Selector & Add Action */}
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-9 gap-4 relative z-20">
          <div className="flex flex-col gap-2">
            <DateRangeFilter
              startDate={startDate}
              endDate={endDate}
              onChange={(start, end) => {
                setStartDate(start);
                setEndDate(end);
              }}
            />
          </div>
          <Link
            to="/transaksi"
            className="bg-premium-charcoal text-white px-8 py-5 rounded-2xl font-body text-xl font-medium flex items-center justify-center gap-3 min-h-[64px] md:min-w-[290px] md:min-h-[72px] hover:bg-black hover:scale-[1.02] active:scale-[0.98] transition-all shadow-md group"
          >
            <span className="material-symbols-outlined text-[20px] transition-transform duration-300 group-hover:rotate-90">add</span>
            <span>Tambah transaksi</span>
          </Link>
        </div>

        {/* Summary Cards Row */}
        <div className="grid grid-cols-2 md:grid-cols-12 gap-4 md:gap-[30px] mb-6 md:mb-9 relative z-10">
          {/* Main Balance Card */}
          <div className="col-span-2 md:col-span-6 bg-gradient-to-br from-gray-900 to-black rounded-3xl p-6 md:px-12 md:py-8 md:pt-12 text-white shadow-2xl relative overflow-hidden flex flex-col justify-between min-h-[180px] md:min-h-[416px] border border-white/10 group">
            {/* Background effects */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-[80px] -mr-10 -mt-10 pointer-events-none opacity-50 group-hover:opacity-70 transition-opacity duration-500"></div>
            
            <div className="flex justify-between items-start relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-white/20 to-white/5 flex items-center justify-center backdrop-blur-md border border-white/10 shadow-inner">
                  <span className="material-symbols-outlined text-white/90 text-[20px]">nfc</span>
                </div>
                <div>
                  <h2 className="font-body text-[10px] text-white/50 tracking-[0.2em] font-semibold uppercase mb-0.5">
                    Total Saldo Aktif
                  </h2>
                  <p className="font-mono text-xs text-white/70 tracking-wider">
                    {formatTanggal(startDate)} – {formatTanggal(endDate)}
                  </p>
                </div>
              </div>
              <button 
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/90 transition-all backdrop-blur-md border border-white/5 hover:scale-105 active:scale-95"
                onClick={toggleBalance}
                title={isBalanceHidden ? "Tampilkan Saldo" : "Sembunyikan Saldo"}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {isBalanceHidden ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
            
            <div className="relative z-10 mt-8 mb-10">
              <p className={`font-headline font-bold mb-10 tracking-tight drop-shadow-md transition-all duration-300 ${isBalanceHidden ? 'text-4xl md:text-[72px] text-white/40' : 'text-4xl md:text-[72px] text-white'}`}>
                {isBalanceHidden ? 'Rp •••••••••' : formatRupiah(data.saldo)}
              </p>
              <div className="flex flex-col items-start gap-3 w-full">
                <div className="flex flex-col items-start gap-7">
                  <div className="flex items-center gap-2 bg-white/5 w-fit px-3 py-1.5 rounded-full border border-white/10 backdrop-blur-sm">
                    <span className={`inline-flex items-center gap-1 font-bold text-xs ${data.persenSaldo >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      <span className="material-symbols-outlined text-[14px]">
                        {data.persenSaldo >= 0 ? 'trending_up' : 'trending_down'}
                      </span>
                      {Math.abs(data.persenSaldo)}%
                    </span>
                    <span className="font-body text-[11px] text-white/60">Siklus ini</span>
                  </div>

                  {data.sisaSiklusLalu !== undefined && data.sisaSiklusLalu !== 0 && (
                    <div className="flex items-center gap-1.5 bg-amber-400/10 text-amber-200 text-[11px] px-3 py-1.5 rounded-full border border-amber-400/20 backdrop-blur-sm font-medium">
                      <span className="material-symbols-outlined text-[14px] text-amber-300">account_balance_wallet</span>
                      <span>Saldo awal (sisa lalu): <strong className="text-amber-100">{isBalanceHidden ? 'Rp •••••' : formatRupiah(sisaLalu)}</strong></span>
                    </div>
                  )}
                </div>
                
                {/* Visual Debit Card Brand */}
                <div className="absolute bottom-8 right-0 hidden sm:flex">
                  <span className="text-[10px] text-white/40 font-semibold tracking-widest uppercase">FiTrack</span>
                </div>
              </div>
            </div>
          </div>

          {/* Income Card (Opsi A: Pisah & Perjelas Label) */}
          <div className="col-span-1 md:col-span-3 bg-surface-container-lowest rounded-3xl p-4 md:p-8 border border-premium-border shadow-premium flex flex-col justify-between min-h-[180px] md:min-h-[416px]">
            <div className="flex justify-between items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-600 shrink-0">
                <span className="material-symbols-outlined">south_west</span>
              </div>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant border border-premium-border whitespace-nowrap">
                Siklus ini
              </span>
            </div>
            <div className="mt-4 mb-6">
              <p className="font-body text-body-md text-on-surface-variant mb-1">Pemasukan Baru</p>
              <p className="font-headline text-xl md:text-headline-lg text-on-surface truncate">{formatRupiah(data.pemasukan)}</p>
              <p className="text-sm text-on-surface-variant pt-2.5 mt-2.5 border-t border-premium-border truncate">
                Dana tersedia: <strong className="text-on-surface">{isBalanceHidden ? 'Rp •••••' : formatRupiah(danaTersedia)}</strong>
              </p>
            </div>
          </div>

          {/* Expense Card */}
          <div className="col-span-1 md:col-span-3 bg-surface-container-lowest rounded-3xl p-4 md:p-8 border border-premium-border shadow-premium flex flex-col justify-between min-h-[180px] md:min-h-[416px]">
            <div className="flex justify-between items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-600 shrink-0">
                <span className="material-symbols-outlined">north_east</span>
              </div>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant border border-premium-border whitespace-nowrap">
                Siklus ini
              </span>
            </div>
            <div className="mt-4 mb-6">
              <p className="font-body text-body-md text-on-surface-variant mb-1">Pengeluaran</p>
              <p className="font-headline text-xl md:text-headline-lg text-on-surface truncate">{formatRupiah(data.pengeluaran)}</p>
              <p className="text-sm text-on-surface-variant pt-2.5 mt-2.5 border-t border-premium-border truncate">
                Sisa dari dana: <strong className="text-on-surface">{isBalanceHidden ? 'Rp •••••' : formatRupiah(data.saldo)}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[30px] relative z-10">
          
          {/* Bills Column */}
          <div className="lg:col-span-7">
            <div className="bg-surface-container-lowest rounded-3xl p-6 md:px-10 md:pt-10 md:pb-8 border border-premium-border shadow-premium h-full min-h-[360px] md:min-h-[600px]">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="font-headline text-headline-md text-on-surface">Tagihan terdekat</h3>
                  <p className="font-body text-body-lg text-on-surface-variant">Jangan sampai terlewat.</p>
                </div>
                <Link to="/tagihan" className="text-body-sm font-bold text-on-surface hover:text-primary transition-colors">
                  Lihat semua
                </Link>
              </div>

              {data.tagihanTerdekat.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-[250px] text-on-surface-variant">
                  <p className="text-body-sm">Tidak ada tagihan terdekat.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {data.tagihanTerdekat.map((t) => (
                    <div key={t.id} className="flex items-center justify-between p-4 border border-outline-variant rounded-2xl hover:border-premium-border hover:shadow-sm transition-all">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-surface-container-low flex items-center justify-center text-on-surface">
                          <span className="material-symbols-outlined">{KATEGORI_ICON[t.kategori] || 'receipt_long'}</span>
                        </div>
                        <div>
                          <h4 className="font-body text-body-md font-bold text-on-surface">{t.nama}</h4>
                          <p className="font-body text-body-sm text-on-surface-variant">Jatuh tempo tgl {t.tanggalJatuhTempo}</p>
                        </div>
                      </div>
                      <p className="font-body text-body-md font-bold text-on-surface">{formatRupiah(t.nominal)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Budget Column */}
          <div className="lg:col-span-5">
            <div className="bg-surface-container-lowest rounded-3xl p-6 md:px-10 md:pt-10 md:pb-8 border border-premium-border shadow-premium h-full min-h-[360px] md:min-h-[600px]">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="font-headline text-headline-md text-on-surface">Budget bulan ini</h3>
                  <p className="font-body text-body-lg text-on-surface-variant">Ringkasan pengeluaranmu.</p>
                </div>
              </div>

              {data.budgetSummary.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-[200px] text-on-surface-variant">
                  <p className="text-body-sm mb-4">Belum ada budget yang diatur.</p>
                  <Link to="/budget" className="px-6 py-2 border border-premium-border rounded-xl font-bold text-body-sm text-on-surface hover:bg-surface-container transition-colors">
                    Kelola budget
                  </Link>
                </div>
              ) : (
                <div className="space-y-6">
                  {data.budgetSummary.map((b) => {
                    const persen = b.nominal > 0 ? (b.terpakai / b.nominal) * 100 : 0;
                    let color = 'bg-primary';
                    if (persen >= 100) color = 'bg-error';
                    else if (persen >= 75) color = 'bg-orange-500';

                    return (
                      <div key={b.id}>
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-body text-body-md font-bold text-on-surface">{b.kategori}</span>
                          <span className="font-body text-body-sm text-on-surface-variant">
                            {formatRupiah(b.terpakai)} / {formatRupiah(b.nominal)}
                          </span>
                        </div>
                        <div className="h-2 w-full bg-surface-container-high rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full transition-all duration-500 ${color}`}
                            style={{ width: `${Math.min(persen, 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  <div className="pt-4 border-t border-premium-border mt-4">
                     <Link to="/budget" className="w-full block text-center py-3 bg-surface-container-low hover:bg-surface-container transition-colors rounded-xl font-bold text-body-sm text-on-surface">
                       Kelola Semua Budget
                     </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Target Tabungan Widget */}
        <div className="bg-surface-container-lowest rounded-3xl p-6 md:p-lg border border-premium-border shadow-premium mt-9">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5">
            <div>
              <h3 className="font-headline text-headline-md text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">savings</span>
                Target Tabungan
              </h3>
              <p className="font-body text-body-sm text-on-surface-variant">
                {data.savingGoalsSummary && data.savingGoalsSummary.totalTarget > 0
                  ? `Terkumpul ${isBalanceHidden ? 'Rp •••••' : formatRupiah(data.savingGoalsSummary.totalTerkumpul)} dari ${formatRupiah(data.savingGoalsSummary.totalTarget)}`
                  : 'Pantau progres dana darurat & impianmu.'}
              </p>
            </div>
            <Link to="/tabungan" className="text-body-sm font-bold text-on-surface hover:text-primary transition-colors">
              Kelola tabungan
            </Link>
          </div>

          {!data.savingGoalsSummary || data.savingGoalsSummary.topGoals.length === 0 ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-surface-container-low/60 border border-premium-border">
              <p className="text-body-sm text-on-surface-variant">Belum ada target tabungan yang dibuat.</p>
              <Link
                to="/tabungan"
                className="px-4 py-2 rounded-xl bg-premium-charcoal text-white text-xs font-bold hover:bg-premium-charcoal/90 transition-colors shrink-0"
              >
                Buat Target
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {data.savingGoalsSummary.topGoals.map((g) => {
                const percent = g.targetNominal > 0 ? Math.min(100, Math.round((g.terkumpulNominal / g.targetNominal) * 100)) : 0;
                const isDone = g.isCompleted || percent >= 100;
                return (
                  <Link
                    key={g.id}
                    to="/tabungan"
                    className="p-4 rounded-2xl border border-outline-variant hover:border-premium-border hover:shadow-sm transition-all flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: g.warna || '#2B6CB0' }}
                        >
                          <span className="material-symbols-outlined text-[18px]">{g.ikon || 'savings'}</span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-body text-body-sm font-bold text-on-surface truncate">{g.nama}</p>
                          <p className="text-[11px] text-on-surface-variant">{g.kategori}</p>
                        </div>
                      </div>
                      <span className={`text-xs font-bold shrink-0 ${isDone ? 'text-emerald-600' : 'text-on-surface'}`}>
                        {percent}%
                      </span>
                    </div>

                    <div>
                      <div className="h-2 w-full bg-surface-container-high rounded-full overflow-hidden mb-1.5">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${isDone ? 'bg-emerald-500' : 'bg-amber-400'}`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-on-surface-variant truncate">
                        {isBalanceHidden ? 'Rp •••••' : formatRupiah(g.terkumpulNominal)} / {formatRupiah(g.targetNominal)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Tren Chart */}
        <div className="bg-surface-container-lowest rounded-3xl p-5 sm:p-8 md:p-9 md:pt-11 border border-premium-border shadow-premium mt-lg min-h-[768px]">
          <div className="mb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h3 className="font-headline text-2xl sm:text-[36px] text-on-surface flex items-center gap-4">
                <span className="material-symbols-outlined text-primary text-3xl sm:text-4xl">bar_chart</span>
                Tren 6 Bulan Terakhir
              </h3>
              <p className="text-body-lg text-on-surface-variant mt-1">Perbandingan Pemasukan dan Pengeluaran bulanan.</p>
            </div>
            <div className="flex items-center gap-4 bg-surface-container-lowest px-5 py-2.5 rounded-full border border-premium-border shrink-0 self-start sm:self-auto md:min-w-[300px] justify-center">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                <span className="text-base font-semibold text-on-surface-variant">Pemasukan</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                <span className="text-base font-semibold text-on-surface-variant">Pengeluaran</span>
              </div>
            </div>
          </div>

          <div className="h-[340px] sm:h-[420px] lg:h-[581px] lg:pt-9 w-full">
            {chartData.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <span className="material-symbols-outlined text-4xl text-on-surface-variant mb-2">trending_down</span>
                <p className="text-on-surface-variant">Belum ada data untuk ditampilkan.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 15, right: 10, left: 5, bottom: 5 }}
                  barGap={4}
                  barCategoryGap={4}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                  <XAxis 
                    dataKey="shortName" 
                    axisLine={false} 
                    tickLine={false} 
                    interval={0}
                    tick={{ fill: '#9CA3AF', fontSize: 14, fontWeight: 500 }}
                    dy={8}
                  />
                  <YAxis 
                    yAxisId="left" 
                    orientation="left" 
                    stroke="none"
                    domain={preview ? [0, 6_000_000] : [0, 'auto']}
                    allowDataOverflow={preview}
                    ticks={preview ? [0, 1_500_000, 3_000_000, 4_500_000, 6_000_000] : undefined}
                    tick={{ fill: '#9CA3AF', fontSize: 13 }}
                    tickFormatter={(val) => {
                      if (val === 0) return '0';
                      if (val >= 1_000_000) {
                        const jt = val / 1_000_000;
                        return `${jt % 1 === 0 ? jt : jt.toFixed(1)}jt`;
                      }
                      return `${Math.round(val / 1000)}rb`;
                    }}
                    width={48}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(0,0,0,0.02)' }} />
                  <Bar 
                    yAxisId="left" 
                    dataKey="Pemasukan" 
                    fill="#10B981" 
                    radius={[6, 6, 0, 0]} 
                    maxBarSize={48}
                  />
                  <Bar 
                    yAxisId="left" 
                    dataKey="Pengeluaran" 
                    fill="#F43F5E" 
                    radius={[6, 6, 0, 0]} 
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
