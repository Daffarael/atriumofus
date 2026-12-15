import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface ComboboxOption {
  value: string;
  label: string;
}

interface CreamComboboxProps {
  value: string;
  onChange: (value: string) => void;
  options: ComboboxOption[];
  placeholder?: string;
  className?: string;
}

export function CreamCombobox({
  value,
  onChange,
  options,
  placeholder = 'Pilih...',
  className = '',
}: CreamComboboxProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-left text-xs sm:text-sm font-medium text-[#3b2d22] shadow-xs hover:border-[#b9966b] focus:border-[#8f673a] focus:outline-none transition"
      >
        <span className={selected ? 'text-[#3b2d22] leading-snug' : 'text-[#9c8a76] leading-snug'}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`size-4 shrink-0 text-[#8a755f] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-[#e3d6c3] bg-white p-1.5 shadow-xl">
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs sm:text-sm transition ${
                  isSelected
                    ? 'bg-[#f3eadc] font-semibold text-[#6e4c26]'
                    : 'text-[#473729] hover:bg-[#f9f4ec]'
                }`}
              >
                <span className="leading-snug">{opt.label}</span>
                {isSelected && <Check className="size-3.5 shrink-0 text-[#8f673a]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
