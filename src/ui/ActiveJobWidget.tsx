import { useRef, useState, type PointerEvent } from 'react';

import type { SearchJob } from '../domain/schemas';
import { StatusBadge } from './components';

interface Position {
  left: number;
  top: number;
}

export function ActiveJobWidget({ job, onClose }: { job: SearchJob; onClose(): void }) {
  const widgetRef = useRef<HTMLDivElement>(null);
  const dragOffset = useRef({ x: 0, y: 0 });
  const [position, setPosition] = useState<Position | null>(null);
  const percent = Math.min(100, Math.round((job.matchedCount / job.limit) * 100));

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    const widget = widgetRef.current;
    if (!widget) return;
    const rect = widget.getBoundingClientRect();
    dragOffset.current = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    setPosition({ left: rect.left, top: rect.top });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const rect = widgetRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition({
      left: Math.max(
        8,
        Math.min(window.innerWidth - rect.width - 8, event.clientX - dragOffset.current.x),
      ),
      top: Math.max(
        8,
        Math.min(window.innerHeight - rect.height - 8, event.clientY - dragOffset.current.y),
      ),
    });
  };

  return (
    <div
      ref={widgetRef}
      aria-label="Стан поточного пошуку"
      className="fixed z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-blue-200 bg-white shadow-2xl shadow-slate-900/20"
      style={position ? position : { bottom: 20, right: 20 }}
    >
      <div
        className="flex touch-none cursor-move items-center justify-between gap-3 bg-[#102348] px-4 py-3 text-white"
        onPointerDown={startDrag}
        onPointerMove={move}
      >
        <div className="min-w-0">
          <p className="text-xs text-blue-200">Поточний пошук</p>
          <p className="truncate text-sm font-semibold">
            {job.query} · {job.city}
          </p>
        </div>
        <button
          type="button"
          aria-label="Закрити віджет"
          className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-blue-100 hover:bg-white/10 hover:text-white"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between gap-3">
          <StatusBadge status={job.status} />
          <span className="text-xs text-slate-500">
            {job.matchedCount} / {job.limit} лідів
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-blue-600 transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-slate-50 p-2">
            <p className="text-lg font-semibold">{job.foundCount}</p>
            <p className="text-[11px] text-slate-500">Знайдено</p>
          </div>
          <div className="rounded-lg bg-slate-50 p-2">
            <p className="text-lg font-semibold">{job.processedCount}</p>
            <p className="text-[11px] text-slate-500">Оброблено</p>
          </div>
          <div className="rounded-lg bg-slate-50 p-2">
            <p className="text-lg font-semibold">{job.errorCount}</p>
            <p className="text-[11px] text-slate-500">Помилки</p>
          </div>
        </div>
        <a
          className="mt-3 block text-center text-xs font-medium text-blue-600 hover:underline"
          href="#/search"
        >
          Відкрити керування пошуком
        </a>
      </div>
    </div>
  );
}
