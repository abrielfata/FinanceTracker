import { useState, useEffect, useMemo, useRef } from 'react';
import Header from '../components/layout/Header';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import api from '../lib/axios';
import { formatRupiah, formatRupiahCompact, MAX_NOMINAL, NAMA_BULAN } from '../utils/helpers';
import toast from 'react-hot-toast';
import CurrencyInput from '../components/ui/CurrencyInput';
import Skeleton from '../components/ui/Skeleton';
import AnimatedCheckbox from '../components/ui/AnimatedCheckbox';

interface SavingGoal {
  id: string;
  nama: string;
  targetNominal: number;
  terkumpulNominal: number;
  targetBulan?: string;
  kategori: string;
  warna: string;
  ikon: string;
  catatan?: string;
  isCompleted: boolean;
}

type FilterTab = 'semua' | 'berjalan' | 'tercapai';
type TxMode = 'deposit' | 'withdraw';

const SYNC_TX_STORAGE_KEY = 'fitrack:saving-sync-tx';

const CATEGORY_COLORS: Record<string, string> = {
  Tabungan: '#2B6CB0',
  Darurat: '#C53030',
  Liburan: '#DD6B20',
  Kendaraan: '#319795',
  Gadget: '#805AD5',
  Investasi: '#22543D',
  Lainnya: '#4A5568',
};

const CATEGORY_ICONS: Record<string, string> = {
  Tabungan: 'savings',
  Darurat: 'health_and_safety',
  Liburan: 'flight_takeoff',
  Kendaraan: 'directions_car',
  Gadget: 'devices',
  Investasi: 'trending_up',
  Lainnya: 'star',
};

const CARD_THEMES = [
  {
    bg: 'from-[#1b3a32] via-[#265246] to-[#3f6f60]',
    barFill: 'bg-[#e6d8b5]',
  },
  {
    bg: 'from-[#263130] via-[#354442] to-[#4f615e]',
    barFill: 'bg-[#cddbd4]',
  },
  {
    bg: 'from-[#1f3b40] via-[#2c5259] to-[#446d74]',
    barFill: 'bg-[#d6e4e5]',
  },
];

const COMPLETED_CARD_THEME = {
  bg: 'from-[#0f4c3a] via-[#1c6650] to-[#327e66]',
  barFill: 'bg-[#b9e6d3]',
};

const getMonthlyPlan = (goal: SavingGoal) => {
  if (!goal.targetBulan || !/^\d{4}-\d{2}$/.test(goal.targetBulan)) return null;
  const remaining = Math.max(0, goal.targetNominal - goal.terkumpulNominal);
  if (remaining <= 0) return null;

  const [tY, tM] = goal.targetBulan.split('-').map(Number);
  const now = new Date();
  const cY = now.getFullYear();
  const cM = now.getMonth() + 1;
  const monthsDiff = (tY - cY) * 12 + (tM - cM);

  if (monthsDiff < 0) {
    return { status: 'overdue' as const, perMonth: remaining, monthsLeft: 0 };
  }

  const monthsLeft = monthsDiff + 1;
  const perMonth = Math.ceil(remaining / monthsLeft);
  return { status: 'ontrack' as const, perMonth, monthsLeft };
};

