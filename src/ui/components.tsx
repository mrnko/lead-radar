import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative grid size-9 place-items-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-950/20">
        <span className="absolute size-5 rounded-full border border-white/80" />
        <span className="size-1.5 rounded-full bg-white" />
        <span className="absolute right-1 top-1 h-2 w-px rotate-45 bg-white" />
      </div>
      {!compact && <span className="text-lg font-semibold tracking-tight">LeadRadar</span>}
    </div>
  );
}

export function Button({
  tone = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'primary' | 'secondary' | 'danger' | 'ghost';
}) {
  const tones = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700 disabled:bg-blue-300',
    secondary: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
    danger: 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100',
    ghost: 'text-slate-600 hover:bg-slate-100',
  };
  return (
    <button
      className={`inline-flex min-h-10 items-center justify-center rounded-xl px-4 text-sm font-medium transition disabled:cursor-not-allowed ${tones[tone]} ${className}`}
      {...props}
    />
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {children}
    </section>
  );
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-slate-700">
      <span>{label}</span>
      {children}
      {error && <span className="text-xs font-normal text-red-600">{error}</span>}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 ${props.className ?? ''}`}
    />
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 ${props.className ?? ''}`}
    />
  );
}

const statusLabels = {
  draft: 'Чернетка',
  starting: 'Запуск',
  running: 'Виконується',
  paused: 'На паузі',
  completed: 'Завершено',
  stopped: 'Зупинено',
  failed: 'Помилка',
};

export function StatusBadge({ status }: { status: keyof typeof statusLabels }) {
  const colors = {
    draft: 'bg-slate-100 text-slate-600',
    starting: 'bg-blue-50 text-blue-700',
    running: 'bg-blue-50 text-blue-700',
    paused: 'bg-amber-50 text-amber-700',
    completed: 'bg-emerald-50 text-emerald-700',
    stopped: 'bg-slate-100 text-slate-600',
    failed: 'bg-red-50 text-red-700',
  };
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${colors[status]}`}>
      {statusLabels[status]}
    </span>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="grid min-h-44 place-items-center p-8 text-center">
      <div>
        <div className="mx-auto mb-3 grid size-11 place-items-center rounded-full bg-blue-50 text-xl text-blue-600">
          ◎
        </div>
        <p className="font-medium text-slate-800">{title}</p>
        <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      </div>
    </div>
  );
}
