import { LeadRadarApp } from './App';

export function Bootstrap({ surface }: { surface: 'sidepanel' | 'app' }) {
  return <LeadRadarApp surface={surface} />;
}