export default function SavingGoals() {
  const [goals, setGoals] = useState<SavingGoal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<FilterTab>('semua');
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  // Modal State Form
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nama, setNama] = useState('');
  const [targetNominal, setTargetNominal] = useState('');
  const [terkumpulNominal, setTerkumpulNominal] = useState('');
  const [targetBulan, setTargetBulan] = useState('');
  const [kategori, setKategori] = useState('Tabungan');
  const [catatan, setCatatan] = useState('');

  // Modal State Deposit / Withdraw
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [txMode, setTxMode] = useState<TxMode>('deposit');
  const [isProcessingTx, setIsProcessingTx] = useState(false);
  const [activeGoal, setActiveGoal] = useState<SavingGoal | null>(null);
  const [txNominal, setTxNominal] = useState('');
  const [catatTransaksi, setCatatTransaksi] = useState(() => {
    try {
      const saved = localStorage.getItem(SYNC_TX_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  // Confirm Delete
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const fetchGoals = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/saving-goals');
      setGoals(res.data.data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memuat target tabungan');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchGoals();
  }, []);

  const handleOpenAdd = () => {
    setEditingId(null);
    setNama('');
    setTargetNominal('');
    setTerkumpulNominal('');
    setTargetBulan('');
    setKategori('Tabungan');
    setCatatan('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (goal: SavingGoal) => {
    setEditingId(goal.id);
    setNama(goal.nama);
    setTargetNominal(goal.targetNominal.toString());
    setTerkumpulNominal(goal.terkumpulNominal.toString());
    setTargetBulan(goal.targetBulan || '');
    setKategori(goal.kategori);
    setCatatan(goal.catatan || '');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!nama.trim()) return toast.error('Nama impian tabungan wajib diisi');
    const target = Number(targetNominal);
    if (!target || target <= 0) return toast.error('Target nominal harus valid');
    if (target > MAX_NOMINAL) return toast.error('Target nominal melebihi batas maksimum');
    const initialSaved = Number(terkumpulNominal) || 0;
    if (initialSaved > MAX_NOMINAL) return toast.error('Nominal terkumpul melebihi batas maksimum');

    const payload = {
      nama: nama.trim(),
      targetNominal: target,
      terkumpulNominal: initialSaved,
      targetBulan: targetBulan || undefined,
      kategori,
      warna: CATEGORY_COLORS[kategori] || '#2B6CB0',
      ikon: CATEGORY_ICONS[kategori] || 'savings',
      catatan,
    };

    setIsSubmitting(true);
    try {
      if (editingId) {
        await api.put(`/saving-goals/${editingId}`, payload);
        toast.success('Target tabungan berhasil diperbarui');
      } else {
        await api.post('/saving-goals', payload);
        toast.success('Target tabungan baru berhasil dibuat');
      }
      setIsModalOpen(false);
      fetchGoals();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenTx = (goal: SavingGoal, mode: TxMode) => {
    setActiveGoal(goal);
    setTxMode(mode);
    setTxNominal('');
    setIsTxModalOpen(true);
  };

  const handleToggleSyncTx = (checked: boolean) => {
    setCatatTransaksi(checked);
    try {
      localStorage.setItem(SYNC_TX_STORAGE_KEY, String(checked));
    } catch {
      // ignore storage errors
    }
  };

  const handleTxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessingTx || !activeGoal) return;

    const amount = Number(txNominal);
    if (!amount || amount <= 0) {
      return toast.error(txMode === 'deposit' ? 'Nominal setoran harus valid' : 'Nominal penarikan harus valid');
    }
    if (amount > MAX_NOMINAL) {
      return toast.error('Nominal melebihi batas maksimum');
    }
    if (txMode === 'withdraw' && amount > activeGoal.terkumpulNominal) {
      return toast.error('Nominal penarikan melebihi dana yang terkumpul');
    }

    setIsProcessingTx(true);
    try {
      if (txMode === 'deposit') {
        await api.post(`/saving-goals/${activeGoal.id}/deposit`, {
          nominal: amount,
          catatTransaksi,
          isBudgeted: false,
        });
        toast.success(
          catatTransaksi
            ? `Setoran ${formatRupiah(amount)} ditambahkan & tercatat di transaksi!`
            : `Setoran sebesar ${formatRupiah(amount)} berhasil ditambahkan! 🎉`
        );
      } else {
        await api.post(`/saving-goals/${activeGoal.id}/withdraw`, {
          nominal: amount,
          catatTransaksi,
        });
        toast.success(
          catatTransaksi
            ? `Penarikan ${formatRupiah(amount)} dicatat & masuk ke Saldo Aktif!`
            : `Penarikan sebesar ${formatRupiah(amount)} berhasil dicatat`
        );
      }
      setIsTxModalOpen(false);
      fetchGoals();
      if (catatTransaksi) {
        window.dispatchEvent(new Event('fitrack:refresh-notifications'));
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memproses transaksi tabungan');
    } finally {
      setIsProcessingTx(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/saving-goals/${deleteId}`);
      toast.success('Target tabungan berhasil dihapus');
      setDeleteId(null);
      fetchGoals();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menghapus');
    }
  };

  // Kalkulasi Ringkasan
  const totalTarget = goals.reduce((acc, g) => acc + g.targetNominal, 0);
  const totalTerkumpul = goals.reduce((acc, g) => acc + g.terkumpulNominal, 0);
  const overallPercentage = totalTarget > 0 ? Math.min(100, Math.round((totalTerkumpul / totalTarget) * 100)) : 0;

  const activeCount = useMemo(() => goals.filter((g) => g.terkumpulNominal < g.targetNominal).length, [goals]);
  const completedCount = useMemo(() => goals.filter((g) => g.terkumpulNominal >= g.targetNominal).length, [goals]);

  const filteredGoals = useMemo(() => {
    if (filterTab === 'berjalan') return goals.filter((g) => g.terkumpulNominal < g.targetNominal);
    if (filterTab === 'tercapai') return goals.filter((g) => g.terkumpulNominal >= g.targetNominal);
    return goals;
  }, [goals, filterTab]);

  const safeActiveIndex =
    filteredGoals.length === 0 ? 0 : Math.min(activeIndex, filteredGoals.length - 1);
  const selectedGoal = filteredGoals[safeActiveIndex] ?? null;

  useEffect(() => {
    if (activeIndex >= filteredGoals.length && filteredGoals.length > 0) {
      setActiveIndex(filteredGoals.length - 1);
    }
  }, [activeIndex, filteredGoals.length]);

  const handleSelectPrev = () => {
    if (filteredGoals.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + filteredGoals.length) % filteredGoals.length);
  };

  const handleSelectNext = () => {
    if (filteredGoals.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % filteredGoals.length);
  };

  const handleDeckTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleDeckTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (deltaX < -45) handleSelectNext();
    else if (deltaX > 45) handleSelectPrev();
  };

  // Quick-amount options for active modal goal
  const quickAmounts = useMemo(() => {
    if (!activeGoal) return [];
    const remaining = Math.max(0, activeGoal.targetNominal - activeGoal.terkumpulNominal);

    if (txMode === 'deposit') {
      const plan = getMonthlyPlan(activeGoal);
      const list: Array<{ label: string; value: number }> = [
        { label: 'Rp 50 Rb', value: 50_000 },
        { label: 'Rp 100 Rb', value: 100_000 },
        { label: 'Rp 500 Rb', value: 500_000 },
      ];
      if (plan?.status === 'ontrack' && plan.perMonth > 0 && plan.perMonth !== 50_000 && plan.perMonth !== 100_000 && plan.perMonth !== 500_000) {
        list.push({ label: `Saran (${formatRupiahCompact(plan.perMonth)})`, value: plan.perMonth });
      }
      if (remaining > 0) {
        list.push({ label: `Lunasi Sisa (${formatRupiahCompact(remaining)})`, value: remaining });
      }
      return list;
    }

    const saved = activeGoal.terkumpulNominal;
    if (saved <= 0) return [];
    const list: Array<{ label: string; value: number }> = [];
    if (saved >= 50_000) list.push({ label: 'Rp 50 Rb', value: 50_000 });
    if (saved >= 100_000) list.push({ label: 'Rp 100 Rb', value: 100_000 });
    const half = Math.floor(saved / 2);
    if (half > 0 && half !== 50_000 && half !== 100_000) {
      list.push({ label: `50% (${formatRupiahCompact(half)})`, value: half });
    }
    list.push({ label: `Tarik Semua (${formatRupiahCompact(saved)})`, value: saved });
    return list;
  }, [activeGoal, txMode]);

  return (
    <>
      <Header title="Target Tabungan" />

      <main className="px-4 sm:px-6 md:px-xl py-4 max-w-[1280px] mx-auto space-y-4 animate-fade-in w-full">
        {/* Ringkasan Banner — Soft & Simple */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 rounded-3xl bg-surface-container-lowest border border-gray-200 shadow-premium flex flex-col md:flex-row justify-between items-start md:items-center gap-4 w-full">
          <div className="space-y-2.5 flex-1 w-full min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#003527]">
              <span className="material-symbols-outlined text-[16px]">savings</span>
              Total progres tabungan
            </span>
            {isLoading ? (
              <div className="space-y-2.5 pt-0.5">
                <div className="h-9 w-56 rounded-xl bg-gray-100 animate-pulse" />
                <div className="h-2.5 w-full max-w-md rounded-full bg-gray-100 animate-pulse" />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h2 className="text-2xl sm:text-3xl font-bold font-headline tracking-tight text-on-surface">
                    {formatRupiah(totalTerkumpul)}
                  </h2>
                  <span className="text-sm text-on-surface-variant">
                    dari {formatRupiah(totalTarget)}
                  </span>
                </div>
                <div className="max-w-xl space-y-1.5">
                  <div className="w-full h-2 rounded-full bg-[#eceee9] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#003527] transition-all duration-500"
                      style={{ width: `${overallPercentage}%` }}
                    />
                  </div>
                  <p className="text-xs text-on-surface-variant">
                    <strong className="font-semibold text-on-surface">{overallPercentage}%</strong> terkumpul dari {goals.length} target tabungan
                  </p>
                </div>
              </>
            )}
          </div>

          <button
            onClick={handleOpenAdd}
            className="px-5 py-3 rounded-2xl bg-premium-charcoal hover:bg-[#1F2937]/90 text-white font-semibold text-sm shadow-sm transition-colors flex items-center gap-2 shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            Tambah Target
          </button>
        </div>

        {/* Filter Tabs — Soft */}
        {!isLoading && goals.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {[
              { id: 'semua' as FilterTab, label: 'Semua', count: goals.length },
              { id: 'berjalan' as FilterTab, label: 'Berjalan', count: activeCount },
              { id: 'tercapai' as FilterTab, label: 'Tercapai', count: completedCount },
            ].map((tab) => {
              const isActive = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setFilterTab(tab.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5 border ${
                    isActive
                      ? 'bg-[#eef3f0] text-[#003527] border-gray-200'
                      : 'bg-transparent text-on-surface-variant border-transparent hover:bg-gray-200/60'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isActive ? 'text-[#003527]' : 'text-on-surface-variant'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* List Saving Goals — Vertical Stacked Card Deck + Detail Panel */}
        {isLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-7 items-start">
            <Skeleton className="w-[252px] h-[372px] rounded-[28px] mx-auto lg:mx-0" />
            <Skeleton className="h-[310px] rounded-3xl border border-gray-200" />
          </div>
        ) : goals.length === 0 ? (
          <div className="text-center py-14 bg-surface-container-lowest rounded-3xl border border-gray-200 p-8">
            <div className="w-14 h-14 rounded-2xl bg-[#eef3f0] flex items-center justify-center mx-auto mb-4 text-[#003527]">
              <span className="material-symbols-outlined text-[28px]">savings</span>
            </div>
            <h3 className="font-headline font-semibold text-lg text-on-surface mb-1">Belum ada target tabungan</h3>
            <p className="text-on-surface-variant text-sm max-w-sm mx-auto mb-6">
              Mulai rencanakan dana darurat, liburan, atau kebutuhan impianmu dengan tenang.
            </p>
            <button
              onClick={handleOpenAdd}
              className="px-5 py-2.5 rounded-xl border border-gray-300 bg-white text-on-surface font-semibold text-sm hover:bg-gray-50 transition-colors inline-flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              Buat Target Pertama
            </button>
          </div>
        ) : filteredGoals.length === 0 || !selectedGoal ? (
          <div className="text-center py-12 bg-surface-container-lowest rounded-3xl border border-gray-200 p-8">
            <p className="text-sm text-on-surface-variant">
              {filterTab === 'tercapai'
                ? 'Belum ada target tabungan yang tercapai.'
                : 'Semua target tabunganmu sudah tercapai.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-7 items-center lg:items-start">
            {/* LEFT: Jago-inspired Vertical Stacked Card Deck */}
            <div className="flex flex-col items-center">
              <div className="w-full max-w-[300px] mb-2 flex items-center justify-between px-0.5">
                <p className="text-xs font-medium text-on-surface-variant truncate">
                  {selectedGoal.nama}
                </p>
                {filteredGoals.length > 1 && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleSelectPrev}
                      aria-label="Kartu sebelumnya"
                      className="w-7 h-7 rounded-full border border-gray-200 bg-white hover:bg-[#eef3f0] text-on-surface flex items-center justify-center transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">chevron_left</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSelectNext}
                      aria-label="Kartu berikutnya"
                      className="w-7 h-7 rounded-full border border-gray-200 bg-white hover:bg-[#eef3f0] text-on-surface flex items-center justify-center transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Stacked Cards Stage */}
              <div
                onTouchStart={handleDeckTouchStart}
                onTouchEnd={handleDeckTouchEnd}
                className={`relative h-[372px] w-full max-w-[300px] select-none ${
                  filteredGoals.length === 1 ? 'flex justify-center' : ''
                }`}
              >
                {filteredGoals.map((goal, idx) => {
                  const total = filteredGoals.length;
                  const offset = (idx - safeActiveIndex + total) % total;
                  const isFront = offset === 0;
                  const isVisible = offset <= 2;
                  if (!isVisible) return null;

                  const percent = Math.min(100, Math.round((goal.terkumpulNominal / goal.targetNominal) * 100));
                  const isDone = percent >= 100;
                  const theme = isDone ? COMPLETED_CARD_THEME : CARD_THEMES[idx % CARD_THEMES.length];

                  const translateX = total === 1 ? 0 : offset * 42;
                  const scale = offset === 0 ? 1 : offset === 1 ? 0.91 : 0.83;
                  const zIndex = 30 - offset * 10;

                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => !isFront && setActiveIndex(idx)}
                      aria-label={isFront ? `${goal.nama} aktif` : `Pilih kartu ${goal.nama}`}
                      style={{
                        transform: `translateX(${translateX}px) scale(${scale})`,
                        zIndex,
                      }}
                      className={`absolute top-0 ${
                        total === 1 ? 'left-1/2 -ml-[126px]' : 'left-0'
                      } w-[252px] h-[372px] rounded-[26px] overflow-hidden text-left transition-all duration-500 ease-out origin-center ${
                        isFront
                          ? `bg-gradient-to-br ${theme.bg} shadow-[0_20px_36px_-16px_rgba(0,53,39,0.42)] cursor-default`
                          : 'bg-gradient-to-br from-[#8c948f] to-[#747c78] shadow-md cursor-pointer hover:brightness-105'
                      }`}
                    >
                      {/* Minimal ambient glow on active card */}
                      {isFront && (
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 252 372"
                          fill="none"
                          className="pointer-events-none absolute inset-0 w-full h-full"
                        >
                          <circle cx="212" cy="46" r="100" fill="white" fillOpacity="0.06" />
                          <path
                            d="M-10 318C68 292 178 292 264 322V382H-10V318Z"
                            fill="black"
                            fillOpacity="0.16"
                          />
                        </svg>
                      )}

                      {/* Peeking rear card: clean minimal edge label (no sliced text) */}
                      {!isFront && (
                        <div className="relative z-10 h-full p-5 flex flex-col justify-between items-end text-white/75">
                          <span className="material-symbols-outlined text-[18px]">
                            contactless
                          </span>
                          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] [writing-mode:vertical-rl] rotate-180 truncate max-h-[160px]">
                            {goal.nama}
                          </span>
                          <span className="material-symbols-outlined text-[16px]">
                            {isDone ? 'check_circle' : goal.ikon || 'savings'}
                          </span>
                        </div>
                      )}

                      {/* Front Card Content */}
                      {isFront && (
                        <div className="relative z-10 h-full p-6 flex flex-col justify-between text-white">
                          {/* Top: Brand/Category + EMV Chip & NFC */}
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-headline text-xl font-bold tracking-tight leading-none">
                                FiTrack
                              </p>
                              <p className="text-[11px] font-medium text-white/85 mt-1 tracking-wide">
                                {goal.kategori}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 pt-0.5">
                              {/* Metallic EMV Chip */}
                              <div
                                aria-hidden="true"
                                className="w-9 h-7 rounded-md border border-white/40 bg-gradient-to-br from-gray-100 via-gray-300 to-gray-400 flex flex-col justify-between p-1"
                              >
                                <div className="flex justify-between gap-0.5 h-1/2 border-b border-gray-500/40">
                                  <span className="flex-1 border-r border-gray-500/40" />
                                  <span className="flex-1" />
                                </div>
                                <div className="flex justify-between gap-0.5 h-1/2">
                                  <span className="flex-1 border-r border-gray-500/40" />
                                  <span className="flex-1" />
                                </div>
                              </div>
                              <span className="material-symbols-outlined text-[18px] text-white/90">
                                contactless
                              </span>
                            </div>
                          </div>

                          {/* Middle-Right: Goal Name & Status */}
                          <div className="flex justify-end">
                            <div className="text-right max-w-[180px]">
                              <p className="text-xs font-bold uppercase tracking-wider leading-snug text-white">
                                {goal.nama}
                              </p>
                              <p className="text-[11px] font-medium text-white/85 mt-1 tabular-nums">
                                {isDone ? 'Tercapai' : `${percent}% terkumpul`}
                              </p>
                            </div>
                          </div>

                          {/* Bottom: Progress & Card Balance */}
                          <div className="space-y-2.5">
                            <div className="w-full h-1.5 rounded-full bg-white/25 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${theme.barFill}`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                            <div className="flex items-end justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[10px] uppercase tracking-wider text-white/85">
                                  Saldo
                                </p>
                                <p className="font-headline text-lg font-bold leading-tight tabular-nums truncate">
                                  {formatRupiah(goal.terkumpulNominal)}
                                </p>
                              </div>
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/95 shrink-0">
                                <span className="material-symbols-outlined text-[14px]">
                                  {isDone ? 'check_circle' : goal.ikon || 'savings'}
                                </span>
                                Tabungan
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Below-card quick summary line */}
              <div className="w-full max-w-[252px] mt-3 flex items-center justify-between gap-2 px-0.5 self-start lg:ml-0 mx-auto">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="material-symbols-outlined text-[17px] text-[#003527] shrink-0">
                    {selectedGoal.ikon || 'savings'}
                  </span>
                  <span className="text-xs text-on-surface-variant truncate">
                    {selectedGoal.nama}
                  </span>
                </div>
                <span className="text-xs font-bold text-on-surface tabular-nums shrink-0">
                  {formatRupiah(selectedGoal.terkumpulNominal)}
                </span>
              </div>
            </div>

            {/* RIGHT: Active Card Detail & Actions Panel */}
            {(() => {
              const goal = selectedGoal;
              const percent = Math.min(100, Math.round((goal.terkumpulNominal / goal.targetNominal) * 100));
              const isDone = percent >= 100;
              const monthlyPlan = getMonthlyPlan(goal);
              const remaining = Math.max(0, goal.targetNominal - goal.terkumpulNominal);

              return (
                <div className="w-full bg-surface-container-lowest rounded-3xl border border-gray-200 shadow-premium p-5 sm:p-6 space-y-5">
                  {/* Detail Header */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-[#003527]">
                        {goal.kategori}
                      </span>
                      <h3 className="font-headline text-2xl font-bold text-on-surface mt-0.5 leading-snug">
                        {goal.nama}
                      </h3>
                      {goal.catatan && (
                        <p className="text-sm text-on-surface-variant mt-0.5">
                          {goal.catatan}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(goal)}
                        className="p-2 rounded-xl text-on-surface-variant hover:bg-gray-100 hover:text-on-surface transition-colors"
                        title="Edit"
                        aria-label={`Edit ${goal.nama}`}
                      >
                        <span className="material-symbols-outlined text-[19px]">edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(goal.id)}
                        className="p-2 rounded-xl text-on-surface-variant hover:bg-red-50 hover:text-error transition-colors"
                        title="Hapus"
                        aria-label={`Hapus ${goal.nama}`}
                      >
                        <span className="material-symbols-outlined text-[19px]">delete</span>
                      </button>
                    </div>
                  </div>

                  {/* Key Numbers — Spacious 2-tier layout (no crowding on large Rupiah) */}
                  <div className="space-y-3 py-3.5 border-y border-gray-100">
                    <div>
                      <p className="text-xs text-on-surface-variant mb-0.5">Terkumpul</p>
                      <p className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tabular-nums leading-tight">
                        {formatRupiah(goal.terkumpulNominal)}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-on-surface-variant mb-0.5">Target</p>
                        <p className="font-body text-sm sm:text-base font-bold text-on-surface tabular-nums">
                          {formatRupiah(goal.targetNominal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-on-surface-variant mb-0.5">Sisa</p>
                        <p className="font-body text-sm sm:text-base font-bold text-[#003527] tabular-nums">
                          {isDone ? 'Lunas' : formatRupiah(remaining)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Progress & Target Date */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${isDone ? 'text-emerald-800' : 'text-on-surface'}`}>
                        {isDone ? 'Target tercapai' : `${percent}% tercapai`}
                      </span>
                      {goal.targetBulan && /^\d{4}-\d{2}$/.test(goal.targetBulan) && (
                        <span className="text-on-surface-variant flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">event</span>
                          {NAMA_BULAN[Number(goal.targetBulan.split('-')[1]) - 1]} {goal.targetBulan.split('-')[0]}
                        </span>
                      )}
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#eceee9] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isDone ? 'bg-emerald-700' : 'bg-[#003527]'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    {monthlyPlan?.status === 'ontrack' && (
                      <p className="text-xs text-[#003527] font-medium">
                        Saran setor {formatRupiahCompact(monthlyPlan.perMonth)}/bulan ({monthlyPlan.monthsLeft} bulan lagi).
                      </p>
                    )}
                    {monthlyPlan?.status === 'overdue' && (
                      <p className="text-xs text-error font-medium">
                        Target waktu sudah terlewat — sesuaikan target bulan jika perlu.
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  {isDone ? (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleOpenTx(goal, 'withdraw')}
                        disabled={goal.terkumpulNominal <= 0}
                        className="flex-1 py-2.5 px-5 rounded-xl bg-emerald-100 hover:bg-emerald-200/80 border border-emerald-200 text-emerald-800 font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[18px]">outbox</span>
                        Tarik dana
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenTx(goal, 'deposit')}
                        className="px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-on-surface-variant hover:text-on-surface font-medium text-sm flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">add</span>
                        Setor
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleOpenTx(goal, 'deposit')}
                        className="flex-1 py-2.5 px-5 rounded-xl bg-[#e3ede7] hover:bg-[#d5e5dc] border border-[#c6dad0] text-[#003527] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">add</span>
                        Setor tabungan
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenTx(goal, 'withdraw')}
                        disabled={goal.terkumpulNominal <= 0}
                        className="px-5 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-on-surface-variant hover:text-on-surface font-medium text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Tarik
                      </button>
                    </div>
                  )}

                  {/* Quick Card Selector Pills */}
                  {filteredGoals.length > 1 && (
                    <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center gap-2">
                      {filteredGoals.map((g, idx) => {
                        const isSelected = idx === safeActiveIndex;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setActiveIndex(idx)}
                            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors border ${
                              isSelected
                                ? 'bg-[#eef3f0] text-[#003527] border-gray-200 font-semibold'
                                : 'bg-white text-on-surface-variant border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            {g.nama}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </main>

      {/* MODAL FORM TAMBAH / EDIT */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => !isSubmitting && setIsModalOpen(false)}
        title={editingId ? 'Edit Target Tabungan' : 'Tambah Target Tabungan'}
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Group 1: Target & Dana */}
          <div className="space-y-3">
            <p className="text-xs font-bold text-primary">
              Target &amp; dana
            </p>

            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1">Nama Impian Tabungan *</label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Beli Laptop MacBook Pro"
                className="w-full px-3.5 py-2.5 rounded-xl border border-premium-border bg-surface text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-[#003527]/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">Target Nominal (Rp) *</label>
                <CurrencyInput
                  id="targetNominal"
                  required
                  value={targetNominal ? Number(targetNominal) : undefined}
                  onChange={(val) => setTargetNominal(val ? String(val) : '')}
                  placeholder="20.000.000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-premium-border bg-surface text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-[#003527]/15"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  {editingId ? 'Nominal Terkumpul (Rp)' : 'Saldo Awal (Opsional)'}
                </label>
                <CurrencyInput
                  id="terkumpulNominal"
                  value={terkumpulNominal ? Number(terkumpulNominal) : undefined}
                  onChange={(val) => setTerkumpulNominal(val ? String(val) : '')}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-premium-border bg-surface text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-[#003527]/15"
                />
              </div>
            </div>
          </div>

          {/* Group 2: Kategori & Waktu */}
          <div className="space-y-3 pt-4 border-t border-gray-200/80">
            <p className="text-xs font-bold text-primary">
              Kategori &amp; waktu
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">Kategori</label>
                <select
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-premium-border bg-surface text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-[#003527]/15"
                >
                  {Object.keys(CATEGORY_COLORS).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">Target Tercapai (Opsional)</label>
                <input
                  type="month"
                  value={targetBulan}
                  onChange={(e) => setTargetBulan(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-premium-border bg-surface text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-[#003527]/15"
                />
              </div>
            </div>
          </div>

          {/* Group 3: Catatan */}
          <div className="space-y-3 pt-4 border-t border-gray-200/80">
            <p className="text-xs font-bold text-primary">
              Catatan
            </p>

            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1">Catatan / Alasan (Opsional)</label>
              <textarea
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Catatan kecil untuk memotivasi dirimu..."
                rows={2}
                className="w-full px-3.5 py-2.5 rounded-xl border border-premium-border bg-surface text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-[#003527]/15"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-on-surface-variant hover:bg-surface-container-low text-xs font-medium disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-premium-charcoal hover:bg-zinc-800 text-white text-xs font-bold shadow-sm disabled:opacity-50"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Target'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL SETOR / TARIK TABUNGAN */}
      <Modal
        isOpen={isTxModalOpen}
        onClose={() => !isProcessingTx && setIsTxModalOpen(false)}
        title={`${txMode === 'deposit' ? 'Setor' : 'Tarik'} Tabungan: ${activeGoal?.nama ?? ''}`}
      >
        <form onSubmit={handleTxSubmit} className="space-y-4">
          {/* Switcher Mode Setor / Tarik */}
          <div className="flex bg-surface-container-low p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setTxMode('deposit');
                setTxNominal('');
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                txMode === 'deposit'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              + Setor Uang
            </button>
            <button
              type="button"
              disabled={!activeGoal || activeGoal.terkumpulNominal <= 0}
              onClick={() => {
                setTxMode('withdraw');
                setTxNominal('');
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all disabled:opacity-40 ${
                txMode === 'withdraw'
                  ? 'bg-white text-rose-700 shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              - Tarik Dana
            </button>
          </div>

          <p className="text-xs text-on-surface-variant">
            Target: <strong>{formatRupiah(activeGoal?.targetNominal || 0)}</strong> · Terkumpul:{' '}
            <strong className="text-on-surface">{formatRupiah(activeGoal?.terkumpulNominal || 0)}</strong>
          </p>

          <div>
            <label className="block text-xs font-semibold text-on-surface mb-1">
              {txMode === 'deposit' ? 'Nominal Setoran (Rp) *' : 'Nominal Penarikan (Rp) *'}
            </label>
            <CurrencyInput
              id="txNominal"
              required
              autoFocus
              value={txNominal ? Number(txNominal) : undefined}
              onChange={(val) => setTxNominal(val ? String(val) : '')}
              placeholder="Contoh: 100.000"
              className="w-full px-3.5 py-2.5 rounded-xl border border-premium-border bg-surface text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />

            {/* Quick Amount Chips */}
            {quickAmounts.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {quickAmounts.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => setTxNominal(String(q.value))}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-surface-container-low hover:bg-surface-container text-on-surface border border-premium-border transition-colors"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sinkronisasi dengan Transaksi & Saldo Aktif */}
          <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant space-y-1">
            <AnimatedCheckbox
              id="catatTransaksi"
              checked={catatTransaksi}
              onChange={(e) => handleToggleSyncTx(e.target.checked)}
              label="Catat ke Riwayat Transaksi & Saldo Aktif"
            />
            <p className="text-[11px] text-on-surface-variant pl-8 leading-relaxed">
              {txMode === 'deposit'
                ? 'Otomatis mencatat pengeluaran "Tabungan" dan memotong Total Saldo Aktif (tidak memotong limit budget).'
                : 'Otomatis mencatat pemasukan dan menambah Total Saldo Aktif di Dashboard.'}
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isProcessingTx}
              onClick={() => setIsTxModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-on-surface-variant hover:bg-surface-container-low text-xs font-medium disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isProcessingTx}
              className={`px-5 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm flex items-center gap-1.5 disabled:opacity-50 ${
                txMode === 'deposit' ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-rose-700 hover:bg-rose-800'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">
                {txMode === 'deposit' ? 'check_circle' : 'outbox'}
              </span>
              {isProcessingTx ? 'Menyimpan...' : txMode === 'deposit' ? 'Simpan Setoran' : 'Tarik Dana'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CONFIRM DELETE */}
      <ConfirmDialog
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Hapus Target Tabungan"
        message="Apakah kamu yakin ingin menghapus impian tabungan ini? Data yang dihapus tidak dapat dipulihkan."
        confirmText="Hapus"
      />
    </>
  );
}
