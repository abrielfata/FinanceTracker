import { useState, useRef, useEffect } from 'react';

interface Option {
  value: string;
  label: string;
}

interface DropdownFilterProps {
  options: Option[];
  value: string;
  onChange: (val: string) => void;
  label?: string;
}

export default function DropdownFilter({ options, value, onChange, label }: DropdownFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const selectedOption = options.find((o) => o.value === value) || options[0];

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
  };

  return (
    <div className="relative shrink-0" ref={dropdownRef}>
      {label && (
        <p className="font-body text-body-sm text-on-surface-variant mb-1">{label}</p>
      )}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className={`shrink-0 flex items-center gap-2 text-body-sm font-medium border px-3.5 py-2.5 sm:px-4 sm:py-2 rounded-full transition-all focus:outline-none focus:ring-2 focus:ring-[#003527]/15 whitespace-nowrap shadow-sm ${
          isOpen 
            ? 'bg-primary-fixed/10 border-primary/30 text-primary' 
            : 'bg-surface-container-lowest border-outline-variant text-on-surface hover:bg-surface-container-low'
        }`}
      >
        {selectedOption?.label}
        <span className={`material-symbols-outlined text-[18px] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>
          expand_more
        </span>
      </button>

      {isOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setIsOpen(false)}
            className="sm:hidden fixed inset-0 bg-black/30 backdrop-blur-[1px] z-40"
          />
          <div className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] sm:bottom-auto sm:inset-x-auto sm:absolute sm:left-0 sm:mt-2 sm:min-w-[180px] max-h-[60dvh] overflow-y-auto bg-surface-container-lowest rounded-2xl shadow-2xl sm:shadow-premium border border-gray-200 animate-fade-in py-2 z-50">
            {options.map((o) => (
              <button
                key={o.value}
                onClick={() => handleSelect(o.value)}
                className={`w-full text-left px-4 py-3 sm:py-2.5 text-body-md font-medium transition-colors hover:bg-surface-container-low ${
                  value === o.value 
                    ? 'text-primary bg-[#eef3f0] font-semibold' 
                    : 'text-on-surface'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
