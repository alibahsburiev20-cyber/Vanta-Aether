import { Shield, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { ORBITS } from '../../core/blocklist';
import type { ShieldSettings, TrackerCategory, VantaSettings, VaultSnapshot } from '../../core/types';
import { formatRelativeTime } from '../../core/utils';
import { t } from '../../i18n';

interface ShieldPageProps {
  vault: VaultSnapshot;
  onSaveSettings: (next: VantaSettings) => void;
  onClearHistory: () => void;
  onVaporizeGhost: () => void;
}

const CATEGORY_META: Record<TrackerCategory, { label: { ru: string; en: string } }> = {
  analytics: { label: { ru: 'Аналитика', en: 'Analytics' } },
  ads: { label: { ru: 'Реклама', en: 'Ads' } },
  fingerprint: { label: { ru: 'Фингерпринтинг', en: 'Fingerprinting' } },
  telemetry: { label: { ru: 'Телеметрия', en: 'Telemetry' } },
  social: { label: { ru: 'Соц. трекеры', en: 'Social Trackers' } },
};

export function ShieldPage({
  vault,
  onSaveSettings,
  onClearHistory,
  onVaporizeGhost,
}: ShieldPageProps) {
  const { settings, shieldStats, recentEvents, history } = vault;
  const lang = settings.language;
  const copy = t(lang);
  const { shield } = settings;

  const toggleShieldKey = (key: keyof ShieldSettings) => {
    onSaveSettings({
      ...settings,
      shield: { ...shield, [key]: !shield[key] },
    });
  };

  const maxCat = Math.max(1, ...Object.values(shieldStats.byCategory));

  return (
    <div className="chrome-canvas h-full w-full overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-5">
        <div
          className="relative overflow-hidden rounded-xl border"
          style={{ backgroundColor: '#1c1c22', borderColor: 'var(--border-subtle)' }}
        >
          <img
            src="./assets/shield-hero.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-90"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: 'linear-gradient(90deg, rgba(22,23,28,0.94) 0%, rgba(22,23,28,0.72) 55%, rgba(22,23,28,0.18) 100%)',
            }}
          />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
            <div className="flex items-center gap-3.5">
              {shield.enabled ? (
                <ShieldCheck className="h-8 w-8 text-emerald-400" />
              ) : (
                <ShieldAlert className="h-8 w-8 text-slate-400" />
              )}
              <div>
                <h1 className="text-lg font-semibold text-white">{copy.shield}</h1>
                <p className="max-w-md text-xs text-slate-300">
                  {shield.enabled
                    ? lang === 'ru'
                      ? 'Блокировка рекламы, трекеров и очистка utm/fbclid меток включена.'
                      : 'Ad, tracker, and tracking query param blocking is enabled.'
                    : lang === 'ru'
                      ? 'Защита временно отключена.'
                      : 'Protection is paused.'}
                </p>
              </div>
            </div>

            <button
              onClick={() => toggleShieldKey('enabled')}
              className={`rounded-lg px-4 py-2 text-xs font-medium shadow transition ${
                shield.enabled
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {shield.enabled
                ? lang === 'ru' ? 'Включено' : 'Enabled'
                : lang === 'ru' ? 'Включить' : 'Enable'}
            </button>
          </div>
        </div>

        {/* Summary numbers */}
        <div className="grid grid-cols-3 gap-3">
          <div className="chrome-surface rounded-xl p-4">
            <div className="text-xs chrome-text-muted">{lang === 'ru' ? 'Заблокировано' : 'Blocked'}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums chrome-text">{shieldStats.totalBlocked}</div>
          </div>
          <div className="chrome-surface rounded-xl p-4">
            <div className="text-xs chrome-text-muted">{lang === 'ru' ? 'Меток снято' : 'Params stripped'}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums chrome-text">{shieldStats.totalStripped}</div>
          </div>
          <div className="chrome-surface rounded-xl p-4">
            <div className="text-xs chrome-text-muted">{lang === 'ru' ? 'История' : 'History'}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums chrome-text">{history.length}</div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-[1.25fr_1fr]">
          <div className="chrome-surface rounded-xl p-4">
            <h2 className="mb-3 text-xs font-medium chrome-text">{lang === 'ru' ? 'Параметры защиты' : 'Protection rules'}</h2>
            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {(
                [
                  { key: 'blockAds', title: lang === 'ru' ? 'Рекламные сети' : 'Ad networks', desc: 'DoubleClick, Yandex Ads, Criteo' },
                  { key: 'blockAnalytics', title: lang === 'ru' ? 'Счётчики аналитики' : 'Analytics trackers', desc: 'Google Analytics, Metrika, Hotjar' },
                  { key: 'blockFingerprinting', title: lang === 'ru' ? 'Защита от фингерпринтинга' : 'Fingerprinting', desc: 'FingerprintJS, Tapad, BlueKai' },
                  { key: 'blockTelemetry', title: lang === 'ru' ? 'Телеметрия' : 'Telemetry', desc: 'Sentry, Datadog, LogRocket' },
                  { key: 'blockSocialTrackers', title: lang === 'ru' ? 'Пиксели соцсетей' : 'Social pixels', desc: 'Meta Pixel, VK Retargeting, LinkedIn' },
                  { key: 'stripTrackingParams', title: lang === 'ru' ? 'Чистка ссылок' : 'Clean URLs', desc: 'utm_*, fbclid, gclid, yclid' },
                ] as const
              ).map((item) => {
                const active = shield[item.key];
                return (
                  <button
                    key={item.key}
                    onClick={() => toggleShieldKey(item.key)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left"
                  >
                    <div>
                      <div className="text-[13px] font-medium chrome-text">{item.title}</div>
                      <div className="text-[11px] chrome-text-muted">{item.desc}</div>
                    </div>
                    <span
                      className="h-5 w-9 shrink-0 rounded-full p-0.5 transition"
                      style={{ backgroundColor: active ? 'var(--link-color)' : 'var(--border-strong)' }}
                    >
                      <span
                        className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                          active ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="chrome-surface rounded-xl p-4">
              <h2 className="mb-3 text-xs font-medium chrome-text">{lang === 'ru' ? 'По категориям' : 'By category'}</h2>
              <div className="space-y-2.5">
                {(Object.keys(CATEGORY_META) as TrackerCategory[]).map((cat) => {
                  const val = shieldStats.byCategory[cat] || 0;
                  return (
                    <div key={cat}>
                      <div className="flex justify-between text-xs">
                        <span className="chrome-text-secondary">{CATEGORY_META[cat].label[lang]}</span>
                        <span className="tabular-nums chrome-text">{val}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }}>
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(val > 0 ? 6 : 0, (val / maxCat) * 100)}%`,
                            backgroundColor: 'var(--link-color)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="chrome-surface space-y-2 rounded-xl p-4">
              <button
                onClick={onVaporizeGhost}
                className="chrome-input chrome-hover flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {copy.vaporizeGhost}
              </button>
              <button
                onClick={onClearHistory}
                className="chrome-input chrome-hover flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium chrome-text-secondary"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {copy.clearHistory}
              </button>
            </div>
          </div>
        </div>

        {/* Events log */}
        <div className="chrome-surface rounded-xl p-4">
          <h2 className="mb-3 flex items-center gap-2 text-xs font-medium chrome-text">
            <Shield className="h-3.5 w-3.5 text-emerald-500" />
            {lang === 'ru' ? 'Последние срабатывания' : 'Recent events'}
          </h2>
          {recentEvents.length === 0 ? (
            <div className="py-5 text-center text-xs chrome-text-muted">
              {lang === 'ru' ? 'Событий пока нет.' : 'No events yet.'}
            </div>
          ) : (
            <div className="max-h-60 divide-y overflow-y-auto" style={{ borderColor: 'var(--border-subtle)' }}>
              {recentEvents.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium chrome-text">{ev.domain}</span>
                    <span className="rounded px-1.5 py-0.5 text-[10px] chrome-text-muted" style={{ backgroundColor: 'var(--bg-hover)' }}>
                      {ev.action === 'blocked' ? (lang === 'ru' ? 'блок' : 'blocked') : (lang === 'ru' ? 'очищено' : 'stripped')}
                    </span>
                    <span className="hidden text-[10px] chrome-text-muted sm:inline">
                      {ORBITS[ev.orbit].name}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] chrome-text-muted">
                    {formatRelativeTime(ev.timestamp, lang)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
