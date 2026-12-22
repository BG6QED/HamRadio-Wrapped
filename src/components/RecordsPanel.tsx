import { useT } from '../hooks/useT';
import { formatInt, formatPercent } from '../lib/format';
import { awardStep } from '../lib/honors';
import type { AwardProgress, HonorsStats } from '../types';

interface Props {
  honors: HonorsStats;
}

interface AwardRow {
  key: string;
  label: string;
  worked: number;
  target: number;
  achieved: number;
  sub?: string;
  thisYear?: number;
}

function percent(n: number, d: number): string {
  return d > 0 ? formatPercent(n, d) : '—';
}

export function RecordsPanel({ honors }: Props) {
  const { t, lang } = useT();
  if (!honors.hasData) return null;

  const { confirmations: c, bandPoints: bp, zones, activations: act, awards } = honors;
  const conf = c.hasData;

  const awardRows: AwardRow[] = [];
  const pushAward = (key: string, labelKey: string, p: AwardProgress) => {
    const step = awardStep(p);
    const band = p.band && p.band !== 'vhf' && p.band !== 'sat' ? `${p.band} · ` : '';
    const reached = step.achieved > 0 ? `${t('scenes.honors.awardNext', { achieved: formatInt(lang, step.achieved), next: formatInt(lang, step.target) })} · ` : '';
    const thisYear = p.thisYear !== undefined ? `${t('scenes.honors.awardThisYear', { count: formatInt(lang, p.thisYear) })} · ` : '';
    awardRows.push({
      key,
      label: t(labelKey),
      worked: p.worked,
      target: step.target,
      achieved: step.achieved,
      thisYear: p.thisYear,
      sub: conf
        ? `${thisYear}${band}${reached}${t('scenes.honors.awardConfirmed', {
            confirmed: formatInt(lang, p.confirmed),
            lotw: formatInt(lang, p.lotw),
          })}`
        : `${thisYear}${reached}` || undefined,
    });
  };
  pushAward('dxcc', 'scenes.honors.awardDxcc', awards.dxcc);
  if (awards.was) pushAward('was', 'scenes.honors.awardWas', awards.was);
  if (awards.vucc) pushAward('vucc', 'scenes.honors.awardVucc', awards.vucc);
  if (awards.satelliteVucc) pushAward('satVucc', 'scenes.honors.awardSatVucc', awards.satelliteVucc);
  if (awards.iota) pushAward('iota', 'scenes.honors.awardIota', awards.iota);
  if (awards.pota) {
    const step = awardStep(awards.pota);
    const reached = step.achieved > 0 ? `${t('scenes.honors.awardNext', { achieved: formatInt(lang, step.achieved), next: formatInt(lang, step.target) })} · ` : '';
    awardRows.push({
      key: 'pota',
      label: t('scenes.honors.awardPota'),
      worked: awards.pota.worked,
      target: step.target,
      achieved: step.achieved,
      thisYear: awards.pota.thisYear,
      sub: `${awards.pota.thisYear !== undefined ? `${t('scenes.honors.awardThisYear', { count: formatInt(lang, awards.pota.thisYear) })} · ` : ''}${reached}${t('scenes.honors.awardPotaSub', {
        worked: formatInt(lang, awards.pota.worked),
        activated: formatInt(lang, awards.pota.activated),
      })}`,
    });
  }

  const bandsWithData = bp.perBand.filter((b) => b.worked > 0).sort((a, b) => b.worked - a.worked);
  const bandMax = Math.max(1, ...bandsWithData.map((b) => b.worked));
  const modeLabel = (key: string): string =>
    key === 'CW'
      ? t('scenes.honors.modeCw')
      : key === 'Phone'
        ? t('scenes.honors.modePhone')
        : t('scenes.honors.modeDigital');
  const modesWithData = bp.perMode.filter((m) => m.worked > 0);
  const zonesChips = [
    ...zones.cqZones.map((z) => `CQ ${z}`),
    ...zones.ituZones.map((z) => `ITU ${z}`),
  ];
  const hasZones = zones.cqZones.length > 0 || zones.ituZones.length > 0;
  const hasActivation = act.activationCount > 0;
  const hasParks = act.activatedParks.length > 0 || act.workedParks.length > 0;

  return (
    <section className="honors" id="insights-awards" aria-label={t('scenes.honors.label')}>
      <div className="honors__head">
        <div>
          <h2 className="honors__title">{t('scenes.honors.recordsTitle')}</h2>
        </div>
        <p className="honors__lead">{t('scenes.honors.recordsLead')}</p>
      </div>

      <div className="honors__grid">
        <article className="card honor-card honor-card--awards">
          <h3>{t('scenes.honors.awardsTitle')}</h3>
          <ul className="award-progress">
            {awardRows.map((row) => {
              const frac = row.target > 0 ? Math.min(1, row.worked / row.target) : 0;
              return (
                <li key={row.key}>
                  <div className="award-progress__top">
                    <span>{row.label}</span>
                    <strong>
                      {formatInt(lang, row.worked)}
                      <em>/{formatInt(lang, row.target)}</em>
                    </strong>
                  </div>
                  <div className="award-progress__bar">
                    <i style={{ width: `${Math.max(2, Math.round(frac * 100))}%` }} />
                  </div>
                  {row.sub && <div className="award-progress__sub">{row.sub}</div>}
                </li>
              );
            })}
          </ul>
          <p className="honor-card__note">{t('scenes.honors.awardDisclaimer')}</p>
        </article>

        <div className="honors__cards">
          {conf && (
            <article className="card honor-card honor-card--confirm">
              <h3>{t('scenes.honors.confirmationTitle')}</h3>
              <div className="honor-rate">
                <strong>{percent(c.confirmedQso, c.totalQso)}</strong>
                <span>{t('scenes.honors.confirmedRate')}</span>
              </div>
              <div className="honor-split">
                <div>
                  <span>{t('scenes.honors.lotwRate')}</span>
                  <strong>{percent(c.lotwQso, c.totalQso)}</strong>
                </div>
                <div>
                  <span>{t('scenes.honors.confirmedDxcc')}</span>
                  <strong>{formatInt(lang, c.confirmedDxcc)}</strong>
                </div>
                <div>
                  <span>{t('scenes.honors.lotwDxcc')}</span>
                  <strong>{formatInt(lang, c.lotwDxcc)}</strong>
                </div>
              </div>
              <p className="honor-card__note">
                {t('scenes.honors.confirmLine', {
                  total: formatInt(lang, c.totalQso),
                  confirmed: formatInt(lang, c.confirmedQso),
                  lotw: formatInt(lang, c.lotwQso),
                  card: formatInt(lang, c.cardQso),
                  eqsl: formatInt(lang, c.eqslQso),
                })}
              </p>
            </article>
          )}

          {bp.worked > 0 && (
            <article className="card honor-card honor-card--bands">
              <h3>{t('scenes.honors.bandPointsTitle')}</h3>
              <div className="honor-pair">
                <div>
                  <strong>{formatInt(lang, bp.worked)}</strong>
                  <span>{t('scenes.honors.bandPointsLabel')}</span>
                </div>
                <div>
                  <strong>{formatInt(lang, bp.modeWorked)}</strong>
                  <span>{t('scenes.honors.modePointsLabel')}</span>
                </div>
              </div>
              <div className="honor-bars">
                {bandsWithData.map((b) => (
                  <div key={b.key} className="honor-bar-row">
                    <span>{b.key.toUpperCase()}</span>
                    <i>
                      <b style={{ width: `${Math.max(3, Math.round((b.worked / bandMax) * 100))}%` }} />
                    </i>
                    <em>{formatInt(lang, b.worked)}</em>
                  </div>
                ))}
              </div>
              {modesWithData.length > 0 && (
                <p className="honor-modes">
                  {modesWithData
                    .map((m) => `${modeLabel(m.key)} ${formatInt(lang, m.worked)}`)
                    .join(' · ')}
                </p>
              )}
              {conf && (
                <p className="honor-card__note">
                  {t('scenes.honors.bandPointsConfirmed', {
                    confirmed: formatInt(lang, bp.confirmed),
                    lotw: formatInt(lang, bp.lotwConfirmed),
                  })}
                </p>
              )}
            </article>
          )}

          {hasZones && (
            <article className="card honor-card honor-card--zones">
              <h3>{t('scenes.honors.zonesTitle')}</h3>
              <div className="honor-pair">
                <div>
                  <strong>
                    {zones.cqZones.length ? `${formatInt(lang, zones.cqZones.length)}/40` : '—'}
                  </strong>
                  <span>{t('scenes.honors.cqZonesLabel')}</span>
                </div>
                <div>
                  <strong>
                    {zones.ituZones.length ? `${formatInt(lang, zones.ituZones.length)}/90` : '—'}
                  </strong>
                  <span>{t('scenes.honors.ituZonesLabel')}</span>
                </div>
              </div>
              <div className="zone-chips">
                {zonesChips.slice(0, 14).map((z) => (
                  <em key={z}>{z}</em>
                ))}
                {zonesChips.length > 14 && <em>+{zonesChips.length - 14}</em>}
              </div>
            </article>
          )}

          {(hasActivation || hasParks) && (
            <article className="card honor-card honor-card--activations">
              <h3>{t('scenes.honors.activationsTitle')}</h3>
              <div className="honor-pair">
                <div>
                  <strong>{formatInt(lang, act.activationCount)}</strong>
                  <span>{t('scenes.honors.activationsUnit')}</span>
                </div>
                <div>
                  <strong>{formatInt(lang, act.activationGrids.length)}</strong>
                  <span>{t('scenes.honors.activationGrids')}</span>
                </div>
              </div>
              {act.portableCalls.length > 0 && (
                <p className="honor-card__note">
                  {t('scenes.honors.portableCalls', { count: formatInt(lang, act.portableCalls.length) })}{' '}
                  {act.portableCalls
                    .slice(0, 3)
                    .map((item) => item.call)
                    .join(' · ')}
                  {act.portableCalls.length > 3 ? ' …' : ''}
                </p>
              )}
              {act.multiOps.length > 0 && (
                <p className="honor-card__note">
                  {t('scenes.honors.multiOpCalls', { count: formatInt(lang, act.multiOps.length) })}{' '}
                  {act.multiOps
                    .slice(0, 3)
                    .map((item) => item.call)
                    .join(' · ')}
                  {act.multiOps.length > 3 ? ' …' : ''}
                </p>
              )}
              {hasParks && (
                <p className="honor-modes">
                  {t('scenes.honors.parksSub', {
                    worked: formatInt(lang, act.workedParks.length),
                    activated: formatInt(lang, act.activatedParks.length),
                  })}
                </p>
              )}
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
