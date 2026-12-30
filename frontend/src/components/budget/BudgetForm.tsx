import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KATEGORI_BUDGET, MAX_NOMINAL } from '../../utils/helpers';
import CurrencyInput from '../ui/CurrencyInput';

const budgetSchema = z.object({
  kategori: z.string().min(1, 'Kategori wajib diisi'),
  nominal: z
    .number({ message: 'Nominal target wajib diisi' })
    .positive('Nominal harus lebih dari 0')
    .max(MAX_NOMINAL, 'Nominal melebihi batas maksimum'),
  deskripsi: z.string().optional(),
  bulan: z.number().min(1).max(12),
  tahun: z.number().min(2020).max(2100),
});

export type BudgetFormData = z.infer<typeof budgetSchema>;

interface BudgetFormProps {
  initialData?: Partial<BudgetFormData>;
  onSubmit: (data: BudgetFormData) => void;
  isLoading: boolean;
  onCancel: () => void;
  usedCategories?: string[]; // Array of categories already budgeted this month
}

export default function BudgetForm({ initialData, onSubmit, isLoading, onCancel, usedCategories = [] }: BudgetFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<BudgetFormData>({
    resolver: zodResolver(budgetSchema),
    defaultValues: {
      kategori: initialData?.kategori || '',
      nominal: initialData?.nominal || undefined,
      deskripsi: initialData?.deskripsi || '',
      bulan: initialData?.bulan || new Date().getMonth() + 1,
      tahun: initialData?.tahun || new Date().getFullYear(),
    },
  });

  // Filter out categories that are already used, EXCEPT the one we are editing
  const baseCategories =
    initialData?.kategori && !KATEGORI_BUDGET.includes(initialData.kategori)
      ? [...KATEGORI_BUDGET, initialData.kategori]
      : KATEGORI_BUDGET;

  const availableCategories = baseCategories.filter(
    (cat) => !usedCategories.includes(cat) || cat === initialData?.kategori
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {/* Group 1: Target Budget */}
      <div className="space-y-3">
        <p className="text-xs font-bold text-primary">
          Target budget
        </p>

        {/* Kategori */}
        <div>
          <label htmlFor="kategori" className="block text-sm font-medium text-on-surface-variant mb-1">
            Kategori Pengeluaran
          </label>
          <div className="relative">
            <select
              {...register('kategori')}
              id="kategori"
              disabled={!!initialData?.kategori} // Disallow changing category when editing
              className="block w-full h-11 pl-3.5 pr-9 py-2 border border-outline-variant rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-body-sm bg-white transition-colors appearance-none cursor-pointer truncate disabled:bg-surface-container-low disabled:cursor-not-allowed"
            >
              <option value="" disabled>Pilih Kategori</option>
              {availableCategories.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
            <span className="material-symbols-outlined pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
              expand_more
            </span>
          </div>
          {errors.kategori && <p className="mt-1 text-sm text-error">{errors.kategori.message}</p>}
          {availableCategories.length === 0 && !initialData?.kategori && (
            <p className="mt-1 text-xs text-on-surface-variant">Semua kategori sudah dianggarkan bulan ini.</p>
          )}
        </div>

        {/* Nominal */}
        <div>
          <label htmlFor="nominal" className="block text-sm font-medium text-on-surface-variant mb-1">
            Nominal Target (Rp)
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

      {/* Group 2: Catatan */}
      <div className="space-y-3 pt-3.5 border-t border-gray-200/80">
        <p className="text-xs font-bold text-primary">
          Catatan
        </p>

        {/* Deskripsi */}
        <div>
          <label htmlFor="deskripsi" className="block text-sm font-medium text-on-surface-variant mb-1">
            Catatan / Deskripsi (Opsional)
          </label>
          <textarea
            {...register('deskripsi')}
            id="deskripsi"
            rows={2}
            className="appearance-none block w-full px-3.5 py-2.5 border border-outline-variant rounded-xl shadow-sm placeholder-outline focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-body-sm bg-white transition-colors resize-none"
            placeholder="Contoh: Maksimal 2x nongkrong per minggu, jajan hemat..."
          />
        </div>
      </div>

      {/* Hidden Fields for Bulan & Tahun */}
      <input type="hidden" {...register('bulan', { valueAsNumber: true })} />
      <input type="hidden" {...register('tahun', { valueAsNumber: true })} />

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
          disabled={isLoading || (availableCategories.length === 0 && !initialData?.kategori)}
          className="flex-1 py-3 px-6 rounded-xl text-body-sm font-bold text-white bg-premium-charcoal hover:bg-[#1F2937]/90 shadow-sm transition-colors disabled:opacity-50"
        >
          {isLoading ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
    </form>
  );
}
