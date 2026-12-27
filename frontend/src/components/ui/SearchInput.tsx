interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id?: string;
  ariaLabel?: string;
  className?: string;
}

export default function SearchInput({
  value,
  onChange,
  placeholder = 'Cari...',
  id = 'search-input',
  ariaLabel = 'Cari',
  className = '',
}: SearchInputProps) {
  return (
    <div
      className={`group relative w-full min-w-0 h-12 min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-white border border-outline-variant shadow-sm transition-all focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 ${className}`}
    >
      <span className="material-symbols-outlined text-[20px] text-on-surface-variant group-focus-within:text-primary transition-colors shrink-0 pointer-events-none">
        search
      </span>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="flex-1 min-w-0 w-full h-full bg-transparent border-0 outline-none text-base font-medium text-on-surface placeholder:text-on-surface-variant/70"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          title="Bersihkan pencarian"
          className="w-7 h-7 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-black/10 hover:text-on-surface transition-colors shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      )}
    </div>
  );
}
