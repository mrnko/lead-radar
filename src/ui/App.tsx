import { useEffect, useState } from 'react';

import { Button, Logo } from './components';
import { ActiveJobWidget } from './ActiveJobWidget';
import {
  ChangelogPage,
  DiagnosticsPage,
  HistoryPage,
  LeadsPage,
  SavedLeadsPage,
  SettingsPage,
} from './pages';
import { SearchPage } from './SearchPage';
import { useAppStore } from './store';

type Route =
  '/search' | '/leads' | '/saved-leads' | '/history' | '/settings' | '/diagnostics' | '/changelog';

const navigationRoutes: { route: Route; label: string; icon: string }[] = [
  { route: '/search', label: 'Новий пошук', icon: '▷' },
  { route: '/leads', label: 'Ліди', icon: '♙' },
  { route: '/saved-leads', label: 'Збережені ліди', icon: '★' },
  { route: '/history', label: 'Історія', icon: '◷' },
  { route: '/settings', label: 'Налаштування', icon: '⌁' },
  { route: '/diagnostics', label: 'Діагностика', icon: '◇' },
];

const pageTitles: Record<Route, string> = {
  '/search': 'Новий пошук',
  '/leads': 'Ліди',
  '/saved-leads': 'Збережені ліди',
  '/history': 'Історія',
  '/settings': 'Налаштування',
  '/diagnostics': 'Діагностика',
  '/changelog': 'Що нового',
};

function extensionVersion(): string {
  return typeof chrome !== 'undefined' && chrome.runtime?.getManifest
    ? chrome.runtime.getManifest().version
    : '0.3.1';
}

function currentRoute(): Route {
  const value = window.location.hash.replace(/^#/u, '') as Route;
  return value in pageTitles ? value : '/search';
}

function useRuntimePolling() {
  const refresh = useAppStore((state) => state.refresh);
  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 1_500);
    return () => window.clearInterval(interval);
  }, [refresh]);
}

function RoutePage({ route }: { route: Route }) {
  if (route === '/leads') return <LeadsPage />;
  if (route === '/saved-leads') return <SavedLeadsPage />;
  if (route === '/history') return <HistoryPage />;
  if (route === '/settings') return <SettingsPage />;
  if (route === '/diagnostics') return <DiagnosticsPage />;
  if (route === '/changelog') return <ChangelogPage />;
  return <SearchPage />;
}

function AppFooter({ compact = false }: { compact?: boolean }) {
  const openApp = useAppStore((state) => state.openApp);
  return (
    <footer
      className={`border-t border-slate-200 text-xs text-slate-500 ${compact ? 'px-4 py-3' : 'px-5 py-4 lg:px-8'}`}
    >
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 md:justify-between">
        <span>© 2026 LeadRadar</span>
        <span className="flex items-center gap-3">
          Версія {extensionVersion()}
          {compact ? (
            <button
              className="text-blue-600 hover:underline"
              type="button"
              onClick={() => void openApp('/changelog')}
            >
              Що нового
            </button>
          ) : (
            <a className="text-blue-600 hover:underline" href="#/changelog">
              Що нового
            </a>
          )}
        </span>
      </div>
    </footer>
  );
}

function FullApp() {
  const [route, setRoute] = useState<Route>(currentRoute);
  const [closedWidgetJobId, setClosedWidgetJobId] = useState<string | null>(null);
  const { settings, loading, error, activeJob } = useAppStore();
  const diagnosticMode =
    settings.find((setting) => setting.key === 'diagnosticMode')?.value === true;

  useEffect(() => {
    const updateRoute = () => setRoute(currentRoute());
    window.addEventListener('hashchange', updateRoute);
    return () => window.removeEventListener('hashchange', updateRoute);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 md:grid md:grid-cols-[230px_1fr]">
      <aside className="bg-[#102348] p-4 text-white md:sticky md:top-0 md:flex md:h-screen md:flex-col">
        <div className="px-2 py-3">
          <Logo />
        </div>
        <nav className="mt-3 flex gap-2 overflow-x-auto md:grid">
          {navigationRoutes.map((item) => (
            <a
              key={item.route}
              href={`#${item.route}`}
              className={`flex min-w-max items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${route === item.route ? 'bg-blue-600 text-white shadow-lg shadow-blue-950/20' : 'text-blue-100/80 hover:bg-white/10 hover:text-white'}`}
            >
              <span className="w-5 text-center text-lg">{item.icon}</span>
              {item.label}
            </a>
          ))}
        </nav>
        <div className="mt-5 hidden rounded-xl border border-white/15 p-3 text-xs leading-5 text-blue-100/70 md:mt-auto md:block">
          <strong className="block text-white">Локальні дані</strong>Збір і база зберігаються лише в
          цьому профілі Chrome.
        </div>
      </aside>
      <main className="flex min-w-0 flex-col md:min-h-screen">
        <header className="flex min-h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur lg:px-8">
          <p className="text-sm font-medium text-slate-700">{pageTitles[route]}</p>
          {diagnosticMode && (
            <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
              Діагностику ввімкнено
            </span>
          )}
        </header>
        <div className="flex-1 p-4 md:p-6 lg:p-8">
          {loading ? (
            <div className="grid min-h-64 place-items-center text-sm text-slate-500">
              Завантаження локальної бази…
            </div>
          ) : (
            <RoutePage route={route} />
          )}
          {error && route !== '/search' && (
            <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>
          )}
        </div>
        <AppFooter />
      </main>
      {route !== '/search' &&
        activeJob &&
        ['starting', 'running'].includes(activeJob.status) &&
        closedWidgetJobId !== activeJob.id && (
          <ActiveJobWidget job={activeJob} onClose={() => setClosedWidgetJobId(activeJob.id)} />
        )}
    </div>
  );
}

function SidePanel() {
  const { loading, openApp, settings } = useAppStore();
  const diagnosticMode =
    settings.find((setting) => setting.key === 'diagnosticMode')?.value === true;
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 flex min-h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur">
        <Logo />
        <Button
          tone="ghost"
          className="px-3"
          title="Відкрити на весь екран"
          onClick={() => void openApp('/search')}
        >
          ↗
        </Button>
      </header>
      {diagnosticMode && (
        <div className="border-b border-amber-100 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800">
          Діагностику ввімкнено
        </div>
      )}
      <main className="flex-1 p-3">
        {loading ? (
          <div className="grid min-h-52 place-items-center text-sm text-slate-500">
            Завантаження…
          </div>
        ) : (
          <SearchPage compact />
        )}
      </main>
      <AppFooter compact />
    </div>
  );
}

export function LeadRadarApp({ surface }: { surface: 'sidepanel' | 'app' }) {
  useRuntimePolling();
  return surface === 'sidepanel' ? <SidePanel /> : <FullApp />;
}
