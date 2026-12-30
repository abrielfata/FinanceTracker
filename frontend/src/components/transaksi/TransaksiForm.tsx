import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KATEGORI_PENGELUARAN, KATEGORI_PEMASUKAN, MAX_NOMINAL, getTodayLocalString } from '../../utils/helpers';
import CurrencyInput from '../ui/CurrencyInput';

const transaksiSchema = z.object({
  jenis: z.enum(['pemasukan', 'pengeluaran']),
  nominal: z
    .number({ message: 'Nominal wajib diisi' })
    .positive('Nominal harus lebih dari 0')
    .max(MAX_NOMINAL, 'Nominal melebihi batas maksimum'),
  kategori: z.string().min(1, 'Kategori wajib diisi'),
  tanggal: z.string().min(1, 'Tanggal wajib diisi'),
  deskripsi: z.string().optional(),
  isBudgeted: z.boolean(),
});

export type TransaksiFormData = z.infer<typeof transaksiSchema>;

interface TransaksiFormProps {
  initialData?: Partial<TransaksiFormData>;
  onSubmit: (data: TransaksiFormData) => void;
  isLoading: boolean;
  onCancel: () => void;
}

export default function TransaksiForm({ initialData, onSubmit, isLoading, onCancel }: TransaksiFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    formState: { errors },
  } = useForm<TransaksiFormData>({
    resolver: zodResolver(transaksiSchema),
    defaultValues: {
      jenis: initialData?.jenis || 'pengeluaran',
      nominal: initialData?.nominal || undefined,
      kategori: initialData?.kategori || '',
      tanggal: initialData?.tanggal || getTodayLocalString(),
      deskripsi: initialData?.deskripsi || '',
      isBudgeted: initialData?.isBudgeted !== undefined ? initialData.isBudgeted : true,
    },
  });

  const jenis = watch('jenis');
  const isBudgeted = watch('isBudgeted');
  const selectedKategori = watch('kategori');

  const baseCategories = jenis === 'pemasukan' ? KATEGORI_PEMASUKAN : KATEGORI_PENGELUARAN;
  const categoryOptions =
    initialData?.kategori &&
    initialData?.jenis === jenis &&
    !baseCategories.includes(initialData.kategori)
      ? [...baseCategories, initialData.kategori]
      : baseCategories;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {/* Group 1: Nominal & Jenis */}
      <div className="space-y-3">
        <p className="text-xs font-bold text-primary">
          Detail utama
        </p>

        {/* Jenis Switcher */}
        <div className="flex bg-surface-container-low p-1 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setValue('jenis', 'pengeluaran');
              setValue('kategori', '');
            }}
            className={`flex-1 py-2 text-body-sm font-bold rounded-lg transition-all ${
              jenis === 'pengeluaran' ? 'bg-white text-on-surface shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Pengeluaran
          </button>
          <button
            type="button"
            onClick={() => {
              setValue('jenis', 'pemasukan');
              setValue('kategori', '');
            }}
            className={`flex-1 py-2 text-body-sm font-bold rounded-lg transition-all ${
              jenis === 'pemasukan' ? 'bg-white text-on-surface shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Pemasukan
          </button>
        </div>

        {/* Nominal */}
        <div>
          <label htmlFor="nominal" className="block text-sm font-medium text-on-surface-variant mb-1">
            Nominal (Rp)
          </label>
          <Controller
            name="nominal"
            control={control}
            render={({ field: { onChange, value } }) => (
              <CurrencyInput
                id="nominal"
                value={value}
                onChange={onChange}
                className="appearance-none block w-full px-3.5 py-2.5 border border-outline-variant rounded-xl shadow-sm placeholder-outline focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-headline-sm font-bold bg-white transition-colors"
                placeholder="0"
              />
            )}
          />
          {errors.nominal && <p className="mt-1 text-sm text-error">{errors.nominal.message}</p>}
        </div>
      </div>

      {/* Group 2: Kategori & Waktu */}
      <div className="space-y-3 pt-3.5 border-t border-gray-200/80">
        <p className="text-xs font-bold text-primary">
          Kategori &amp; waktu
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Kategori */}
          <div>
            <label htmlFor="kategori" className="block text-sm font-medium text-on-surface-variant mb-1">
              Kategori
            </label>
            <div className="relative">
              <select
                {...register('kategori')}
                id="kategori"
                className="block w-full h-11 pl-3.5 pr-9 py-2 border border-outline-variant rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-body-sm bg-white transition-colors appearance-none cursor-pointer truncate"
              >
                <option value="" disabled>Pilih Kategori</option>
                {categoryOptions.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
              <span className="material-symbols-outlined pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
                expand_more
              </span>
            </div>
            {errors.kategori && <p className="mt-1 text-sm text-error">{errors.kategori.message}</p>}
          </div>

          {/* Tanggal */}
          <div>
            <label htmlFor="tanggal" className="block text-sm font-medium text-on-surface-variant mb-1">
              Tanggal
            </label>
            <input
              {...register('tanggal')}
              type="date"
              id="tanggal"
              className="appearance-none block w-full h-11 px-3.5 py-2 border border-outline-variant rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-body-sm tabular-nums bg-white transition-colors"
            />
            {errors.tanggal && <p className="mt-1 text-sm text-error">{errors.tanggal.message}</p>}
          </div>
        </div>
      </div>

      {/* Group 3: Catatan & Budget */}
      <div className="space-y-3 pt-3.5 border-t border-gray-200/80">
        <p className="text-xs font-bold text-primary">
          {jenis === 'pengeluaran' ? 'Catatan & budget' : 'Catatan'}
        </p>

        {/* Deskripsi */}
        <div>
          <label htmlFor="deskripsi" className="block text-sm font-medium text-on-surface-variant mb-1">
            Catatan (Opsional)
          </label>
          <textarea
            {...register('deskripsi')}
            id="deskripsi"
            rows={2}
            className="appearance-none block w-full px-3.5 py-2.5 border border-outline-variant rounded-xl shadow-sm placeholder-outline focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-body-sm bg-white transition-colors resize-none"
            placeholder="Contoh: Makan siang dengan teman..."
          />
        </div>

        {/* Hitung ke Budget Toggle */}
        {jenis === 'pengeluaran' && (
          <div className="flex items-center justify-between gap-3 p-3 bg-surface-container-low rounded-xl border border-outline-variant">
            <div className="min-w-0">
              <label htmlFor="isBudgeted" className="font-body text-body-sm font-bold text-on-surface cursor-pointer select-none">
                Hitung ke Budget Bulanan
              </label>
              <p className="text-xs text-on-surface-variant mt-0.5">
                {isBudgeted
                  ? `Memotong limit budget ${selectedKategori ? `"${selectedKategori}"` : 'kategori'}`
                  : 'Pengeluaran biasa / insidental (tidak memotong budget)'}
              </p>
            </div>
            <input
              {...register('isBudgeted')}
              type="checkbox"
              id="isBudgeted"
              className="shrink-0"
            />
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="pt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={isLoading}
          className="px-5 py-3 rounded-xl text-body-sm font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={isLoading}
          className="flex-1 py-3 px-6 rounded-xl text-body-sm font-bold text-white bg-premium-charcoal hover:bg-[#1F2937]/90 shadow-sm transition-colors disabled:opacity-50"
        >
          {isLoading ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
    </form>
  );
}
