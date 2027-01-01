import { useState, useEffect, useMemo } from 'react';
import Header from '../components/layout/Header';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Skeleton from '../components/ui/Skeleton';
import DateRangeFilter from '../components/ui/DateRangeFilter';
import DropdownFilter from '../components/ui/DropdownFilter';
import SearchInput from '../components/ui/SearchInput';
import TransaksiForm, { type TransaksiFormData } from '../components/transaksi/TransaksiForm';

import toast from 'react-hot-toast';
import api from '../lib/axios';
import { formatRupiah, KATEGORI_ICON, KATEGORI_COLOR, formatTanggal, getSiklusDateRange } from '../utils/helpers';
import { useAuthStore } from '../store/useAuthStore';
import { useAppRefresh } from '../hooks/useAppRefresh';

interface TransaksiItem {
  id: string;
  jenis: 'pemasukan' | 'pengeluaran';
  nominal: number;
  kategori: string;
  deskripsi: string | null;
  tanggal: string;
  isBudgeted?: boolean;
}

type SortOption = 'terbaru' | 'terlama' | 'terbesar' | 'terkecil';

export default function Transaksi() {
  const [transaksiList, setTransaksiList] = useState<TransaksiItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  
  // Filters & Search
  const { user } = useAuthStore();
  const siklusTgl = user?.siklusTgl || 26;
  
  const [startDate, setStartDate] = useState(() => getSiklusDateRange(siklusTgl).start);
  const [endDate, setEndDate] = useState(() => getSiklusDateRange(siklusTgl).end);

  const [jenisFilter, setJenisFilter] = useState<'semua' | 'pemasukan' | 'pengeluaran'>('semua');
  const [budgetFilter, setBudgetFilter] = useState<'semua' | 'true' | 'false'>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOption>('terbaru');
  
  // Pagination State
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingData, setEditingData] = useState<TransaksiItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Confirm Dialog State
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setPage(1);
    fetchTransaksi(1, true);
  }, [startDate, endDate, jenisFilter, budgetFilter, debouncedSearch, sortOrder]);

  useAppRefresh(() => {
    setPage(1);
    fetchTransaksi(1, true);
  });

  const fetchTransaksi = async (targetPage: number = 1, reset: boolean = false) => {
    if (reset) {
      setIsLoading(true);
      setFetchError(null);
    } else {
      setIsFetchingMore(true);
    }
    
    try {
      const params: any = { startDate, endDate, page: targetPage, limit: 15, sort: sortOrder };
      if (jenisFilter !== 'semua') params.jenis = jenisFilter;
      if (budgetFilter !== 'semua') params.isBudgeted = budgetFilter;
      if (debouncedSearch) params.search = debouncedSearch;
      
      const res = await api.get('/transaksi', { params });
      
      if (reset) {
        setTransaksiList(res.data.data);
      } else {
        setTransaksiList(prev => [...prev, ...res.data.data]);
      }
      
      setHasMore(targetPage < res.data.meta.totalPages);
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Gagal mengambil data transaksi';
      if (reset) setFetchError(msg);
      else toast.error(msg);
    } finally {
      setIsLoading(false);
      setIsFetchingMore(false);
    }
  };

  const handleLoadMore = () => {
    if (!hasMore || isFetchingMore) return;
    const nextPage = page + 1;
    setPage(nextPage);
    fetchTransaksi(nextPage, false);
  };

  const handleOpenAdd = () => {
    setEditingData(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (t: TransaksiItem) => {
    setEditingData(t);
    setIsModalOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/transaksi/${deleteId}`);
      toast.success('Transaksi berhasil dihapus');
      // Set page to 1 and refetch
      setPage(1);
      fetchTransaksi(1, true);
      window.dispatchEvent(new Event('fitrack:refresh-notifications'));
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Gagal menghapus transaksi');
    } finally {
      setDeleteId(null);
    }
  };

  const handleSubmitForm = async (data: TransaksiFormData) => {
    setIsSubmitting(true);
    try {
      if (editingData) {
        await api.put(`/transaksi/${editingData.id}`, data);
        toast.success('Transaksi berhasil diperbarui');
      } else {
        await api.post('/transaksi', data);
        toast.success('Transaksi berhasil ditambahkan');
      }
      
      setIsModalOpen(false);

      const isDateInRange = data.tanggal >= startDate && data.tanggal <= endDate;

      if (!isDateInRange) {
        const { start, end } = getSiklusDateRange(siklusTgl);
        if (start !== startDate || end !== endDate) {
          setStartDate(start);
          setEndDate(end);
        } else {
          setPage(1);
          fetchTransaksi(1, true);
        }
      } else {
        setPage(1);
        fetchTransaksi(1, true);
      }
      window.dispatchEvent(new Event('fitrack:refresh-notifications'));
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Gagal menyimpan transaksi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      setIsExporting(true);
      const [res, { exportToPdf }] = await Promise.all([
        api.get('/dashboard/export'),
        import('../utils/exportPdf'),
      ]);
      const dateTag = new Date().toISOString().slice(0, 10);
      exportToPdf(res.data, `Laporan_Keuangan_FiTrack_${dateTag}`, {
        userName: user?.nama,
        userEmail: user?.email,
      });
      toast.success('Laporan keuangan PDF berhasil diunduh');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Gagal mengekspor laporan PDF');
    } finally {
      setIsExporting(false);
    }
  };

  const processedData = transaksiList;

  // Group by date for UI if sorting by date (terbaru/terlama)
  const isSortedByDate = sortOrder === 'terbaru' || sortOrder === 'terlama';
  
  const groupedTransaksi = useMemo(() => {
    if (!isSortedByDate) return { 'Semua': processedData };
    return processedData.reduce((acc, t) => {
      if (!acc[t.tanggal]) acc[t.tanggal] = [];
      acc[t.tanggal].push(t);
      return acc;
    }, {} as Record<string, TransaksiItem[]>);
  }, [processedData, isSortedByDate]);

  const groupKeys = isSortedByDate
    ? Object.keys(groupedTransaksi).sort((a, b) =>
        sortOrder === 'terbaru' ? b.localeCompare(a) : a.localeCompare(b)
      )
    : ['Semua'];

  return (
    <>
      <Header title="Riwayat Transaksi" />
      <main className="px-4 sm:px-6 md:px-xl pt-4 md:pt-5 pb-xxl max-w-[1280px] mx-auto animate-fade-in w-full min-w-0">
        
        {/* Actions & Filters */}
        <div className="flex flex-col gap-4 mb-lg relative z-20">
          
          {/* Top Row: Search & Actions */}
          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
            <SearchInput
              id="search-transaksi"
              ariaLabel="Cari transaksi berdasarkan kategori atau deskripsi"
              placeholder="Cari kategori atau deskripsi..."
              value={searchQuery}
              onChange={setSearchQuery}
              className="flex-1 w-full"
            />



            <div className="flex gap-2.5 w-full sm:w-auto">
              <button
                onClick={handleExportPdf}
                disabled={isExporting}
                title="Export Laporan Keuangan (PDF)"
                className="shrink-0 flex items-center justify-center gap-2 px-4 py-3 bg-transparent border border-outline-variant rounded-xl text-body-sm font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[20px]">picture_as_pdf</span>
                <span className="hidden sm:inline">{isExporting ? 'Menyiapkan...' : 'Export PDF'}</span>
              </button>
              <button
                onClick={handleOpenAdd}
                className="flex-1 sm:flex-none bg-premium-charcoal text-white px-6 py-3 rounded-xl font-body text-body-sm font-bold flex items-center justify-center gap-2 hover:bg-[#1F2937]/90 transition-colors shadow-sm"
              >
                <span className="material-symbols-outlined text-[20px]">add</span>
                Tambah
              </button>
            </div>
          </div>

          {/* Bottom Row: Filters — horizontal swipeable row on mobile, wrapping visible on desktop */}
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 sm:gap-3 overflow-x-auto sm:overflow-visible no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 sm:pb-0">
            <DateRangeFilter 
              startDate={startDate}
              endDate={endDate}
              onChange={(start, end) => {
                setStartDate(start);
                setEndDate(end);
              }}
            />
            
            <DropdownFilter
              value={jenisFilter}
              onChange={(val) => setJenisFilter(val as any)}
              options={[
                { value: 'semua', label: 'Semua Jenis' },
                { value: 'pengeluaran', label: 'Pengeluaran' },
                { value: 'pemasukan', label: 'Pemasukan' },
              ]}
            />

            <DropdownFilter
              value={budgetFilter}
              onChange={(val) => setBudgetFilter(val as any)}
              options={[
                { value: 'semua', label: 'Semua Status Budget' },
                { value: 'true', label: 'Hitung ke Budget' },
                { value: 'false', label: 'Pengeluaran Biasa' },
              ]}
            />
            
            <DropdownFilter
              value={sortOrder}
              onChange={(val) => setSortOrder(val as SortOption)}
              options={[
                { value: 'terbaru', label: 'Terbaru' },
                { value: 'terlama', label: 'Terlama' },
                { value: 'terbesar', label: 'Terbesar' },
                { value: 'terkecil', label: 'Terkecil' },
              ]}
            />
          </div>
        </div>

        {/* List */}
        <div className="bg-surface-container-lowest rounded-3xl p-4 sm:p-6 border border-premium-border shadow-premium">
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="w-40 h-6 mb-4" />
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex gap-4 p-4 border border-premium-border rounded-2xl">
                  <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="w-1/3 h-4" />
                    <Skeleton className="w-1/2 h-3" />
                  </div>
                  <Skeleton className="w-24 h-5 self-center" />
                </div>
              ))}
            </div>
          ) : fetchError ? (
            <div className="flex flex-col items-center justify-center py-14 text-center px-4">
              <div className="w-14 h-14 bg-error-container/60 rounded-full flex items-center justify-center text-error mb-4">
                <span className="material-symbols-outlined text-3xl">error_outline</span>
              </div>
              <h3 className="font-headline text-headline-md text-on-surface mb-2">Gagal memuat transaksi</h3>
              <p className="text-body-sm text-on-surface-variant max-w-[340px]">
                {fetchError}
              </p>
              <button
                type="button"
                onClick={() => fetchTransaksi(1, true)}
                className="mt-5 px-5 py-2.5 rounded-xl border border-outline-variant text-on-surface text-body-sm font-medium hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 transition-colors"
              >
                Coba lagi
              </button>
            </div>
          ) : processedData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-[300px] text-center px-4">
              <div className="w-16 h-16 bg-surface-container-low rounded-full flex items-center justify-center text-on-surface-variant mb-4">
                <span className="material-symbols-outlined text-3xl">receipt_long</span>
              </div>
              <h3 className="font-headline text-headline-md text-on-surface mb-2">Belum ada transaksi</h3>
              <p className="text-body-sm text-on-surface-variant max-w-[300px]">
                {searchQuery
                  ? 'Coba ubah kata kunci pencarianmu.'
                  : 'Belum ada transaksi di rentang tanggal ini.'}
              </p>
              {!searchQuery && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button onClick={handleOpenAdd} className="text-primary font-bold text-body-sm hover:underline">
                    Tambah sekarang
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const prevRef = new Date(startDate + 'T00:00:00');
                      prevRef.setDate(prevRef.getDate() - 1);
                      const prev = getSiklusDateRange(siklusTgl, prevRef);
                      setStartDate(prev.start);
                      setEndDate(prev.end);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-on-surface-variant hover:text-on-surface hover:bg-gray-50 text-xs font-semibold transition-colors"
                  >
                    Lihat siklus lalu
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {groupKeys.map((key) => (
                <div key={key}>
                  {isSortedByDate && (
                    <h3 className="font-body text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-2.5 border-b border-premium-border pb-2">
                      {formatTanggal(key)}
                    </h3>
                  )}
                  <div className="space-y-1.5 sm:space-y-2">
                    {groupedTransaksi[key].map((t) => (
                      <div 
                        key={t.id} 
                        className="group flex flex-col sm:flex-row sm:items-center justify-between p-3 sm:p-3.5 border border-transparent hover:border-premium-border hover:bg-surface-container-lowest/70 hover:shadow-sm rounded-2xl transition-all gap-2.5 sm:gap-4"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 ${KATEGORI_COLOR[t.kategori] || KATEGORI_COLOR['Lainnya']}`}>
                            <span className="material-symbols-outlined text-[20px]">{KATEGORI_ICON[t.kategori] || 'category'}</span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-0.5">
                              <p className="font-body text-sm sm:text-[15px] font-bold text-on-surface leading-tight">{t.kategori}</p>
                              {t.jenis === 'pengeluaran' && (
                                t.isBudgeted !== false ? (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-100/80 text-emerald-800 border border-emerald-200 whitespace-nowrap shrink-0">
                                    Budget
                                  </span>
                                ) : (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-gray-100 text-gray-600 border border-gray-200 whitespace-nowrap shrink-0">
                                    Non-Budget
                                  </span>
                                )
                              )}
                            </div>
                            <div className="flex items-center gap-2 min-w-0">
                              {t.deskripsi && (
                                <p className="font-body text-xs sm:text-body-sm text-on-surface-variant truncate min-w-0">{t.deskripsi}</p>
                              )}
                              {!isSortedByDate && (
                                <span className="text-[11px] px-2 py-0.5 bg-surface-container text-on-surface-variant rounded-md shrink-0 whitespace-nowrap">
                                  {formatTanggal(t.tanggal)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 pl-[52px] sm:pl-0 shrink-0">
                          <p className={`font-body text-sm sm:text-[15px] font-bold tabular-nums whitespace-nowrap ${t.jenis === 'pemasukan' ? 'text-primary' : 'text-on-surface'}`}>
                            {t.jenis === 'pemasukan' ? '+' : '-'} {formatRupiah(t.nominal)}
                          </p>
                          
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(t)}
                              aria-label={`Edit transaksi ${t.kategori}`}
                              title="Edit"
                              className="w-8 h-8 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 transition-colors"
                            >
                              <span className="material-symbols-outlined text-[18px]">edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteId(t.id)}
                              aria-label={`Hapus transaksi ${t.kategori}`}
                              title="Hapus"
                              className="w-8 h-8 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-error-container/60 hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/30 transition-colors"
                            >
                              <span className="material-symbols-outlined text-[18px]">delete</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              
              {hasMore && (
                <div className="flex justify-center mt-6 pb-2">
                  <button
                    onClick={handleLoadMore}
                    disabled={isFetchingMore}
                    className="px-6 py-2.5 bg-surface-container-high hover:bg-surface-variant text-on-surface-variant font-medium rounded-full transition-colors flex items-center gap-2 disabled:opacity-50"
                  >
                    {isFetchingMore ? (
                      <>
                        <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                        Memuat...
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined">expand_more</span>
                        Muat Lebih Banyak
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <Modal
        isOpen={isModalOpen}
        onClose={() => !isSubmitting && setIsModalOpen(false)}
        title={editingData ? 'Edit Transaksi' : 'Tambah Transaksi'}
      >
        <TransaksiForm
          initialData={editingData ? { ...editingData, deskripsi: editingData.deskripsi ?? undefined } : undefined}
          onSubmit={handleSubmitForm}
          isLoading={isSubmitting}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Hapus Transaksi"
        message="Yakin ingin menghapus transaksi ini? Data yang sudah dihapus tidak bisa dikembalikan."
      />
    </>
  );
}
