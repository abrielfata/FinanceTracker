import React, { useRef } from 'react';

interface CurrencyInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value?: number;
  onChange: (value: number | undefined) => void;
  className?: string;
  placeholder?: string;
  id?: string;
}

export default function CurrencyInput({
  value,
  onChange,
  className = '',
  placeholder = '0',
  id,
  ...props
}: CurrencyInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const displayValue =
    value !== undefined && value !== null && !isNaN(value) && value > 0
      ? value.toLocaleString('id-ID')
      : '';

  const applyDigits = (
    input: HTMLInputElement,
    rawText: string,
    digitsBeforeCursor: number,
    fallbackEnd = false
  ) => {
    const cleanDigits = rawText.replace(/\D/g, '').replace(/^0+/, '');
    if (!cleanDigits) {
      onChange(0);
      return;
    }

    const num = parseInt(cleanDigits, 10);
    onChange(num);
    const formatted = num.toLocaleString('id-ID');

    requestAnimationFrame(() => {
      let digitCount = 0;
      let newCursor = fallbackEnd ? formatted.length : 0;
      for (let i = 0; i < formatted.length; i++) {
        if (/\d/.test(formatted[i])) digitCount++;
        if (digitCount === digitsBeforeCursor) {
          newCursor = i + 1;
          break;
        }
      }
      input.setSelectionRange(newCursor, newCursor);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const { selectionStart, selectionEnd, value: currentVal } = input;
    if (selectionStart === null || selectionStart !== selectionEnd) return;

    if (e.key === 'Backspace' && selectionStart > 1 && currentVal[selectionStart - 1] === '.') {
      e.preventDefault();
      const before = currentVal.slice(0, selectionStart - 1).slice(0, -1);
      applyDigits(input, before + currentVal.slice(selectionStart), before.replace(/\D/g, '').length);
    } else if (e.key === 'Delete' && selectionStart < currentVal.length - 1 && currentVal[selectionStart] === '.') {
      e.preventDefault();
      const before = currentVal.slice(0, selectionStart);
      applyDigits(input, before + currentVal.slice(selectionStart + 1).slice(1), before.replace(/\D/g, '').length);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const digitsBefore = input.value.slice(0, input.selectionStart || 0).replace(/\D/g, '').length;
    applyDigits(input, input.value, digitsBefore, true);
  };

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      id={id}
      value={displayValue}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      className={`tabular-nums ${className}`}
      {...props}
    />
  );
}
