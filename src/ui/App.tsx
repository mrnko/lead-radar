import { useEffect, useState } from 'react';

import { Button, Logo } from './components';
import { DiagnosticsPage, HistoryPage, LeadsPage, SettingsPage } from './pages';
import { SearchPage } from './SearchPage';
import { useAppStore } from './store';

type Route = '/search' | '/leads' | '/history' | '/settings' | '/diagnostics';

const routes: { route: Route; label: string; icon: string }[] = [
  { route: '/search', label: 'Новий пошук', icon: '▷' },
  { route: '/leads', label: 'Ліди', icon: '♙' },
  { route: '/history', label: 'Історія', icon: '◷' },
  { route: '/settings', label: 'Налаштування', icon: '⌁' },
  { route: '/diagnostics', label: 'Діагностика', icon: '◇' },
];

function currentRoute(): Route {
  const value = window.location.hash.replace(/^#/u, '') as Route;
  return routes.some((item) => item.route === value) ? value : '/search';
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
  if (route === '/history') return <HistoryPage />;
  if (route === '/settings') return <SettingsPage />;
  if (route === '/diagnostics') return <DiagnosticsPage />;
  return <SearchPage />;
}

function FullApp() {
  const [route, setRoute] = useState<Route>(currentRoute);
  const { settings, loading, error } = useAppStore();
  const diagnosticMode = settings.find((setting) => setting.key === 'diagnosticMode')?.value === true;

  useEffect(() => {
    const updateRoute = () => setRoute(currentRoute());
    window.addEventListener('hashchange', updateRoute);
    return () => window.removeEventListener('hashchange', updateRoute);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 md:grid md:grid-cols-[230px_1fr]">
      <aside className="bg-[#102348] p-4 text-white md:sticky md:top-0 md:flex md:h-screen md:flex-col">
        <div className="px-2 py-3"><Logo /></div>
        <nav className="mt-3 flex gap-2 overflow-x-auto md:grid">
          {routes.map((item) => <a key={item.route} href={`#${item.route}`} className={`flex min-w-max items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${route === item.route ? 'bg-blue-600 text-white shadow-lg shadow-blue-950/20' : 'text-blue-100/80 hover:bg-white/10 hover:text-white'}`}><span className="w-5 text-center text-lg">{item.icon}</span>{item.label}</a>)}
        </nav>
        <div className="mt-5 hidden rounded-xl border border-white/15 p-3 text-xs leading-5 text-blue-100/70 md:mt-auto md:block"><strong className="block text-white">Локальні дані</strong>Збір і база зберігаються лише в цьому профілі Chrome.</div>
      </aside>
      <main className="min-w-0">
        <header className="flex min-h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur lg:px-8"><p className="text-sm text-slate-500">LeadRadar</p>{diagnosticMode && <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">Діагностику ввімкнено</span>}</header>
        <div className="p-4 md:p-6 lg:p-8">
          {loading ? <div className="grid min-h-64 place-items-center text-sm text-slate-500">Завантаження локальної бази…</div> : <RoutePage route={route} />}
          {error && route !== '/search' && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </div>
      </main>
    </div>
  );
}

function SidePanel() {
  const { loading, openApp, settings } = useAppStore();
  const diagnosticMode = settings.find((setting) => setting.key === 'diagnosticMode')?.value === true;
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 flex min-h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur"><Logo /><Button tone="ghost" className="px-3" title="Відкрити на весь екран" onClick={() => void openApp('/search')}>↗</Button></header>
      {diagnosticMode && <div className="border-b border-amber-100 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800">Діагностику ввімкнено</div>}
      <main className="p-3">{loading ? <div className="grid min-h-52 place-items-center text-sm text-slate-500">Завантаження…</div> : <SearchPage compact />}</main>
    </div>
  );
}

export function LeadRadarApp({ surface }: { surface: 'sidepanel' | 'app' }) {
  useRuntimePolling();
  return surface === 'sidepanel' ? <SidePanel /> : <FullApp />;
}
