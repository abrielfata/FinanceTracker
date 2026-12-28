import { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Skeleton from '../components/ui/Skeleton';
import MonthSelector from '../components/ui/MonthSelector';
import TagihanForm, { type TagihanFormData } from '../components/tagihan/TagihanForm';
import toast from 'react-hot-toast';
import api from '../lib/axios';
import { formatRupiah, formatTanggal, KATEGORI_ICON, KATEGORI_COLOR, hariMenujuJatuhTempo, getCurrentCycleBulanTahun } from '../utils/helpers';
import { useAuthStore } from '../store/useAuthStore';
import { useAppRefresh } from '../hooks/useAppRefresh';

interface TagihanItem {
  id: string;
  nama: string;
  nominal: number;
  tanggalJatuhTempo: number;
  kategori: string;
  catatan: string | null;
  isBerulang: boolean;
  createdAt: string;
  statusBulanIni: string | null;
  tanggalBayar: string | null;
  tagihanBulanId: string | null;
}

export default function Tagihan() {
  const [tagihanList, setTagihanList] = useState<TagihanItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  
  const { user } = useAuthStore();
  const siklusTgl = user?.siklusTgl || 26;

  // Filters
  const [bulan, setBulan] = useState(() => getCurrentCycleBulanTahun(siklusTgl).bulan);
  const [tahun, setTahun] = useState(() => getCurrentCycleBulanTahun(siklusTgl).tahun);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingData, setEditingData] = useState<TagihanItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Confirm Dialog State
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    fetchTagihan();
  }, [bulan, tahun]);

  useAppRefresh(() => {
    fetchTagihan();
  });

  const fetchTagihan = async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await api.get('/tagihan', { params: { bulan, tahun } });
      setTagihanList(res.data.data);
    } catch (error: any) {
      setFetchError(error.response?.data?.message || 'Gagal mengambil data tagihan');
      console.error('Failed to fetch tagihan', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingData(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (t: TagihanItem) => {
    setEditingData(t);
    setIsModalOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/tagihan/${deleteId}`);
      toast.success('Tagihan berhasil dihapus');
      fetchTagihan();
      // Pemicu refetch notifikasi global
      window.dispatchEvent(new Event('fitrack:refresh-notifications'));
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Gagal menghapus tagihan');
    } finally {
      setDeleteId(null);
    }
  };

  const handleSubmitForm = async (data: TagihanFormData) => {
    setIsSubmitting(true);
    try {
      if (editingData) {
        await api.put(`/tagihan/${editingData.id}`, data);
        toast.success('Tagihan berhasil diperbarui');
      } else {
        await api.post('/tagihan', { ...data, bulan, tahun });
        toast.success('Tagihan berhasil ditambahkan');
      }
      setIsModalOpen(false);
      fetchTagihan();
      // Pemicu refetch notifikasi global
      window.dispatchEvent(new Event('fitrack:refresh-notifications'));
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Gagal menyimpan tagihan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (t: TagihanItem) => {
    if (togglingId === t.id) return;
    if (!t.tagihanBulanId) {
      toast.error('Data tagihan untuk bulan ini belum tersedia. Silakan muat ulang halaman.');
      return;
    }

    setTogglingId(t.id);
    try {
      if (t.statusBulanIni === 'lunas') {
        await api.patch(`/tagihan/bulan/${t.tagihanBulanId}/batal`);
        toast.success('Status tagihan dibatalkan');
      } else {
        await api.patch(`/tagihan/bulan/${t.tagihanBulanId}/bayar`);
        toast.success('Tagihan berhasil dilunasi');
      }
      fetchTagihan();
      window.dispatchEvent(new Event('fitrack:refresh-notifications'));
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Gagal mengubah status tagihan');
    } finally {
      setTogglingId(null);
    }
  };

  const unpaidList = tagihanList.filter((t) => t.statusBulanIni !== 'lunas');
  const unpaidTotal = unpaidList.reduce((sum, t) => sum + Number(t.nominal), 0);

  return (
    <>
      <Header title="Tagihan Rutin" />
      <main className="px-4 sm:px-6 md:px-xl pt-4 md:pt-5 pb-xxl max-w-[1280px] mx-auto animate-fade-in">
        
        {/* Actions & Filters */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-5 gap-3 relative z-20">
          <div className="flex flex-wrap items-center gap-3">
            <MonthSelector 
              selectedBulan={bulan}
              selectedTahun={tahun}
              onChange={(b, t) => { setBulan(b); setTahun(t); }}
            />
            {!isLoading && !fetchError && tagihanList.length > 0 && (
              <p className="text-xs text-on-surface-variant whitespace-nowrap">
                {unpaidList.length > 0 ? (
                  <>
                    Belum lunas:{' '}
                    <span className="font-bold text-on-surface tabular-nums">
                      {formatRupiah(unpaidTotal)}
                    </span>
                  </>
                ) : (
                  <span className="font-semibold text-primary">Semua tagihan sudah lunas</span>
                )}
              </p>
            )}
          </div>

          <button
            onClick={handleOpenAdd}
            className="bg-premium-charcoal text-white px-5 py-2.5 rounded-xl font-body text-body-sm font-medium flex items-center gap-2 hover:bg-premium-charcoal/90 transition-colors shadow-sm w-full md:w-auto justify-center"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            Tambah Pengingat
          </button>
        </div>

        {/* List */}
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
                  <Skeleton className="w-28 h-5" />
                  <Skeleton className="w-36 h-3" />
                </div>
                <div className="pt-3 border-t border-gray-100 flex justify-between items-center">
                  <div className="flex gap-1.5">
                    <Skeleton className="w-8 h-8 rounded-full" />
                    <Skeleton className="w-8 h-8 rounded-full" />
                  </div>
                  <Skeleton className="w-24 h-8 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : fetchError ? (
          <div className="bg-surface-container-lowest rounded-3xl px-6 py-14 border border-premium-border shadow-premium flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 bg-error-container/60 rounded-full flex items-center justify-center text-error mb-4">
              <span className="material-symbols-outlined text-3xl">error_outline</span>
            </div>
            <h3 className="font-headline text-headline-md text-on-surface mb-2">Gagal memuat tagihan</h3>
            <p className="text-body-sm text-on-surface-variant max-w-[340px]">
              {fetchError}
            </p>
            <button
              type="button"
              onClick={fetchTagihan}
              className="mt-5 px-5 py-2.5 rounded-xl border border-outline-variant text-on-surface text-body-sm font-medium hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 transition-colors"
            >
              Coba lagi
            </button>
          </div>
        ) : tagihanList.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-3xl px-6 py-14 border border-premium-border shadow-premium flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 bg-surface-container-low rounded-full flex items-center justify-center text-on-surface-variant mb-4">
              <span className="material-symbols-outlined text-3xl">event_upcoming</span>
            </div>
            <h3 className="font-headline text-headline-md text-on-surface mb-2">Belum ada tagihan rutin</h3>
            <p className="text-body-sm text-on-surface-variant max-w-[300px]">
              Buat pengingat tagihan bulananmu agar tidak pernah telat bayar lagi.
            </p>
            <button type="button" onClick={handleOpenAdd} className="mt-5 text-primary font-bold text-body-sm hover:underline">
              Buat sekarang
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {tagihanList.map((t) => {
              const sisaHari = hariMenujuJatuhTempo(t.tanggalJatuhTempo, bulan, tahun);
              const isLunas = t.statusBulanIni === 'lunas';

              let sisaStatus = (
                <span className="shrink-0 whitespace-nowrap text-primary-container bg-primary-fixed px-2 py-0.5 rounded-lg text-[11px] font-bold">
                  {sisaHari} hari lagi
                </span>
              );
              if (sisaHari < 0) {
                sisaStatus = (
                  <span className="shrink-0 whitespace-nowrap text-error bg-error-container/60 px-2 py-0.5 rounded-lg text-[11px] font-bold">
                    Telat {Math.abs(sisaHari)} hari
                  </span>
                );
              } else if (sisaHari === 0) {
                sisaStatus = (
                  <span className="shrink-0 whitespace-nowrap text-orange-700 bg-orange-100 px-2 py-0.5 rounded-lg text-[11px] font-bold">
                    Hari ini!
                  </span>
                );
              } else if (sisaHari > 15) {
                sisaStatus = (
                  <span className="shrink-0 whitespace-nowrap text-on-surface-variant bg-surface-variant px-2 py-0.5 rounded-lg text-[11px] font-bold">
                    {sisaHari} hari lagi
                  </span>
                );
              }

              return (
                <article
                  key={t.id}
                  className={`bg-surface-container-lowest border rounded-2xl p-5 shadow-premium transition-all flex flex-col h-full ${
                    isLunas
                      ? 'border-primary/30 bg-primary-fixed/10 opacity-80'
                      : 'border-premium-border hover:border-primary/25 hover:shadow-premium-md'
                  }`}
                >
                  {/* Header: icon + full title + single-line status badge */}
                  <div className="flex items-start gap-3 mb-4 min-h-[44px]">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isLunas ? 'bg-primary text-white' : KATEGORI_COLOR[t.kategori] || KATEGORI_COLOR['Lainnya']
                      }`}
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        {isLunas ? 'check_circle' : KATEGORI_ICON[t.kategori] || 'receipt'}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4
                        className={`font-body text-sm font-bold leading-snug break-words ${
                          isLunas ? 'line-through text-on-surface-variant' : 'text-on-surface'
                        }`}
                      >
                        {t.nama}
                      </h4>
                      {t.catatan && (
                        <p className="text-xs text-on-surface-variant mt-0.5 line-clamp-1" title={t.catatan}>
                          {t.catatan}
                        </p>
                      )}
                    </div>
                    {isLunas ? (
                      <span className="shrink-0 whitespace-nowrap text-primary bg-primary/10 px-2 py-0.5 rounded-lg text-[11px] font-bold">
                        Lunas
                      </span>
                    ) : (
                      sisaStatus
                    )}
                  </div>

                  {/* Body: clear amount & due date (aligned across cards) */}
                  <div className="mt-auto">
                    <p
                      className={`font-body text-base font-bold tabular-nums leading-snug ${
                        isLunas ? 'text-on-surface-variant line-through' : 'text-on-surface'
                      }`}
                    >
                      {formatRupiah(t.nominal)}
                    </p>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      {isLunas
                        ? t.tanggalBayar
                          ? `Dibayar ${formatTanggal(t.tanggalBayar)}`
                          : 'Sudah dibayar'
                        : `Jatuh tempo tanggal ${t.tanggalJatuhTempo}`}
                      {' · '}
                      {t.isBerulang ? 'Rutin' : 'Sekali'}
                    </p>

                    {/* Footer: accessible edit/delete + crisp single-line action */}
                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(t)}
                          aria-label={`Edit tagihan ${t.nama}`}
                          title="Edit"
                          className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteId(t.id)}
                          aria-label={`Hapus tagihan ${t.nama}`}
                          title="Hapus"
                          className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-error-container/60 hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/30 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleStatus(t)}
                        disabled={!t.tagihanBulanId || togglingId === t.id}
                        className={`px-3.5 py-2 rounded-xl font-semibold text-xs whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                          isLunas
                            ? 'bg-transparent border border-outline-variant text-on-surface-variant hover:text-on-surface'
                            : 'bg-emerald-50 border border-emerald-700/30 text-[#003527] hover:bg-primary hover:text-white hover:border-primary'
                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                      >
                        {togglingId === t.id ? 'Memproses...' : isLunas ? 'Batal Lunas' : 'Tandai Lunas'}
                      </button>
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
        title={editingData ? 'Edit Tagihan' : 'Buat Pengingat Tagihan'}
      >
        <TagihanForm
          initialData={editingData ? { ...editingData, catatan: editingData.catatan ?? undefined } : undefined}
          onSubmit={handleSubmitForm}
          isLoading={isSubmitting}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Hapus Tagihan"
        message="Yakin ingin menghapus pengingat tagihan ini? Riwayat transaksi pembayaran yang sudah tercatat akan tetap aman."
      />
    </>
  );
}
