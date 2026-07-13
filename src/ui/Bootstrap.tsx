import { LocalScoutApp } from './App';

export function Bootstrap({ surface }: { surface: 'sidepanel' | 'app' }) {
  return <LocalScoutApp surface={surface} />;
}
