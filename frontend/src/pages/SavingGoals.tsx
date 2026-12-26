import { useState, useEffect, useMemo } from 'react';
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
      <Header
        title="Target Tabungan"
        subtitle="Rencanakan dan wujudkan impian finansial masa depan"
      />

      <main className="px-4 sm:px-6 md:px-xl py-6 max-w-[1280px] mx-auto space-y-6 animate-fade-in w-full">
        {/* Ringkasan Banner */}
        <div className="p-5 sm:p-6 md:p-8 rounded-3xl bg-premium-charcoal text-white shadow-premium relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6 w-full">
          <div className="space-y-2 relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-amber-300 border border-white/10">
              <span className="material-symbols-outlined text-[16px]">stars</span>
              Total Progres Tabungan
            </span>
            {isLoading ? (
              <div className="space-y-2.5 pt-1">
                <div className="h-9 w-56 rounded-xl bg-white/15 animate-pulse" />
                <div className="h-4 w-48 rounded-lg bg-white/10 animate-pulse" />
              </div>
            ) : (
              <>
                <h2 className="text-3xl font-black font-headline tracking-tight">
                  {formatRupiah(totalTerkumpul)}
                  <span className="text-sm font-normal text-zinc-400 ml-2">dari {formatRupiah(totalTarget)}</span>
                </h2>
                <p className="text-xs text-zinc-300">
                  Kamu sudah mengumpulkan <strong className="text-emerald-400">{overallPercentage}%</strong> dari seluruh rencana impianmu!
                </p>
              </>
            )}
          </div>

          <button
            onClick={handleOpenAdd}
            className="relative z-10 px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-sm shadow-xl transition-all hover:scale-105 active:scale-95 flex items-center gap-2 shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">add_circle</span>
            Tambah Target Baru
          </button>
        </div>

        {/* Filter Tabs */}
        {!isLoading && goals.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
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
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 border ${
                    isActive
                      ? 'bg-premium-charcoal text-white border-premium-charcoal shadow-sm'
                      : 'bg-surface-container-lowest text-on-surface-variant border-premium-border hover:bg-surface-container-low'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                      isActive ? 'bg-white/20 text-white' : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* List Saving Goals Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-64 rounded-3xl border border-premium-border" />
            ))}
          </div>
        ) : goals.length === 0 ? (
          <div className="text-center py-16 bg-surface-container-lowest rounded-3xl border border-premium-border p-8">
            <div className="w-16 h-16 rounded-full bg-surface-container-low flex items-center justify-center mx-auto mb-4 text-on-surface-variant">
              <span className="material-symbols-outlined text-[32px]">savings</span>
            </div>
            <h3 className="font-headline font-bold text-lg text-on-surface mb-1">Belum Ada Target Tabungan</h3>
            <p className="text-on-surface-variant text-sm max-w-sm mx-auto mb-6">
              Mulai rencanakan tabungan liburan, dana darurat, atau gadget impianmu hari ini.
            </p>
            <button
              onClick={handleOpenAdd}
              className="px-5 py-2.5 rounded-xl border border-outline-variant bg-white text-on-surface font-semibold text-sm hover:bg-surface-container-low transition-colors inline-flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              Buat Target Pertama
            </button>
          </div>
        ) : filteredGoals.length === 0 ? (
          <div className="text-center py-12 bg-surface-container-lowest rounded-3xl border border-premium-border p-8">
            <p className="text-sm font-medium text-on-surface-variant">
              {filterTab === 'tercapai'
                ? 'Belum ada target tabungan yang tercapai. Terus semangat menabung!'
                : 'Semua target tabunganmu sudah tercapai! 🎉'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGoals.map((goal) => {
              const percent = Math.min(100, Math.round((goal.terkumpulNominal / goal.targetNominal) * 100));
              const isDone = percent >= 100;
              const monthlyPlan = getMonthlyPlan(goal);

              return (
                <div
                  key={goal.id}
                  className={`p-6 rounded-3xl bg-surface-container-lowest border transition-all duration-200 shadow-sm flex flex-col justify-between relative overflow-hidden ${
                    isDone ? 'border-emerald-500/40' : 'border-premium-border hover:shadow-md'
                  }`}
                >
                  {/* Category Accent Stripe Top */}
                  <div
                    className="absolute top-0 left-0 right-0 h-1.5"
                    style={{ backgroundColor: goal.warna || '#2B6CB0' }}
                  />

                  <div>
                    {/* Header Card */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-sm shrink-0"
                          style={{ backgroundColor: goal.warna || '#2B6CB0' }}
                        >
                          <span className="material-symbols-outlined text-[24px]">
                            {goal.ikon || 'savings'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded-md">
                            {goal.kategori}
                          </span>
                          <h3 className="font-headline font-bold text-on-surface text-base mt-0.5 leading-snug truncate">
                            {goal.nama}
                          </h3>
                        </div>
                      </div>

                      {/* Action Menu */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleOpenEdit(goal)}
                          className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low transition-colors"
                          title="Edit"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button
                          onClick={() => setDeleteId(goal.id)}
                          className="p-1.5 rounded-lg text-error hover:bg-error-container/20 transition-colors"
                          title="Hapus"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </div>

                    {/* Nominal */}
                    <div className="space-y-1 mb-4">
                      <div className="flex justify-between items-baseline">
                        <span className="text-xs text-on-surface-variant">Terkumpul:</span>
                        <span className="text-xs text-on-surface-variant">Target: {formatRupiah(goal.targetNominal)}</span>
                      </div>
                      <p className="font-headline text-xl font-extrabold text-on-surface">
                        {formatRupiah(goal.terkumpulNominal)}
                      </p>
                    </div>

                    {/* Progress Bar Visual */}
                    <div className="space-y-1.5 mb-4">
                      <div className="flex justify-between items-center text-xs font-semibold">
                        <span className={isDone ? 'text-emerald-700' : 'text-on-surface'}>
                          {isDone ? 'Target Tercapai! 🏆' : `${percent}% Tercapai`}
                        </span>
                        <span className="text-on-surface-variant">
                          Sisa: {formatRupiah(Math.max(0, goal.targetNominal - goal.terkumpulNominal))}
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-surface-container-low overflow-hidden p-0.5">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isDone ? 'bg-emerald-500' : 'bg-amber-400'
                          }`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>

                    {/* Target Month & Recommendation Pill */}
                    {goal.targetBulan && /^\d{4}-\d{2}$/.test(goal.targetBulan) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <p className="text-xs text-on-surface-variant flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">event</span>
                          {NAMA_BULAN[Number(goal.targetBulan.split('-')[1]) - 1]} {goal.targetBulan.split('-')[0]}
                        </p>
                        {monthlyPlan?.status === 'ontrack' && (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Saran: {formatRupiahCompact(monthlyPlan.perMonth)}/bln ({monthlyPlan.monthsLeft} bln)
                          </span>
                        )}
                        {monthlyPlan?.status === 'overdue' && (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-error-container/40 text-error border border-error/20">
                            Target waktu terlewat
                          </span>
                        )}
                      </div>
                    )}

                    {goal.catatan && (
                      <p className="text-xs text-on-surface-variant italic mb-4 line-clamp-2">
                        "{goal.catatan}"
                      </p>
                    )}
                  </div>

                  {/* Card Actions: 1 primary-tinted action + 1 quiet secondary action */}
                  {isDone ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenTx(goal, 'withdraw')}
                        disabled={goal.terkumpulNominal <= 0}
                        className="flex-1 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[18px]">outbox</span>
                        Tarik / Gunakan Dana
                      </button>
                      <button
                        onClick={() => handleOpenTx(goal, 'deposit')}
                        title="Tambah setoran lagi"
                        className="px-3 py-2.5 rounded-xl hover:bg-surface-container-low text-on-surface-variant hover:text-on-surface font-medium text-xs flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">add</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenTx(goal, 'deposit')}
                        className="flex-1 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px] text-emerald-700">add_circle</span>
                        Setor
                      </button>
                      <button
                        onClick={() => handleOpenTx(goal, 'withdraw')}
                        disabled={goal.terkumpulNominal <= 0}
                        className="px-3.5 py-2.5 rounded-xl hover:bg-surface-container-low text-on-surface-variant hover:text-rose-600 font-medium text-xs flex items-center justify-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        title={goal.terkumpulNominal <= 0 ? 'Belum ada saldo untuk ditarik' : 'Tarik dana tabungan'}
                      >
                        <span className="material-symbols-outlined text-[18px]">remove_circle_outline</span>
                        Tarik
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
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
