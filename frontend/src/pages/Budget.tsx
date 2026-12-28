import { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Skeleton from '../components/ui/Skeleton';
import DateRangeFilter from '../components/ui/DateRangeFilter';
import BudgetForm, { type BudgetFormData } from '../components/budget/BudgetForm';
import toast from 'react-hot-toast';
import api from '../lib/axios';
import { formatRupiah, KATEGORI_ICON, KATEGORI_COLOR, getBudgetPersen, getSiklusDateRange, getCurrentCycleBulanTahun, getCycleBulanTahunFromRange } from '../utils/helpers';
import { useAuthStore } from '../store/useAuthStore';
import { useAppRefresh } from '../hooks/useAppRefresh';

interface BudgetItem {
  id: string;
  userId: string;
  kategori: string;
  nominal: number;
  bulan: number;
  tahun: number;
  deskripsi?: string | null;
  createdAt: string;
  terpakai: number;
}

export default function Budget() {
  const [budgetList, setBudgetList] = useState<BudgetItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  
  const { user } = useAuthStore();
  const siklusTgl = user?.siklusTgl || 26;

  // Filters
  const [startDate, setStartDate] = useState(() => getSiklusDateRange(siklusTgl).start);
  const [endDate, setEndDate] = useState(() => getSiklusDateRange(siklusTgl).end);
  const [bulan, setBulan] = useState(() => getCurrentCycleBulanTahun(siklusTgl).bulan);
  const [tahun, setTahun] = useState(() => getCurrentCycleBulanTahun(siklusTgl).tahun);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingData, setEditingData] = useState<BudgetItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Confirm Dialog State
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    fetchBudget();
  }, [startDate, endDate, bulan, tahun]);

  useAppRefresh(() => {
    fetchBudget();
  });

  const getClearedKey = (b: number, t: number) => `fitrack:budget-cleared-${user?.id || 'anon'}-${t}-${b}`;

  const fetchBudget = async (forceSkipAutoCopy: boolean = false) => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const isCleared = forceSkipAutoCopy || localStorage.getItem(getClearedKey(bulan, tahun)) === '1';
      const res = await api.get('/budget', {
        params: {
          bulan,
          tahun,
          startDate,
          endDate,
          ...(isCleared && { skipAutoCopy: 'true' }),
        },
      });
      setBudgetList(res.data.data);
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Gagal mengambil data budget';
      setFetchError(msg);
      toast.error(msg);
      console.error('Failed to fetch budget', error);
    } finally {
      setIsLoading(false);
    }
  };

  const usedCategories = budgetList.map((b) => b.kategori);

  const handleOpenAdd = () => {
    setEditingData(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (b: BudgetItem) => {
    setEditingData(b);
    setIsModalOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/budget/${deleteId}`);
      toast.success('Budget berhasil dihapus');
      if (budgetList.length <= 1) {
        try {
          localStorage.setItem(getClearedKey(bulan, tahun), '1');
        } catch {
          // ignore storage errors
        }
      }
      fetchBudget(true);
      window.dispatchEvent(new Event('fitrack:refresh-notifications'));
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Gagal menghapus budget');
    } finally {
      setDeleteId(null);
    }
  };

  const handleSubmitForm = async (data: BudgetFormData) => {
    setIsSubmitting(true);
    try {
      if (editingData) {
        await api.put(`/budget/${editingData.id}`, { nominal: data.nominal, deskripsi: data.deskripsi });
        toast.success('Budget berhasil diperbarui');
      } else {
        await api.post('/budget', data);
        toast.success('Budget berhasil ditambahkan');
      }
      try {
        localStorage.removeItem(getClearedKey(data.bulan, data.tahun));
      } catch {
        // ignore storage errors
      }
      setIsModalOpen(false);

      if (data.bulan !== bulan || data.tahun !== tahun) {
        setBulan(data.bulan);
        setTahun(data.tahun);
      } else {
        fetchBudget();
      }
      window.dispatchEvent(new Event('fitrack:refresh-notifications'));
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Gagal menyimpan budget');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Header title="Budget Bulanan" />
      <main className="px-4 sm:px-6 md:px-xl pt-4 md:pt-5 pb-xxl max-w-[1280px] mx-auto animate-fade-in">
        
        {/* Actions & Filters */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center mb-5 gap-3 relative z-20">
          <div className="flex flex-wrap items-center gap-3">
            <DateRangeFilter 
              startDate={startDate}
              endDate={endDate}
              onChange={(start, end) => {
                const { bulan: nextBulan, tahun: nextTahun } = getCycleBulanTahunFromRange(start, end);
                setStartDate(start);
                setEndDate(end);
                setBulan(nextBulan);
                setTahun(nextTahun);
              }}
            />
          </div>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="bg-premium-charcoal text-white px-5 py-2.5 rounded-xl font-body text-body-sm font-medium flex items-center gap-2 hover:bg-premium-charcoal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 transition-colors shadow-sm w-full sm:w-auto justify-center"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            Atur Budget
          </button>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-surface-container-lowest p-5 border border-premium-border rounded-2xl shadow-premium space-y-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="w-2/3 h-4" />
                    <Skeleton className="w-1/2 h-3" />
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <div className="flex justify-between">
                    <Skeleton className="w-24 h-5" />
                    <Skeleton className="w-10 h-4" />
                  </div>
                  <Skeleton className="w-full h-2 rounded-full" />
                </div>
                <div className="pt-3 border-t border-gray-100 flex justify-between items-center">
                  <Skeleton className="w-28 h-3.5" />
                  <div className="flex gap-1.5">
                    <Skeleton className="w-8 h-8 rounded-full" />
                    <Skeleton className="w-8 h-8 rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : fetchError ? (
          <div className="bg-surface-container-lowest rounded-3xl px-6 py-14 border border-premium-border shadow-premium flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 bg-error-container/60 rounded-full flex items-center justify-center text-error mb-4">
              <span className="material-symbols-outlined text-3xl">error_outline</span>
            </div>
            <h3 className="font-headline text-headline-md text-on-surface mb-2">Gagal memuat budget</h3>
            <p className="text-body-sm text-on-surface-variant max-w-[340px]">
              {fetchError}
            </p>
            <button
              type="button"
              onClick={() => fetchBudget()}
              className="mt-5 px-5 py-2.5 rounded-xl border border-outline-variant text-on-surface text-body-sm font-medium hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 transition-colors"
            >
              Coba lagi
            </button>
          </div>
        ) : budgetList.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-3xl px-6 py-14 border border-premium-border shadow-premium flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 bg-surface-container-low rounded-full flex items-center justify-center text-on-surface-variant mb-4">
              <span className="material-symbols-outlined text-3xl">account_balance_wallet</span>
            </div>
            <h3 className="font-headline text-headline-md text-on-surface mb-2">Belum ada budget</h3>
            <p className="text-body-sm text-on-surface-variant max-w-[320px]">
              Buat batasan pengeluaran tiap kategori agar keuanganmu lebih terkontrol pada siklus ini.
            </p>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="mt-5 text-primary font-bold text-body-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 rounded"
            >
              Atur sekarang
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {budgetList.map((b) => {
                const rawPersen = b.nominal > 0 ? Math.round((b.terpakai / b.nominal) * 100) : 0;
                const barPersen = getBudgetPersen(b.terpakai, b.nominal);
                const sisa = b.nominal - b.terpakai;
                const isOver = b.nominal > 0 && b.terpakai > b.nominal;
                const isFull = b.nominal > 0 && b.terpakai === b.nominal;
                const isWarning = !isOver && !isFull && rawPersen >= 75;

                const progressColor = isOver ? 'bg-error' : isFull || isWarning ? 'bg-orange-500' : 'bg-primary';
                const statusTextColor = isOver ? 'text-error' : isFull || isWarning ? 'text-orange-700' : 'text-primary';
                const cardBorder = isOver
                  ? 'border-error/35 hover:border-error/55'
                  : isFull || isWarning
                    ? 'border-orange-300/80 hover:border-orange-400'
                    : 'border-premium-border hover:border-primary/25';

                return (
                  <article
                    key={b.id}
                    className={`group bg-surface-container-lowest border ${cardBorder} rounded-2xl p-5 shadow-premium hover:shadow-premium-md transition-all flex flex-col h-full`}
                  >
                    {/* Header: full width title (no action crowding) */}
                    <div className="flex items-start gap-3 mb-5 min-h-[44px]">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${KATEGORI_COLOR[b.kategori] || KATEGORI_COLOR['Lainnya']}`}>
                        <span className="material-symbols-outlined text-[20px]">{KATEGORI_ICON[b.kategori] || 'category'}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-body text-body-md font-bold text-on-surface leading-snug break-words">
                          {b.kategori}
                        </h4>
                        {b.deskripsi && (
                          <p className="text-xs text-on-surface-variant mt-0.5 line-clamp-1" title={b.deskripsi}>
                            {b.deskripsi}
                          </p>
                        )}
                      </div>
                      {(isOver || isFull || isWarning) && (
                        <span
                          className={`shrink-0 text-[11px] font-bold px-2 py-1 rounded-lg ${
                            isOver ? 'text-error bg-error-container/60' : 'text-orange-700 bg-orange-100'
                          }`}
                        >
                          {isOver ? 'Melebihi' : isFull ? 'Penuh' : 'Hampir habis'}
                        </span>
                      )}
                    </div>

                    {/* Metrics & Progress (aligned at bottom across cards) */}
                    <div className="mt-auto">
                      <div className="flex items-baseline justify-between gap-2 mb-0.5">
                        <p className="font-body text-lg font-bold text-on-surface tabular-nums">
                          {formatRupiah(b.terpakai)}
                        </p>
                        <span className={`text-xs font-bold tabular-nums shrink-0 ${statusTextColor}`}>
                          {rawPersen}%
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 mb-3 text-xs text-on-surface-variant">
                        <span>Terpakai</span>
                        <span className="tabular-nums">dari {formatRupiah(b.nominal)}</span>
                      </div>

                      <div className="h-2 w-full bg-surface-container-high rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
                          style={{ width: `${barPersen}%` }}
                        />
                      </div>

                      {/* Footer: Sisa + always-accessible edit/delete actions */}
                      <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                        <p className="text-xs text-on-surface-variant min-w-0 truncate">
                          {sisa < 0 ? 'Lebih ' : 'Sisa '}
                          <span className={`font-bold tabular-nums ${sisa < 0 ? 'text-error' : 'text-on-surface'}`}>
                            {formatRupiah(Math.abs(sisa))}
                          </span>
                        </p>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(b)}
                            aria-label={`Edit budget ${b.kategori}`}
                            title="Edit"
                            className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[18px]">edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteId(b.id)}
                            aria-label={`Hapus budget ${b.kategori}`}
                            title="Hapus"
                            className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-error-container/60 hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/30 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[18px]">delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
          </div>
        )}
      </main>

      <Modal
        isOpen={isModalOpen}
        onClose={() => !isSubmitting && setIsModalOpen(false)}
        title={editingData ? 'Edit Budget' : 'Atur Budget'}
      >
        <BudgetForm
          initialData={editingData ? {
            ...editingData,
            deskripsi: editingData.deskripsi ?? '',
            bulan,
            tahun,
          } : {
            bulan,
            tahun,
          }}
          onSubmit={handleSubmitForm}
          isLoading={isSubmitting}
          onCancel={() => setIsModalOpen(false)}
          usedCategories={usedCategories}
        />
      </Modal>

      <ConfirmDialog
        isOpen={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Hapus Budget"
        message="Yakin ingin menghapus budget ini? Semua riwayat pengeluaran yang terikat tetap aman."
      />
    </>
  );
}
