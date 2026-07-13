import { useId, useMemo, useState, type KeyboardEvent, type Ref } from 'react';

import { normalizeText } from '../domain/normalization';

interface AutocompleteInputProps {
  name: string;
  value: string;
  options: readonly string[];
  placeholder?: string;
  inputRef?: Ref<HTMLInputElement>;
  onChange(value: string): void;
  onBlur(): void;
}

export function AutocompleteInput({
  name,
  value,
  options,
  placeholder,
  inputRef,
  onChange,
  onBlur,
}: AutocompleteInputProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const filtered = useMemo(() => {
    const needle = normalizeText(value);
    if (!needle) return [...options];
    return options
      .filter((option) => normalizeText(option).includes(needle))
      .sort((left, right) => {
        const leftStarts = normalizeText(left).startsWith(needle);
        const rightStarts = normalizeText(right).startsWith(needle);
        if (leftStarts !== rightStarts) return leftStarts ? -1 : 1;
        return left.localeCompare(right, 'uk');
      });
  }, [options, value]);

  const select = (option: string) => {
    onChange(option);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, filtered.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && open && activeIndex >= 0) {
      event.preventDefault();
      const option = filtered[activeIndex];
      if (option) select(option);
    } else if (event.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div className="relative">
      <input
        ref={inputRef}
        name={name}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 pr-10 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setActiveIndex(-1);
          onBlur();
        }}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label="Показати варіанти"
        className="absolute right-1 top-1 grid size-9 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen((value) => !value)}
      >
        ▾
      </button>
      {open && filtered.length > 0 && (
        <div
          id={listId}
          role="listbox"
          className="absolute z-40 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl shadow-slate-900/10"
        >
          {filtered.map((option, index) => (
            <button
              key={option}
              id={`${listId}-${index}`}
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${index === activeIndex ? 'bg-blue-50 text-blue-800' : 'text-slate-700 hover:bg-slate-50'}`}
              onMouseDown={(event) => {
                event.preventDefault();
                select(option);
              }}
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
