import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KATEGORI_PENGELUARAN, MAX_NOMINAL } from '../../utils/helpers';
import AnimatedCheckbox from '../ui/AnimatedCheckbox';
import CurrencyInput from '../ui/CurrencyInput';

const tagihanSchema = z.object({
  nama: z.string().min(1, 'Nama tagihan wajib diisi'),
  nominal: z
    .number({ message: 'Nominal perkiraan wajib diisi' })
    .positive('Nominal harus lebih dari 0')
    .max(MAX_NOMINAL, 'Nominal melebihi batas maksimum'),
  tanggalJatuhTempo: z.number().min(1, 'Minimal tanggal 1').max(31, 'Maksimal tanggal 31'),
  kategori: z.string().min(1, 'Kategori wajib diisi'),
  catatan: z.string().optional(),
  isBerulang: z.boolean(),
});

export type TagihanFormData = z.infer<typeof tagihanSchema>;

interface TagihanFormProps {
  initialData?: Partial<TagihanFormData>;
  onSubmit: (data: TagihanFormData) => void;
  isLoading: boolean;
  onCancel: () => void;
}

export default function TagihanForm({ initialData, onSubmit, isLoading, onCancel }: TagihanFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<TagihanFormData>({
    resolver: zodResolver(tagihanSchema),
    defaultValues: {
      nama: initialData?.nama || '',
      nominal: initialData?.nominal || undefined,
      tanggalJatuhTempo: initialData?.tanggalJatuhTempo || 1,
      kategori: initialData?.kategori || 'Tagihan',
      catatan: initialData?.catatan || '',
      isBerulang: initialData?.isBerulang ?? true,
    },
  });

  const categoryOptions =
    initialData?.kategori && !KATEGORI_PENGELUARAN.includes(initialData.kategori)
      ? [...KATEGORI_PENGELUARAN, initialData.kategori]
      : KATEGORI_PENGELUARAN;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {/* Group 1: Info Tagihan */}
      <div className="space-y-3">
        <p className="text-xs font-bold text-primary">
          Info tagihan
        </p>

        {/* Nama Tagihan */}
        <div>
          <label htmlFor="nama" className="block text-sm font-medium text-on-surface-variant mb-1">
            Nama Tagihan
          </label>
          <input
            {...register('nama')}
            type="text"
            id="nama"
            className="appearance-none block w-full h-11 px-3.5 py-2 border border-outline-variant rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-body-sm bg-white transition-colors"
            placeholder="Contoh: Listrik PLN, Air PDAM..."
          />
          {errors.nama && <p className="mt-1 text-sm text-error">{errors.nama.message}</p>}
        </div>

        {/* Nominal */}
        <div>
          <label htmlFor="nominal" className="block text-sm font-medium text-on-surface-variant mb-1">
            Nominal Perkiraan (Rp)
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

      {/* Group 2: Jadwal & Kategori */}
      <div className="space-y-3 pt-3.5 border-t border-gray-200/80">
        <p className="text-xs font-bold text-primary">
          Jadwal &amp; kategori
        </p>

        <div className="grid grid-cols-2 gap-4">
          {/* Jatuh Tempo */}
          <div>
            <label htmlFor="tanggalJatuhTempo" className="block text-sm font-medium text-on-surface-variant mb-1">
              Jatuh Tempo
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-body-sm text-on-surface-variant font-medium">
                Tgl
              </span>
              <input
                {...register('tanggalJatuhTempo', { valueAsNumber: true })}
                type="number"
                id="tanggalJatuhTempo"
                min="1"
                max="31"
                className="appearance-none block w-full h-11 pl-11 pr-3.5 py-2 border border-outline-variant rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-body-sm tabular-nums bg-white transition-colors"
              />
            </div>
            {errors.tanggalJatuhTempo && <p className="mt-1 text-sm text-error">{errors.tanggalJatuhTempo.message}</p>}
          </div>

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
        </div>
      </div>

      {/* Group 3: Pengingat & Catatan */}
      <div className="space-y-3 pt-3.5 border-t border-gray-200/80">
        <p className="text-xs font-bold text-primary">
          Pengingat &amp; catatan
        </p>

        {/* Is Berulang */}
        <div className="bg-surface-container-low p-3.5 rounded-xl">
          <AnimatedCheckbox
            {...register('isBerulang')}
            id="isBerulang"
            label="Ulangi tagihan ini setiap bulan"
          />
        </div>

        {/* Catatan */}
        <div>
          <label htmlFor="catatan" className="block text-sm font-medium text-on-surface-variant mb-1">
            Catatan (Opsional)
          </label>
          <textarea
            {...register('catatan')}
            id="catatan"
            rows={2}
            className="appearance-none block w-full px-3.5 py-2.5 border border-outline-variant rounded-xl shadow-sm placeholder-outline focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-body-sm bg-white transition-colors resize-none"
            placeholder="No. Pelanggan, dll..."
          />
        </div>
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
