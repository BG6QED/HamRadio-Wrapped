import { useEffect, useState } from 'react';
import { tr } from './lib/i18n';
import type { CsvTable } from './lib/csv';
import { useAppStore, type Route } from './store/appStore';
import { AwardsModal } from './components/AwardsModal';
import { CsvMapper } from './components/CsvMapper';
import { InsightsPage } from './components/InsightsPage';
import { Landing } from './components/Landing';
import { Toast } from './components/Toast';
import { WrappedPlayer } from './components/WrappedPlayer';

function routeFromHash(hash: string): Route {
  if (hash.startsWith('#/wrapped')) return 'wrapped';
  if (hash.startsWith('#/insights')) return 'insights';
  return 'home';
}

export default function App() {
  const booted = useAppStore((s) => s.booted);
  const bootError = useAppStore((s) => s.bootError);
  const route = useAppStore((s) => s.route);
  const lang = useAppStore((s) => s.lang);
  const bootstrap = useAppStore((s) => s.bootstrap);
  const [csv, setCsv] = useState<{ table: CsvTable; fileName: string } | null>(null);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const onHash = () => {
      useAppStore.setState({ route: routeFromHash(window.location.hash) });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = tr(lang, 'meta.title');
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', tr(lang, 'meta.description'));
  }, [lang]);

  if (!booted) {
    return (
      <div className="splash">
        <div className="splash__mark" aria-hidden="true">
          <span className="splash__pulse" />
        </div>
        <div className="splash__name">{tr(lang, 'brand.name')}</div>
        <div className="splash__latin">{tr(lang, 'brand.latin')}</div>
        <div className="splash__loading">
          <span className="spinner" />
          {tr(lang, 'common.loading')}
        </div>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="splash splash--error">
        <div className="splash__name">{tr(lang, 'brand.name')}</div>
        <p className="splash__error">{tr(lang, 'errors.readFailed', { detail: bootError })}</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          {tr(lang, 'common.retry')}
        </button>
      </div>
    );
  }

  return (
    <>
      {route === 'home' && (
        <Landing onCsv={(table, fileName) => setCsv({ table, fileName })} />
      )}
      {route === 'wrapped' && <WrappedPlayer />}
      {route === 'insights' && <InsightsPage />}
      <AwardsModal />
      {csv && <CsvMapper table={csv.table} fileName={csv.fileName} onClose={() => setCsv(null)} />}
      <Toast />
    </>
  );
}
