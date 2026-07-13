import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { searchQuerySuggestions } from '../data/searchQueries';
import { ukraineCities } from '../data/ukraineCities';
import {
  defaultSearchInput,
  searchInputSchema,
  type Preset,
  type SearchInput,
  type SearchJob,
} from '../domain/schemas';
import { Button, Card, Field, Input, Select, StatusBadge } from './components';
import { AutocompleteInput } from './AutocompleteInput';
import { useAppStore } from './store';

function nullableNumber(value: unknown): number | null {
  return value === '' || value === null || value === undefined ? null : Number(value);
}

function splitList(value: unknown): string[] {
  if (Array.isArray(value)) return value;
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function ProgressCard({ job, compact }: { job: SearchJob; compact: boolean }) {
  const { pause, resume, stop, openApp } = useAppStore();
  const percent = Math.min(100, Math.round((job.matchedCount / job.limit) * 100));
  const counters = [
    ['Знайдено', job.foundCount],
    ['Оброблено', job.processedCount],
    ['Підходить', job.matchedCount],
    ['Дублікати', job.duplicateCount],
    ['Помилки', job.errorCount],
  ];

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">Поточне завдання</h2>
            <StatusBadge status={job.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {job.query} · {job.city}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {job.status === 'running' || job.status === 'starting' ? (
            <Button tone="secondary" onClick={() => void pause(job.id)}>
              Пауза
            </Button>
          ) : null}
          {job.status === 'paused' ? (
            <Button onClick={() => void resume(job.id)}>Продовжити</Button>
          ) : null}
          {['draft', 'starting', 'running', 'paused'].includes(job.status) ? (
            <Button tone="danger" onClick={() => void stop(job.id)}>
              Зупинити
            </Button>
          ) : null}
        </div>
      </div>
      <div className="p-5">
        <div
          className={`grid gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 ${compact ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-5'}`}
        >
          {counters.map(([label, value]) => (
            <div key={label} className="bg-white p-3">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="mt-1 text-xl font-semibold">{value}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-blue-600 transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between text-xs text-slate-500">
          <span>Прогрес за відповідними лідами</span>
          <span>
            {job.matchedCount} / {job.limit}
          </span>
        </div>
        {job.failureCode && (
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            Потрібна увага: {job.failureCode}
          </p>
        )}
        {compact && (
          <Button tone="ghost" className="mt-3 w-full" onClick={() => void openApp('/leads')}>
            Відкрити ліди на весь екран
          </Button>
        )}
      </div>
    </Card>
  );
}

export function SearchPage({ compact = false }: { compact?: boolean }) {
  const { activeJob, jobs, presets, error, start, savePreset, deletePreset } = useAppStore();
  const [presetName, setPresetName] = useState('');
  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<SearchInput>({
    resolver: zodResolver(searchInputSchema),
    defaultValues: defaultSearchInput,
  });

  const saveCurrentPreset = async () => {
    const parsed = searchInputSchema.safeParse(getValues());
    if (!parsed.success || !presetName.trim()) return;
    const timestamp = new Date().toISOString();
    const preset: Preset = {
      id: crypto.randomUUID(),
      name: presetName.trim(),
      ...parsed.data,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await savePreset(preset);
    setPresetName('');
  };

  const displayJob = activeJob ?? jobs[0] ?? null;
  const hasActiveJob = activeJob !== null;
  const gridClass = compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3';

  return (
    <div className="grid gap-5">
      <Card className="p-5 md:p-6">
        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">
            Google Maps
          </p>
          <h1 className={`${compact ? 'text-xl' : 'text-3xl'} mt-1 font-semibold tracking-tight`}>
            Новий пошук
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Зберіть публічні картки організацій у локальну базу.
          </p>
        </div>

        <form className="grid gap-5" onSubmit={handleSubmit((input) => start(input))}>
          <div className={`grid gap-4 ${gridClass}`}>
            <Field label="Запит" error={errors.query?.message}>
              <Controller
                name="query"
                control={control}
                render={({ field }) => (
                  <AutocompleteInput
                    name={field.name}
                    value={field.value}
                    options={searchQuerySuggestions}
                    placeholder="Наприклад, стоматології"
                    inputRef={field.ref}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
            </Field>
            <Field label="Місто" error={errors.city?.message}>
              <Controller
                name="city"
                control={control}
                render={({ field }) => (
                  <AutocompleteInput
                    name={field.name}
                    value={field.value}
                    options={ukraineCities}
                    placeholder="Введіть або виберіть місто"
                    inputRef={field.ref}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
            </Field>
            <Field label="Ліміт" error={errors.limit?.message}>
              <Input
                type="number"
                min={1}
                max={500}
                {...register('limit', { valueAsNumber: true })}
              />
            </Field>
          </div>

          <details className="rounded-xl border border-slate-200 p-4" open={!compact}>
            <summary className="cursor-pointer text-sm font-semibold text-slate-800">
              Фільтри
            </summary>
            <div className="mt-4 grid gap-4">
              <div
                className={`grid gap-4 ${compact ? 'grid-cols-1' : 'md:grid-cols-2 lg:grid-cols-4'}`}
              >
                <Field label="Сайт">
                  <Select {...register('filters.website')}>
                    <option value="any">Будь-який</option>
                    <option value="present">Є</option>
                    <option value="absent">Немає</option>
                  </Select>
                </Field>
                <Field label="Телефон">
                  <Select {...register('filters.phone')}>
                    <option value="any">Будь-який</option>
                    <option value="present">Є</option>
                    <option value="absent">Немає</option>
                  </Select>
                </Field>
                <Field label="Рейтинг від" error={errors.filters?.ratingMin?.message}>
                  <Input
                    type="number"
                    min={0}
                    max={5}
                    step="0.1"
                    placeholder="0"
                    {...register('filters.ratingMin', { setValueAs: nullableNumber })}
                  />
                </Field>
                <Field label="Рейтинг до" error={errors.filters?.ratingMax?.message}>
                  <Input
                    type="number"
                    min={0}
                    max={5}
                    step="0.1"
                    placeholder="5"
                    {...register('filters.ratingMax', { setValueAs: nullableNumber })}
                  />
                </Field>
                <Field label="Відгуки від" error={errors.filters?.reviewsMin?.message}>
                  <Input
                    type="number"
                    min={0}
                    placeholder="0"
                    {...register('filters.reviewsMin', { setValueAs: nullableNumber })}
                  />
                </Field>
                <Field label="Відгуки до" error={errors.filters?.reviewsMax?.message}>
                  <Input
                    type="number"
                    min={0}
                    placeholder="Без обмежень"
                    {...register('filters.reviewsMax', { setValueAs: nullableNumber })}
                  />
                </Field>
              </div>
              <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'md:grid-cols-3'}`}>
                <Field label="Включені категорії">
                  <Input
                    placeholder="клініка, стоматологія"
                    {...register('filters.includedCategories', { setValueAs: splitList })}
                  />
                </Field>
                <Field label="Виключені категорії">
                  <Input
                    placeholder="аптека, лабораторія"
                    {...register('filters.excludedCategories', { setValueAs: splitList })}
                  />
                </Field>
                <Field label="Виключені слова">
                  <Input
                    placeholder="філія, зачинено"
                    {...register('filters.excludedWords', { setValueAs: splitList })}
                  />
                </Field>
              </div>
              <div className="flex flex-wrap gap-5 text-sm text-slate-700">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-4 accent-blue-600"
                    {...register('filters.excludeClosed')}
                  />{' '}
                  Виключати зачинені компанії
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-4 accent-blue-600"
                    {...register('filters.excludePreviouslyCollected')}
                  />{' '}
                  Виключати зібрані раніше
                </label>
              </div>
            </div>
          </details>

          {presets.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => (
                <span
                  key={preset.id}
                  className="inline-flex overflow-hidden rounded-full border border-slate-200 bg-slate-50 text-xs"
                >
                  <button
                    type="button"
                    className="px-3 py-2 hover:bg-blue-50"
                    onClick={() => reset(preset)}
                  >
                    {preset.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Видалити пресет ${preset.name}`}
                    className="border-l border-slate-200 px-2 text-slate-400 hover:text-red-600"
                    onClick={() => void deletePreset(preset.id)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-1 gap-2">
              <Input
                className="max-w-xs"
                value={presetName}
                onChange={(event) => setPresetName(event.target.value)}
                placeholder="Назва пресету"
              />
              <Button
                type="button"
                tone="secondary"
                disabled={!presetName.trim()}
                onClick={() => void saveCurrentPreset()}
              >
                Зберегти
              </Button>
            </div>
            <Button
              type="submit"
              disabled={isSubmitting || hasActiveJob}
              className={compact ? 'w-full sm:w-auto' : ''}
            >
              {hasActiveJob ? 'Спочатку завершіть завдання' : 'Почати збір'}
            </Button>
          </div>
          {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </form>
      </Card>

      {displayJob && <ProgressCard job={displayJob} compact={compact} />}
    </div>
  );
}
