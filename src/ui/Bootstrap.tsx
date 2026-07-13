export function Bootstrap({ surface }: { surface: 'sidepanel' | 'app' }) {
  return (
    <main className="min-h-screen bg-slate-50 p-5 text-slate-900">
      <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">LocalScout</p>
        <h1 className="mt-2 text-2xl font-semibold">
          {surface === 'sidepanel' ? 'Новый поиск' : 'Локальная база компаний'}
        </h1>
        <p className="mt-2 text-sm text-slate-500">Инициализация расширения завершена.</p>
      </div>
    </main>
  );
}
