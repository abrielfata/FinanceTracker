import { useState, useEffect, useRef, useCallback } from 'react';
import Header from '../components/layout/Header';
import api from '../lib/axios';
import { formatRupiah, formatTanggal, getSiklusDateRange, getCycleBulanTahunFromRange, KATEGORI_ICON } from '../utils/helpers';
import { Link } from 'react-router-dom';
import DateRangeFilter from '../components/ui/DateRangeFilter';
import Skeleton from '../components/ui/Skeleton';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useAuthStore } from '../store/useAuthStore';
import { useAppRefresh } from '../hooks/useAppRefresh';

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

export default function Dashboard() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [trendData, setTrendData] = useState<TrendItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBalanceHidden, setIsBalanceHidden] = useState(() => {
    return localStorage.getItem('fitrack:hide-balance') === 'true';
  });
  const { user } = useAuthStore();
  const siklusTgl = user?.siklusTgl || 26;

  const [startDate, setStartDate] = useState(() => getSiklusDateRange(siklusTgl).start);
  const [endDate, setEndDate] = useState(() => getSiklusDateRange(siklusTgl).end);

  const goalsScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateGoalsScrollState = useCallback(() => {
    const el = goalsScrollRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [startDate, endDate]);

  useAppRefresh(() => {
    fetchSummary();
  });

  useEffect(() => {
    updateGoalsScrollState();
    window.addEventListener('resize', updateGoalsScrollState);
    return () => window.removeEventListener('resize', updateGoalsScrollState);
  }, [data?.savingGoalsSummary?.topGoals?.length, updateGoalsScrollState]);

  const scrollGoals = (direction: -1 | 1) => {
    goalsScrollRef.current?.scrollBy({ left: direction * 306, behavior: 'smooth' });
  };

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
        <Header title="Dashboard keuangan" />
        <main className="px-4 sm:px-6 md:px-xl pt-lg max-w-[1280px] mx-auto w-full min-w-0">
           <div className="flex flex-col sm:flex-row justify-between mb-lg gap-4">
             <Skeleton className="w-64 h-12 rounded-xl" />
             <Skeleton className="w-48 h-12 rounded-xl" />
           </div>
           <div className="grid grid-cols-2 md:grid-cols-12 gap-4 md:gap-gutter mb-6 md:mb-lg">
             <Skeleton className="col-span-2 md:col-span-6 min-h-[160px] md:min-h-[220px] rounded-3xl" />
             <Skeleton className="col-span-1 md:col-span-3 min-h-[160px] md:min-h-[220px] rounded-3xl" />
             <Skeleton className="col-span-1 md:col-span-3 min-h-[160px] md:min-h-[220px] rounded-3xl" />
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
        <Header title="Dashboard keuangan" />
        <main className="px-4 sm:px-6 md:px-xl pt-lg max-w-[1280px] mx-auto w-full min-w-0">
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

  const monthCount = chartData.length || 1;
  const totalPemasukan6m = chartData.reduce((acc, d) => acc + d.Pemasukan, 0);
  const totalPengeluaran6m = chartData.reduce((acc, d) => acc + d.Pengeluaran, 0);
  const avgPemasukan6m = Math.round(totalPemasukan6m / monthCount);
  const avgPengeluaran6m = Math.round(totalPengeluaran6m / monthCount);
  const net6m = totalPemasukan6m - totalPengeluaran6m;

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const fullLabel = payload[0]?.payload?.name || label;
      const pemasukanVal = Number(payload.find((e: any) => e.dataKey === 'Pemasukan')?.value || 0);
      const pengeluaranVal = Number(payload.find((e: any) => e.dataKey === 'Pengeluaran')?.value || 0);
      const selisih = pemasukanVal - pengeluaranVal;

      return (
        <div className="bg-white/95 backdrop-blur-md p-3.5 border border-gray-200 shadow-lg rounded-2xl min-w-[205px]">
          <p className="font-headline text-sm font-bold text-on-surface mb-2.5 pb-2 border-b border-gray-100">
            {fullLabel}
          </p>
          <div className="space-y-1.5">
            {payload.map((entry: any, index: number) => {
              const isIncome = entry.dataKey === 'Pemasukan';
              return (
                <div key={index} className="flex items-center justify-between gap-5">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: isIncome ? '#059669' : '#E11D48' }}
                    />
                    <span className="text-xs text-on-surface-variant">{entry.name}</span>
                  </div>
                  <span
                    className={`font-bold text-xs tabular-nums ${
                      isIncome ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {isBalanceHidden ? 'Rp •••••' : formatRupiah(entry.value)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between gap-4">
            <span className="text-[11px] font-semibold text-on-surface-variant">Selisih</span>
            <span
              className={`font-bold text-xs tabular-nums ${
                selisih >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {isBalanceHidden
                ? 'Rp •••••'
                : `${selisih >= 0 ? '+' : ''}${formatRupiah(selisih)}`}
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <>
      <Header title="Dashboard keuangan" />
      <main className="px-4 sm:px-6 md:px-xl pt-4 md:pt-5 pb-xxl max-w-[1280px] mx-auto animate-fade-in w-full min-w-0">
        
        {/* Month Selector & Add Action */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-lg gap-4 relative z-20">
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
            className="bg-premium-charcoal text-white px-5 py-3 rounded-2xl font-body font-medium flex items-center gap-2 hover:bg-black hover:scale-[1.02] active:scale-[0.98] transition-all shadow-md group"
          >
            <span className="material-symbols-outlined text-[20px] transition-transform duration-300 group-hover:rotate-90">add</span>
            <span>Tambah transaksi</span>
          </Link>
        </div>

        {/* Summary Cards Row */}
        <div className="grid grid-cols-2 md:grid-cols-12 gap-4 md:gap-gutter mb-6 md:mb-lg relative z-10">
          {/* Main Balance Card */}
          <div className="col-span-2 md:col-span-6 bg-gradient-to-br from-gray-900 to-black rounded-3xl p-6 md:p-8 text-white shadow-2xl relative overflow-hidden flex flex-col justify-between min-h-[160px] md:min-h-[220px] border border-white/10 group">
            {/* Background effects */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-[80px] -mr-10 -mt-10 pointer-events-none opacity-50 group-hover:opacity-70 transition-opacity duration-500"></div>
            
            <div className="flex justify-between items-start relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-white/20 to-white/5 flex items-center justify-center backdrop-blur-md border border-white/10 shadow-inner">
                  <span className="material-symbols-outlined text-white/90 text-[20px]">nfc</span>
                </div>
                <div>
                  <h2 className="font-body text-[10px] text-white/70 tracking-[0.2em] font-semibold uppercase mb-0.5">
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
            
            <div className="relative z-10 mt-8 mb-2">
              <p className={`font-headline font-bold tabular-nums mb-4 tracking-tight drop-shadow-md transition-all duration-300 ${isBalanceHidden ? 'text-4xl md:text-5xl text-white/70' : 'text-4xl md:text-5xl text-white'}`}>
                {isBalanceHidden ? 'Rp •••••••••' : formatRupiah(data.saldo)}
              </p>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-2 bg-white/5 w-fit px-3 py-1.5 rounded-full border border-white/10 backdrop-blur-sm">
                    <span className={`inline-flex items-center gap-1 font-bold text-xs tabular-nums ${data.persenSaldo >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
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
                      <span>Saldo awal (sisa lalu): <strong className="text-amber-100 tabular-nums">{isBalanceHidden ? 'Rp •••••' : formatRupiah(sisaLalu)}</strong></span>
                    </div>
                  )}
                </div>
                
                {/* Visual Debit Card Brand */}
                <div className="flex flex-col items-end shrink-0 hidden sm:flex">
                  <span className="text-[10px] text-white/70 font-semibold tracking-widest uppercase">FiTrack</span>
                </div>
              </div>
            </div>
          </div>

          {/* Income Card (Opsi A: Pisah & Perjelas Label) */}
          <div className="col-span-1 md:col-span-3 bg-surface-container-lowest rounded-3xl p-4 md:p-lg border border-premium-border shadow-premium flex flex-col justify-between min-h-[160px] md:min-h-[220px]">
            <div className="flex justify-between items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-700 shrink-0">
                <span className="material-symbols-outlined">south_west</span>
              </div>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant border border-premium-border whitespace-nowrap">
                Siklus ini
              </span>
            </div>
            <div className="mt-4">
              <p className="font-body text-body-sm text-on-surface-variant mb-1">Pemasukan Baru</p>
              <p className="font-headline text-lg md:text-headline-md tabular-nums text-on-surface truncate">{formatRupiah(data.pemasukan)}</p>
              <p className="text-xs text-on-surface-variant pt-2.5 mt-2.5 border-t border-premium-border truncate">
                Dana tersedia: <strong className="text-on-surface tabular-nums">{isBalanceHidden ? 'Rp •••••' : formatRupiah(danaTersedia)}</strong>
              </p>
            </div>
          </div>

          {/* Expense Card */}
          <div className="col-span-1 md:col-span-3 bg-surface-container-lowest rounded-3xl p-4 md:p-lg border border-premium-border shadow-premium flex flex-col justify-between min-h-[160px] md:min-h-[220px]">
            <div className="flex justify-between items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-700 shrink-0">
                <span className="material-symbols-outlined">north_east</span>
              </div>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant border border-premium-border whitespace-nowrap">
                Siklus ini
              </span>
            </div>
            <div className="mt-4">
              <p className="font-body text-body-sm text-on-surface-variant mb-1">Pengeluaran</p>
              <p className="font-headline text-lg md:text-headline-md tabular-nums text-on-surface truncate">{formatRupiah(data.pengeluaran)}</p>
              <p className="text-xs text-on-surface-variant pt-2.5 mt-2.5 border-t border-premium-border truncate">
                Sisa dari dana: <strong className="text-on-surface tabular-nums">{isBalanceHidden ? 'Rp •••••' : formatRupiah(data.saldo)}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter relative z-10">
          
          {/* Bills Column */}
          <div className="lg:col-span-7">
            <div className="bg-surface-container-lowest rounded-3xl p-6 md:p-lg border border-premium-border shadow-premium h-full min-h-[300px] md:min-h-[400px]">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="font-headline text-headline-sm text-on-surface">Tagihan terdekat</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">Jangan sampai terlewat.</p>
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
                <div className="space-y-3">
                  {data.tagihanTerdekat.map((t) => (
                    <div key={t.id} className="flex items-center justify-between gap-3 p-3.5 border border-outline-variant rounded-2xl hover:border-premium-border hover:shadow-sm transition-all">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-surface-container-low flex items-center justify-center text-on-surface shrink-0">
                          <span className="material-symbols-outlined text-[20px]">{KATEGORI_ICON[t.kategori] || 'receipt_long'}</span>
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-body text-body-sm font-bold text-on-surface truncate">{t.nama}</h4>
                          <p className="font-body text-xs text-on-surface-variant">Jatuh tempo tgl {t.tanggalJatuhTempo}</p>
                        </div>
                      </div>
                      <p className="font-body text-body-sm font-bold tabular-nums text-on-surface shrink-0">{formatRupiah(t.nominal)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Budget Column */}
          <div className="lg:col-span-5">
            <div className="bg-surface-container-lowest rounded-3xl p-6 md:p-lg border border-premium-border shadow-premium h-full min-h-[300px] md:min-h-[400px]">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="font-headline text-headline-sm text-on-surface">Budget bulan ini</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">Ringkasan pengeluaranmu.</p>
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
                          <span className="font-body text-body-sm font-bold text-on-surface">{b.kategori}</span>
                          <span className="font-body text-xs tabular-nums text-on-surface-variant">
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

        {/* Target Tabungan Widget (Featured Picks Carousel) */}
        <div className="bg-surface-container-lowest rounded-3xl p-6 md:p-lg border border-gray-200 shadow-premium mt-lg">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5">
            <div>
              <h3 className="font-headline text-headline-sm text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">savings</span>
                Target Tabungan
              </h3>
              <p className="font-body text-body-sm text-on-surface-variant">
                {data.savingGoalsSummary && data.savingGoalsSummary.totalTarget > 0
                  ? `Terkumpul ${isBalanceHidden ? 'Rp •••••' : formatRupiah(data.savingGoalsSummary.totalTerkumpul)} dari ${formatRupiah(data.savingGoalsSummary.totalTarget)}`
                  : 'Pantau progres dana darurat & impianmu.'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {(canScrollLeft || canScrollRight) && (
                <div className="hidden sm:flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollGoals(-1)}
                    disabled={!canScrollLeft}
                    aria-label="Geser tabungan ke kiri"
                    className="w-8 h-8 rounded-full border border-gray-200 bg-white text-on-surface hover:bg-[#eef3f0] hover:text-[#003527] flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollGoals(1)}
                    disabled={!canScrollRight}
                    aria-label="Geser tabungan ke kanan"
                    className="w-8 h-8 rounded-full border border-gray-200 bg-white text-on-surface hover:bg-[#eef3f0] hover:text-[#003527] flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                  </button>
                </div>
              )}
              <Link to="/tabungan" className="text-body-sm font-bold text-on-surface hover:text-primary transition-colors">
                Kelola tabungan
              </Link>
            </div>
          </div>

          {!data.savingGoalsSummary || data.savingGoalsSummary.topGoals.length === 0 ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-surface-container-low/60 border border-gray-200">
              <p className="text-body-sm text-on-surface-variant">Belum ada target tabungan yang dibuat.</p>
              <Link
                to="/tabungan"
                className="px-4 py-2 rounded-xl border border-outline-variant bg-white text-on-surface text-xs font-semibold hover:bg-surface-container-low transition-colors shrink-0"
              >
                Buat Target
              </Link>
            </div>
          ) : (
            <div
              ref={goalsScrollRef}
              onScroll={updateGoalsScrollState}
              className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pb-1"
            >
              {data.savingGoalsSummary.topGoals.map((g) => {
                const percent = g.targetNominal > 0 ? Math.min(100, Math.round((g.terkumpulNominal / g.targetNominal) * 100)) : 0;
                const isDone = g.isCompleted || percent >= 100;
                return (
                  <Link
                    key={g.id}
                    to="/tabungan"
                    className={`w-[260px] sm:w-[290px] shrink-0 snap-start p-4 rounded-2xl border transition-colors flex flex-col justify-between gap-3 ${
                      isDone
                        ? 'bg-[#f6fbf8] border-emerald-200 hover:border-emerald-300'
                        : 'bg-white border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isDone ? 'bg-emerald-100 text-emerald-800' : 'bg-[#eef3f0] text-[#003527]'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {isDone ? 'check_circle' : g.ikon || 'savings'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-body text-body-sm font-semibold text-on-surface truncate">{g.nama}</p>
                          <p className="text-[11px] text-on-surface-variant">{g.kategori}</p>
                        </div>
                      </div>
                      <span className={`text-xs font-semibold shrink-0 tabular-nums ${isDone ? 'text-emerald-800' : 'text-on-surface'}`}>
                        {percent}%
                      </span>
                    </div>

                    <div>
                      <div className="h-2 w-full bg-[#eceee9] rounded-full overflow-hidden mb-1.5">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${isDone ? 'bg-emerald-700' : 'bg-[#003527]'}`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-on-surface-variant truncate tabular-nums">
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
        <div className="bg-surface-container-lowest rounded-3xl p-4 sm:p-6 md:p-lg border border-gray-200 shadow-premium mt-lg">
          <div className="mb-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h3 className="font-headline text-headline-sm text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">bar_chart</span>
                Tren 6 Bulan Terakhir
              </h3>
              <p className="text-xs sm:text-body-sm text-on-surface-variant mt-0.5">
                Perbandingan Pemasukan dan Pengeluaran bulanan.
              </p>
            </div>
            <div className="flex items-center gap-3 bg-[#F4F7F5] px-3 py-1.5 rounded-full border border-gray-200/80 shrink-0 self-start sm:self-auto">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                <span className="text-[11px] sm:text-xs font-semibold text-on-surface-variant">Pemasukan</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600"></span>
                <span className="text-[11px] sm:text-xs font-semibold text-on-surface-variant">Pengeluaran</span>
              </div>
            </div>
          </div>

          {chartData.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 mb-5">
              <div className="rounded-2xl bg-[#f6fbf8] border border-emerald-100 px-3.5 py-2.5 flex sm:flex-col justify-between items-center sm:items-start gap-2">
                <span className="text-[11px] font-medium text-emerald-800/80">Rata-rata Pemasukan</span>
                <span className="text-sm font-bold text-emerald-800 tabular-nums">
                  {isBalanceHidden ? 'Rp •••••' : formatRupiah(avgPemasukan6m)}
                </span>
              </div>
              <div className="rounded-2xl bg-[#fff6f7] border border-rose-100 px-3.5 py-2.5 flex sm:flex-col justify-between items-center sm:items-start gap-2">
                <span className="text-[11px] font-medium text-rose-800/80">Rata-rata Pengeluaran</span>
                <span className="text-sm font-bold text-rose-800 tabular-nums">
                  {isBalanceHidden ? 'Rp •••••' : formatRupiah(avgPengeluaran6m)}
                </span>
              </div>
              <div
                className={`rounded-2xl border px-3.5 py-2.5 flex sm:flex-col justify-between items-center sm:items-start gap-2 ${
                  net6m >= 0
                    ? 'bg-[#F4F7F5] border-emerald-200/70'
                    : 'bg-amber-50/70 border-amber-200/80'
                }`}
              >
                <span className="text-[11px] font-medium text-on-surface-variant">
                  Selisih Bersih ({chartData.length} bln)
                </span>
                <span
                  className={`text-sm font-bold tabular-nums ${
                    net6m >= 0 ? 'text-[#003527]' : 'text-amber-800'
                  }`}
                >
                  {isBalanceHidden
                    ? 'Rp •••••'
                    : `${net6m >= 0 ? '+' : ''}${formatRupiah(net6m)}`}
                </span>
              </div>
            </div>
          )}

          <div className="h-[300px] sm:h-[360px] w-full">
            {chartData.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <span className="material-symbols-outlined text-4xl text-on-surface-variant mb-2">trending_down</span>
                <p className="text-on-surface-variant">Belum ada data untuk ditampilkan.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 12, right: 8, left: -8, bottom: 4 }}
                  barGap={6}
                  barCategoryGap="26%"
                >
                  <defs>
                    <linearGradient id="fitrackIncomeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#059669" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#10B981" stopOpacity={0.68} />
                    </linearGradient>
                    <linearGradient id="fitrackExpenseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#E11D48" stopOpacity={0.92} />
                      <stop offset="100%" stopColor="#FB7185" stopOpacity={0.68} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="4 4"
                    vertical={false}
                    stroke="#E5E7EB"
                    strokeOpacity={0.75}
                  />
                  <XAxis
                    dataKey="shortName"
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    tick={{ fill: '#404944', fontSize: 11, fontWeight: 600 }}
                    dy={10}
                  />
                  <YAxis
                    yAxisId="left"
                    orientation="left"
                    stroke="none"
                    tick={{ fill: '#59625d', fontSize: 10 }}
                    tickFormatter={(val) => {
                      if (val === 0) return '0';
                      if (val >= 1_000_000) {
                        const jt = val / 1_000_000;
                        return `${jt % 1 === 0 ? jt : jt.toFixed(1)}jt`;
                      }
                      return `${Math.round(val / 1000)}rb`;
                    }}
                    width={46}
                  />
                  <Tooltip
                    content={<CustomTooltip />}
                    cursor={{ fill: 'rgba(0, 53, 39, 0.04)', radius: 10 }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="Pemasukan"
                    fill="url(#fitrackIncomeGrad)"
                    radius={[8, 8, 2, 2]}
                    maxBarSize={28}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="Pengeluaran"
                    fill="url(#fitrackExpenseGrad)"
                    radius={[8, 8, 2, 2]}
                    maxBarSize={28}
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
