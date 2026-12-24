import { Flame, Shield, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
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

const CATEGORY_META: Record<TrackerCategory, { label: { ru: string; en: string }; color: string }> = {
  analytics: { label: { ru: 'Аналитика', en: 'Analytics' }, color: '#6ce5ff' },
  ads: { label: { ru: 'Реклама', en: 'Ads' }, color: '#fb7185' },
  fingerprint: { label: { ru: 'Фингерпринтинг', en: 'Fingerprinting' }, color: '#c084fc' },
  telemetry: { label: { ru: 'Телеметрия', en: 'Telemetry' }, color: '#fbbf24' },
  social: { label: { ru: 'Соц. трекеры', en: 'Social Trackers' }, color: '#fb923c' },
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
    <div className="vanta-grid-bg h-full w-full overflow-y-auto px-5 py-6">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Hero Telemetry Banner */}
        <div className="vanta-glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-2xl border ${
                shield.enabled
                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300 shadow-[0_0_28px_-6px_rgba(52,211,153,0.4)]'
                  : 'border-white/10 bg-white/5 text-vanta-muted'
              }`}
            >
              {shield.enabled ? <ShieldCheck className="h-7 w-7" /> : <ShieldAlert className="h-7 w-7" />}
            </div>
            <div>
              <h1 className="text-xl font-semibold text-white">{copy.shield}</h1>
              <p className="mt-0.5 text-xs text-vanta-muted">
                {shield.enabled
                  ? lang === 'ru'
                    ? 'Активный перехват трекеров, рекламы и utm/fbclid меток на уровне сети Chromium.'
                    : 'Active network-level blocking of trackers, ads, fingerprinting, and tracking query params.'
                  : lang === 'ru'
                    ? 'Щит временно выключен.'
                    : 'Shield is currently paused.'}
              </p>
            </div>
          </div>

          <button
            onClick={() => toggleShieldKey('enabled')}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              shield.enabled
                ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40 hover:bg-emerald-500/30'
                : 'bg-white/10 text-white hover:bg-white/15'
            }`}
          >
            {shield.enabled
              ? lang === 'ru' ? 'ЩИТ АКТИВЕН' : 'SHIELD ON'
              : lang === 'ru' ? 'ВКЛЮЧИТЬ ЩИТ' : 'ENABLE SHIELD'}
          </button>
        </div>

        {/* Stat tiles */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="vanta-card rounded-2xl p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-vanta-faint">
              {lang === 'ru' ? 'Заблокировано запросов' : 'Requests Blocked'}
            </div>
            <div className="mt-1.5 font-mono text-3xl font-semibold text-white tabular-nums">
              {shieldStats.totalBlocked}
            </div>
          </div>
          <div className="vanta-card rounded-2xl p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-vanta-faint">
              {lang === 'ru' ? 'Удалено трекинг-меток' : 'Tracking Params Stripped'}
            </div>
            <div className="mt-1.5 font-mono text-3xl font-semibold text-aether-accent tabular-nums">
              {shieldStats.totalStripped}
            </div>
          </div>
          <div className="vanta-card rounded-2xl p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-vanta-faint">
              {lang === 'ru' ? 'Записей в локальной истории' : 'Local History Entries'}
            </div>
            <div className="mt-1.5 font-mono text-3xl font-semibold text-slate-200 tabular-nums">
              {history.length}
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          {/* Module toggles */}
          <div className="vanta-glass-subtle rounded-2xl p-4">
            <h2 className="mb-3 font-mono text-[11px] uppercase tracking-widest text-vanta-faint">
              {lang === 'ru' ? 'Модули защиты' : 'Protection Modules'}
            </h2>
            <div className="space-y-2">
              {(
                [
                  { key: 'blockAds', title: lang === 'ru' ? 'Блокировщик рекламы' : 'Ad Network Blocker', desc: 'DoubleClick, Yandex Ads, Criteo, Taboola…' },
                  { key: 'blockAnalytics', title: lang === 'ru' ? 'Аналитические счётчики' : 'Analytics Trackers', desc: 'Google Analytics, Metrika, Hotjar, Mixpanel…' },
                  { key: 'blockFingerprinting', title: lang === 'ru' ? 'Защита от фингерпринтинга' : 'Anti-Fingerprinting', desc: 'FingerprintJS, Tapad, BlueKai, Krxd…' },
                  { key: 'blockTelemetry', title: lang === 'ru' ? 'Фоновая телеметрия' : 'Telemetry Beacons', desc: 'Sentry, Datadog, LogRocket, OS telemetry…' },
                  { key: 'blockSocialTrackers', title: lang === 'ru' ? 'Пиксели соцсетей' : 'Social Pixels', desc: 'Meta Pixel, VK Retargeting, LinkedIn, X…' },
                  { key: 'stripTrackingParams', title: lang === 'ru' ? 'Очистка URL-параметров' : 'Strip Tracking URLs', desc: 'utm_*, fbclid, gclid, yclid, mc_eid…' },
                ] as const
              ).map((item) => {
                const active = shield[item.key];
                return (
                  <button
                    key={item.key}
                    onClick={() => toggleShieldKey(item.key)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-black/25 px-3.5 py-2.5 text-left transition hover:border-white/15"
                  >
                    <div>
                      <div className="text-[13px] font-medium text-white">{item.title}</div>
                      <div className="font-mono text-[10px] text-vanta-faint">{item.desc}</div>
                    </div>
                    <span
                      className={`h-5 w-9 shrink-0 rounded-full p-0.5 transition ${
                        active ? 'bg-aether-accent/80' : 'bg-white/15'
                      }`}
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

          {/* Breakdown + Quick Privacy Actions */}
          <div className="flex flex-col gap-4">
            <div className="vanta-glass-subtle rounded-2xl p-4">
              <h2 className="mb-3 font-mono text-[11px] uppercase tracking-widest text-vanta-faint">
                {lang === 'ru' ? 'Категории перехвата' : 'Blocked by Category'}
              </h2>
              <div className="space-y-2.5">
                {(Object.keys(CATEGORY_META) as TrackerCategory[]).map((cat) => {
                  const val = shieldStats.byCategory[cat] || 0;
                  const meta = CATEGORY_META[cat];
                  return (
                    <div key={cat}>
                      <div className="flex justify-between text-xs">
                        <span className="text-vanta-muted">{meta.label[lang]}</span>
                        <span className="font-mono text-white">{val}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.max(val > 0 ? 6 : 0, (val / maxCat) * 100)}%`,
                            backgroundColor: meta.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="vanta-glass-subtle rounded-2xl p-4 space-y-2.5">
              <h2 className="font-mono text-[11px] uppercase tracking-widest text-vanta-faint">
                {lang === 'ru' ? 'Экстренные действия' : 'Vault Controls'}
              </h2>
              <button
                onClick={onVaporizeGhost}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-purple-400/35 bg-purple-500/15 py-2.5 text-xs font-medium text-purple-100 transition hover:bg-purple-500/25"
              >
                <Flame className="h-4 w-4 text-purple-300" />
                {copy.vaporizeGhost}
              </button>
              <button
                onClick={onClearHistory}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-xs font-medium text-vanta-muted transition hover:border-rose-400/35 hover:text-rose-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {copy.clearHistory}
              </button>
            </div>
          </div>
        </div>

        {/* Recent Shield Events Radar Log */}
        <div className="vanta-glass-subtle rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-vanta-faint">
              <Shield className="h-3.5 w-3.5 text-emerald-400" />
              {lang === 'ru' ? 'Радар последних событий' : 'Recent Radar Events'}
            </h2>
            <span className="font-mono text-[10px] text-vanta-faint">{recentEvents.length}</span>
          </div>
          {recentEvents.length === 0 ? (
            <div className="py-6 text-center text-xs text-vanta-muted">
              {lang === 'ru' ? 'Пока чисто — ни одного перехвата.' : 'Clean slate — zero events logged yet.'}
            </div>
          ) : (
            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-black/30 px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: CATEGORY_META[ev.category]?.color || '#6ce5ff' }}
                    />
                    <span className="truncate font-mono text-white">{ev.domain}</span>
                    <span className="rounded-md bg-white/[0.05] px-1.5 py-0.5 font-mono text-[9px] uppercase text-vanta-faint">
                      {ev.action}
                    </span>
                    <span
                      className="hidden rounded-md px-1.5 py-0.5 font-mono text-[9px] uppercase sm:inline"
                      style={{ color: ORBITS[ev.orbit].color, backgroundColor: `${ORBITS[ev.orbit].color}18` }}
                    >
                      {ev.orbit}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-vanta-faint">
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
