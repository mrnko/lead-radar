import { useMemo, useState } from 'react';

import { leadsToCsv } from '../domain/csv';
import type { Lead } from '../domain/schemas';
import { normalizeText } from '../domain/normalization';
import { Button, Card, EmptyState, Input, StatusBadge } from './components';
import { useAppStore } from './store';

function formatDate(value: string | null): string {
  return value ? new Intl.DateTimeFormat('ru', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—';
}

function downloadCsv(leads: Lead[]): void {
  const blob = new Blob([leadsToCsv(leads)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `localscout-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function LeadsPage() {
  const leads = useAppStore((state) => state.leads);
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const needle = normalizeText(query);
    if (!needle) return leads;
    return leads.filter((lead) =>
      normalizeText([lead.name, lead.category, lead.address, lead.phone, lead.website].filter(Boolean).join(' ')).includes(needle),
    );
  }, [leads, query]);

  return (
    <div className="grid gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Локальная база</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">Лиды</h1><p className="mt-1 text-sm text-slate-500">Компании, прошедшие фильтры поиска.</p></div>
        <Button disabled={leads.length === 0} onClick={() => downloadCsv(filtered)}>Экспортировать CSV</Button>
      </div>
      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 p-4"><Input className="max-w-md" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по названию, адресу или контакту" /></div>
        {filtered.length === 0 ? <EmptyState title="Лидов пока нет" description="Запустите поиск или измените строку фильтрации." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Компания</th><th className="px-4 py-3">Рейтинг</th><th className="px-4 py-3">Адрес</th><th className="px-4 py-3">Телефон</th><th className="px-4 py-3">Сайт</th><th className="px-4 py-3">Собрано</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((lead) => <tr key={lead.id} className="hover:bg-slate-50/70"><td className="px-4 py-3"><a className="font-medium text-slate-900 hover:text-blue-600" href={lead.mapsUrl} target="_blank" rel="noreferrer">{lead.name}</a><p className="mt-0.5 text-xs text-slate-500">{lead.category ?? 'Категория не определена'}</p></td><td className="px-4 py-3">{lead.rating ?? '—'} <span className="text-xs text-slate-400">({lead.reviewCount ?? '—'})</span></td><td className="max-w-64 px-4 py-3 text-slate-600">{lead.address ?? '—'}</td><td className="px-4 py-3">{lead.phone ?? '—'}</td><td className="px-4 py-3">{lead.website ? <a className="text-blue-600 hover:underline" href={lead.website} target="_blank" rel="noreferrer">Открыть</a> : '—'}</td><td className="px-4 py-3 text-slate-500">{formatDate(lead.collectedAt)}</td></tr>)}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export function HistoryPage() {
  const jobs = useAppStore((state) => state.jobs);
  return (
    <div className="grid gap-5">
      <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Задачи</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">История</h1><p className="mt-1 text-sm text-slate-500">Все локально сохранённые поиски и их результаты.</p></div>
      <Card className="overflow-hidden">
        {jobs.length === 0 ? <EmptyState title="История пуста" description="После первого запуска здесь появится задача поиска." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Поиск</th><th className="px-4 py-3">Статус</th><th className="px-4 py-3">Прогресс</th><th className="px-4 py-3">Ошибки</th><th className="px-4 py-3">Создана</th></tr></thead><tbody className="divide-y divide-slate-100">{jobs.map((job) => <tr key={job.id}><td className="px-4 py-3"><p className="font-medium">{job.query}</p><p className="text-xs text-slate-500">{job.city} · лимит {job.limit}</p></td><td className="px-4 py-3"><StatusBadge status={job.status} /></td><td className="px-4 py-3"><span className="font-medium">{job.matchedCount}</span> подходит · {job.processedCount} обработано<p className="text-xs text-slate-400">{job.duplicateCount} дубликатов</p></td><td className="px-4 py-3">{job.errorCount}{job.failureCode && <p className="text-xs text-amber-700">{job.failureCode}</p>}</td><td className="px-4 py-3 text-slate-500">{formatDate(job.createdAt)}</td></tr>)}</tbody></table></div>
        )}
      </Card>
    </div>
  );
}

export function SettingsPage() {
  const { settings, setSetting, clearData } = useAppStore();
  const diagnosticMode = settings.find((setting) => setting.key === 'diagnosticMode')?.value === true;
  const updateDiagnosticMode = (value: boolean) => setSetting({ key: 'diagnosticMode', value, updatedAt: new Date().toISOString() });
  const confirmClear = async () => {
    if (window.confirm('Удалить все задачи, лиды, пресеты и настройки LocalScout?')) await clearData();
  };
  return (
    <div className="grid max-w-3xl gap-5">
      <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Параметры</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">Настройки</h1></div>
      <Card className="divide-y divide-slate-100">
        <div className="flex items-center justify-between gap-5 p-5"><div><h2 className="font-semibold">Диагностический режим</h2><p className="mt-1 text-sm text-slate-500">Показывает состояние DOM-парсера и типизированные ошибки. HTML не сохраняется.</p></div><label className="relative inline-flex cursor-pointer items-center"><input className="peer sr-only" type="checkbox" checked={diagnosticMode} onChange={(event) => void updateDiagnosticMode(event.target.checked)} /><span className="h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-blue-600 after:absolute after:left-1 after:top-1 after:size-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5" /></label></div>
        <div className="flex items-center justify-between gap-5 p-5"><div><h2 className="font-semibold">Локальные данные</h2><p className="mt-1 text-sm text-slate-500">Безвозвратно удалить IndexedDB расширения.</p></div><Button tone="danger" onClick={() => void confirmClear()}>Удалить всё</Button></div>
      </Card>
      <Card className="p-5"><h2 className="font-semibold">О приватности</h2><p className="mt-2 text-sm leading-6 text-slate-600">Данные не покидают профиль Chrome. LocalScout не собирает отзывы и профили пользователей, не использует телеметрию и не обходит ограничения Google.</p></Card>
    </div>
  );
}

export function DiagnosticsPage() {
  const diagnostics = useAppStore((state) => state.diagnostics);
  return (
    <div className="grid gap-5">
      <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Состояние адаптера</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">Диагностика</h1><p className="mt-1 text-sm text-slate-500">Технические данные без сохранения DOM страницы.</p></div>
      {diagnostics.length === 0 ? <Card><EmptyState title="Диагностика пока пуста" description="Состояние появится после запуска обработки Google Maps." /></Card> : diagnostics.map((item) => (
        <Card key={item.id} className="p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold">Parser {item.parserVersion}</p><p className="mt-1 max-w-2xl break-all text-xs text-slate-500">{item.currentUrl}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.lastError ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{item.lastError ? 'Есть ошибка' : 'Готов'}</span></div><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[['Лента', item.feedDetected ? 'Найдена' : 'Не найдена'], ['Карточка', item.detailsPanelDetected ? 'Найдена' : 'Не найдена'], ['Последний успех', formatDate(item.lastSuccessfulParse)], ['Неизвестные карточки', item.unknownCardCount]].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-medium">{value}</p></div>)}</div>{item.lastError && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800"><strong>{item.lastError.code}</strong>: {item.lastError.message}<span className="ml-2 text-xs">{item.lastError.recoverable ? 'можно повторить' : 'нужно действие пользователя'}</span></div>}</Card>
      ))}
    </div>
  );
}
