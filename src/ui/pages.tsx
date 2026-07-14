import { useMemo, useState } from 'react';

import { leadsToCsv, savedLeadsToCsv } from '../domain/csv';
import type { Lead, SavedLead, SavedLeadStatus } from '../domain/schemas';
import { normalizeText } from '../domain/normalization';
import { releaseNotes } from '../data/releases';
import { Button, Card, EmptyState, Input, Select, StatusBadge } from './components';
import { useAppStore } from './store';

function formatDate(value: string | null): string {
  return value
    ? new Intl.DateTimeFormat('uk-UA', { dateStyle: 'short', timeStyle: 'short' }).format(
        new Date(value),
      )
    : '—';
}

function downloadCsv(leads: Lead[], name = 'leads'): void {
  const csv = name === 'saved-leads' ? savedLeadsToCsv(leads as SavedLead[]) : leadsToCsv(leads);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `leadradar-${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function LeadsPage() {
  const { leads, savedLeads, clearLeads, saveLead } = useAppStore();
  const [query, setQuery] = useState('');
  const confirmClear = async () => {
    if (window.confirm('Видалити весь список лідів? Цю дію неможливо скасувати.')) {
      await clearLeads();
      setQuery('');
    }
  };
  const savedLeadIds = useMemo(() => new Set(savedLeads.map((lead) => lead.id)), [savedLeads]);
  const filtered = useMemo(() => {
    const needle = normalizeText(query);
    return leads.filter(
      (lead) =>
        !savedLeadIds.has(lead.id) &&
        (!needle ||
          normalizeText(
            [lead.name, lead.category, lead.address, lead.phone, lead.website]
              .filter(Boolean)
              .join(' '),
          ).includes(needle)),
    );
  }, [leads, query, savedLeadIds]);

  return (
    <div className="grid gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">
            Локальна база
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Ліди</h1>
          <p className="mt-1 text-sm text-slate-500">Компанії, що пройшли фільтри пошуку.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={filtered.length === 0} onClick={() => downloadCsv(filtered)}>
            Експортувати CSV
          </Button>
          <Button tone="danger" disabled={leads.length === 0} onClick={() => void confirmClear()}>
            Очистити список
          </Button>
        </div>
      </div>
      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 p-4">
          <Input
            className="max-w-md"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Пошук за назвою, адресою або контактом"
          />
        </div>
        {filtered.length === 0 ? (
          <EmptyState
            title={
              query
                ? 'Нічого не знайдено'
                : leads.length > 0
                  ? 'Усі ліди збережено'
                  : 'Лідів поки немає'
            }
            description={
              query
                ? 'Змініть рядок пошуку.'
                : leads.length > 0
                  ? 'Вони доступні в розділі «Збережені ліди».'
                  : 'Запустіть пошук, щоб зібрати нові ліди.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Компанія</th>
                  <th className="px-4 py-3">Рейтинг</th>
                  <th className="px-4 py-3">Адреса</th>
                  <th className="px-4 py-3">Телефон</th>
                  <th className="px-4 py-3">Сайт</th>
                  <th className="px-4 py-3">Зібрано</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((lead) => (
                  <tr key={lead.id} className="group hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-2">
                        <button
                          className="-ml-1 grid size-7 shrink-0 place-items-center rounded-lg text-lg text-slate-300 opacity-0 transition hover:bg-amber-50 focus:opacity-100 group-hover:opacity-100"
                          type="button"
                          aria-label={`Зберегти ${lead.name}`}
                          title="Перенести до збережених"
                          onClick={() => void saveLead(lead)}
                        >
                          ☆
                        </button>
                        <div>
                          <a
                            className="font-medium text-slate-900 hover:text-blue-600"
                            href={lead.mapsUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {lead.name}
                          </a>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {lead.category ?? 'Категорію не визначено'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {lead.rating ?? '—'}{' '}
                      <span className="text-xs text-slate-400">({lead.reviewCount ?? '—'})</span>
                    </td>
                    <td className="max-w-64 px-4 py-3 text-slate-600">
                      {lead.address ? (
                        <a
                          className="text-blue-600 hover:underline"
                          href={lead.mapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          title="Відкрити адресу в Google Maps"
                        >
                          {lead.address}
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3">{lead.phone ?? '—'}</td>
                    <td className="px-4 py-3">
                      {lead.website ? (
                        <a
                          className="text-blue-600 hover:underline"
                          href={lead.website}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Відкрити
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(lead.collectedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

const savedStatusOptions: { value: SavedLeadStatus; label: string }[] = [
  { value: 'pending', label: 'В очікуванні' },
  { value: 'processed', label: 'Опрацьовано' },
  { value: 'rejected', label: 'Не підходить' },
];

const savedRowColors: Record<SavedLeadStatus, string> = {
  pending: 'bg-amber-50/40 hover:bg-amber-50/70',
  processed: 'bg-emerald-50/60 hover:bg-emerald-50',
  rejected: 'bg-red-50/60 hover:bg-red-50',
};

export function SavedLeadsPage() {
  const { savedLeads, deleteSavedLead, setSavedLeadStatus, clearSavedLeads } = useAppStore();
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const needle = normalizeText(query);
    if (!needle) return savedLeads;
    return savedLeads.filter((lead) =>
      normalizeText(
        [lead.name, lead.category, lead.address, lead.phone, lead.website]
          .filter(Boolean)
          .join(' '),
      ).includes(needle),
    );
  }, [query, savedLeads]);

  const confirmClear = async () => {
    if (window.confirm('Видалити всі збережені ліди? Цю дію неможливо скасувати.')) {
      await clearSavedLeads();
      setQuery('');
    }
  };

  return (
    <div className="grid gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">
            Обрані компанії
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Збережені ліди</h1>
          <p className="mt-1 text-sm text-slate-500">
            Ліди для подальшого опрацювання та експорту.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={filtered.length === 0}
            onClick={() => downloadCsv(filtered, 'saved-leads')}
          >
            Експортувати CSV
          </Button>
          <Button
            tone="danger"
            disabled={savedLeads.length === 0}
            onClick={() => void confirmClear()}
          >
            Очистити список
          </Button>
        </div>
      </div>
      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 p-4">
          <Input
            className="max-w-md"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Пошук у збережених лідах"
          />
        </div>
        {filtered.length === 0 ? (
          <EmptyState
            title={savedLeads.length === 0 ? 'Збережених лідів поки немає' : 'Нічого не знайдено'}
            description={
              savedLeads.length === 0
                ? 'Наведіть на лід у загальному списку та натисніть зірочку.'
                : 'Змініть рядок пошуку.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1060px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Компанія</th>
                  <th className="px-4 py-3">Контакти</th>
                  <th className="px-4 py-3">Адреса</th>
                  <th className="px-4 py-3">Статус</th>
                  <th className="px-4 py-3">Збережено</th>
                  <th className="px-4 py-3 text-right">Дія</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((lead) => (
                  <tr key={lead.id} className={`transition ${savedRowColors[lead.status]}`}>
                    <td className="px-4 py-3">
                      <a
                        className="font-medium text-slate-900 hover:text-blue-600"
                        href={lead.mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {lead.name}
                      </a>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {lead.category ?? 'Категорію не визначено'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p>{lead.phone ?? '—'}</p>
                      {lead.website && (
                        <a
                          className="text-xs text-blue-600 hover:underline"
                          href={lead.website}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Відкрити сайт
                        </a>
                      )}
                    </td>
                    <td className="max-w-64 px-4 py-3 text-slate-600">{lead.address ?? '—'}</td>
                    <td className="px-4 py-3">
                      <Select
                        className="min-h-9 min-w-40 bg-white/80 py-1"
                        aria-label={`Статус ${lead.name}`}
                        value={lead.status}
                        onChange={(event) =>
                          void setSavedLeadStatus(lead.id, event.target.value as SavedLeadStatus)
                        }
                      >
                        {savedStatusOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(lead.savedAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
                        type="button"
                        onClick={() => void deleteSavedLead(lead.id)}
                      >
                        Видалити
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export function HistoryPage() {
  const { jobs, activeJob, clearHistory } = useAppStore();
  const confirmClear = async () => {
    if (window.confirm('Видалити всю історію пошуку? Збережені ліди залишаться.')) {
      await clearHistory();
    }
  };
  return (
    <div className="grid gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">
            Завдання
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Історія</h1>
          <p className="mt-1 text-sm text-slate-500">
            Усі локально збережені пошуки та їхні результати.
          </p>
        </div>
        <Button
          tone="danger"
          disabled={jobs.length === 0 || activeJob !== null}
          title={activeJob ? 'Спочатку зупиніть поточне завдання' : undefined}
          onClick={() => void confirmClear()}
        >
          Очистити історію
        </Button>
      </div>
      <Card className="overflow-hidden">
        {jobs.length === 0 ? (
          <EmptyState
            title="Історія порожня"
            description="Після першого запуску тут з’явиться завдання пошуку."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Пошук</th>
                  <th className="px-4 py-3">Статус</th>
                  <th className="px-4 py-3">Прогрес</th>
                  <th className="px-4 py-3">Помилки</th>
                  <th className="px-4 py-3">Створено</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{job.query}</p>
                      <p className="text-xs text-slate-500">
                        {job.city} · ліміт {job.limit}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={job.status} />
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium">{job.matchedCount}</span> підходить ·{' '}
                      {job.processedCount} оброблено
                      <p className="text-xs text-slate-400">{job.duplicateCount} дублікатів</p>
                    </td>
                    <td className="px-4 py-3">
                      {job.errorCount}
                      {job.failureCode && (
                        <p className="text-xs text-amber-700">{job.failureCode}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(job.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export function SettingsPage() {
  const { settings, setSetting, clearData } = useAppStore();
  const diagnosticMode =
    settings.find((setting) => setting.key === 'diagnosticMode')?.value === true;
  const updateDiagnosticMode = (value: boolean) =>
    setSetting({ key: 'diagnosticMode', value, updatedAt: new Date().toISOString() });
  const confirmClear = async () => {
    if (window.confirm('Видалити всі завдання, ліди, пресети й налаштування LeadRadar?'))
      await clearData();
  };
  return (
    <div className="grid max-w-3xl gap-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Параметри</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Налаштування</h1>
      </div>
      <Card className="divide-y divide-slate-100">
        <div className="flex items-center justify-between gap-5 p-5">
          <div>
            <h2 className="font-semibold">Діагностичний режим</h2>
            <p className="mt-1 text-sm text-slate-500">
              Показує стан DOM-парсера й типізовані помилки. HTML не зберігається.
            </p>
          </div>
          <label className="relative inline-flex cursor-pointer items-center">
            <input
              className="peer sr-only"
              type="checkbox"
              checked={diagnosticMode}
              onChange={(event) => void updateDiagnosticMode(event.target.checked)}
            />
            <span className="h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-blue-600 after:absolute after:left-1 after:top-1 after:size-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5" />
          </label>
        </div>
        <div className="flex items-center justify-between gap-5 p-5">
          <div>
            <h2 className="font-semibold">Локальні дані</h2>
            <p className="mt-1 text-sm text-slate-500">
              Безповоротно видалити IndexedDB розширення.
            </p>
          </div>
          <Button tone="danger" onClick={() => void confirmClear()}>
            Видалити все
          </Button>
        </div>
      </Card>
      <Card className="p-5">
        <h2 className="font-semibold">Про приватність</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Дані не залишають профіль Chrome. LeadRadar не збирає відгуки та профілі користувачів, не
          використовує телеметрію й не обходить обмеження Google.
        </p>
      </Card>
    </div>
  );
}

export function DiagnosticsPage() {
  const diagnostics = useAppStore((state) => state.diagnostics);
  return (
    <div className="grid gap-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">
          Стан адаптера
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Діагностика</h1>
        <p className="mt-1 text-sm text-slate-500">Технічні дані без збереження DOM сторінки.</p>
      </div>
      {diagnostics.length === 0 ? (
        <Card>
          <EmptyState
            title="Діагностика поки порожня"
            description="Стан з’явиться після запуску обробки Google Maps."
          />
        </Card>
      ) : (
        diagnostics.map((item) => (
          <Card key={item.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">Парсер {item.parserVersion}</p>
                <p className="mt-1 max-w-2xl break-all text-xs text-slate-500">{item.currentUrl}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.lastError ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}
              >
                {item.lastError ? 'Є помилка' : 'Готово'}
              </span>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Стрічка', item.feedDetected ? 'Знайдено' : 'Не знайдено'],
                ['Картка', item.detailsPanelDetected ? 'Знайдено' : 'Не знайдено'],
                ['Останній успіх', formatDate(item.lastSuccessfulParse)],
                ['Невідомі картки', item.unknownCardCount],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="mt-1 text-sm font-medium">{value}</p>
                </div>
              ))}
            </div>
            {item.lastError && (
              <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
                <strong>{item.lastError.code}</strong>: {item.lastError.message}
                <span className="text-xs">
                  {' '}
                  · {item.lastError.recoverable ? 'можна повторити' : 'потрібна дія користувача'}
                </span>
              </div>
            )}
          </Card>
        ))
      )}
    </div>
  );
}

export function ChangelogPage() {
  return (
    <div className="grid max-w-3xl gap-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">LeadRadar</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Що нового</h1>
        <p className="mt-1 text-sm text-slate-500">Історія змін розширення.</p>
      </div>
      {releaseNotes.map((release, index) => (
        <Card key={release.version} className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold">Версія {release.version}</h2>
              {index === 0 && (
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                  Поточна
                </span>
              )}
            </div>
            <time className="text-xs text-slate-500" dateTime={release.date}>
              {new Intl.DateTimeFormat('uk-UA', { dateStyle: 'long' }).format(
                new Date(`${release.date}T12:00:00Z`),
              )}
            </time>
          </div>
          <p className="mt-2 text-sm font-medium text-slate-700">{release.title}</p>
          <ul className="mt-3 grid gap-2 text-sm leading-6 text-slate-600">
            {release.changes.map((change) => (
              <li key={change} className="flex gap-2">
                <span className="text-blue-500">•</span>
                <span>{change}</span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
