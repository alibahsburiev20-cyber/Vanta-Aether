import { Check, Globe, Image as ImageIcon, Monitor, Smartphone, SunMoon } from 'lucide-react';
import type { AuroraTheme, Language, VantaSettings } from '../../core/types';
import { resolveWallpaper, WALLPAPERS } from '../../core/wallpapers';
import { t } from '../../i18n';

interface SettingsPageProps {
  settings: VantaSettings;
  isElectron: boolean;
  onSave: (next: VantaSettings) => void;
}

const THEMES: Array<{ id: AuroraTheme; name: { ru: string; en: string }; bg: string; bar: string; accent: string }> = [
  { id: 'glacier', name: { ru: 'Тёмная', en: 'Dark' }, bg: '#1c1c20', bar: '#161619', accent: '#8ab4f8' },
  { id: 'nebula', name: { ru: 'Чёрная', en: 'Black' }, bg: '#0f0f12', bar: '#0a0a0c', accent: '#a5b4fc' },
  { id: 'solar', name: { ru: 'Графит', en: 'Warm' }, bg: '#201f1d', bar: '#191817', accent: '#e5b869' },
  { id: 'emerald', name: { ru: 'Светлая', en: 'Light' }, bg: '#ffffff', bar: '#ebedf0', accent: '#1a56db' },
];

export function SettingsPage({ settings, isElectron, onSave }: SettingsPageProps) {
  const lang = settings.language;
  const copy = t(lang);

  const update = (patch: Partial<VantaSettings>) => {
    onSave({ ...settings, ...patch });
  };

  return (
    <div className="chrome-canvas h-full w-full overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <div>
          <h1 className="text-xl font-semibold chrome-text">{copy.settings}</h1>
          <p className="mt-0.5 text-xs chrome-text-muted">
            Vanta-Aether v0.1.0 · {isElectron ? copy.desktopBadge : copy.previewBadge}
          </p>
        </div>

        {/* Appearance theme picker */}
        <section className="chrome-surface rounded-xl p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium chrome-text">
            <SunMoon className="h-4 w-4 chrome-text-muted" />
            {copy.auroraTheme}
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {THEMES.map((theme) => {
              const active = settings.theme === theme.id;
              return (
                <button
                  key={theme.id}
                  onClick={() => update({ theme: theme.id })}
                  className="rounded-xl border p-2.5 text-left transition"
                  style={{
                    borderColor: active ? 'var(--link-color)' : 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-canvas)',
                  }}
                >
                  <div
                    className="mb-2 flex h-12 flex-col overflow-hidden rounded-lg border"
                    style={{ backgroundColor: theme.bg, borderColor: 'rgba(128,128,140,0.22)' }}
                  >
                    <div className="h-3 w-full" style={{ backgroundColor: theme.bar }} />
                    <div className="flex flex-1 items-center px-2">
                      <span className="h-1.5 w-8 rounded-full" style={{ backgroundColor: theme.accent }} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium chrome-text">{theme.name[lang]}</span>
                    {active && <Check className="h-3.5 w-3.5" style={{ color: 'var(--link-color)' }} />}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* New Tab Wallpaper Gallery */}
        <section className="chrome-surface rounded-xl p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium chrome-text">
            <ImageIcon className="h-4 w-4 chrome-text-muted" />
            {lang === 'ru' ? 'Фон новой вкладки' : 'New Tab Wallpaper'}
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {WALLPAPERS.map((wp) => {
              const active = resolveWallpaper(settings.wallpaper, settings.theme).id === wp.id;
              return (
                <button
                  key={wp.id}
                  onClick={() => update({ wallpaper: wp.id })}
                  className="overflow-hidden rounded-xl border text-left transition"
                  style={{ borderColor: active ? 'var(--link-color)' : 'var(--border-subtle)' }}
                >
                  <div className="relative h-20 w-full" style={{ backgroundColor: 'var(--bg-canvas)' }}>
                    {wp.src ? (
                      <img src={wp.src} alt={wp.name[lang]} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs chrome-text-muted">
                        {lang === 'ru' ? 'Однотонный' : 'Solid color'}
                      </div>
                    )}
                    {active && (
                      <span
                        className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full shadow"
                        style={{ backgroundColor: 'var(--link-color)', color: '#0b0c10' }}
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div className="px-2.5 py-2 text-xs font-medium chrome-text">{wp.name[lang]}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Language & SEO Filter */}
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="chrome-surface rounded-xl p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium chrome-text">
              <Globe className="h-4 w-4 chrome-text-muted" />
              {copy.language}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['ru', 'en'] as Language[]).map((code) => (
                <button
                  key={code}
                  onClick={() => update({ language: code })}
                  className="rounded-lg border py-2 text-xs font-medium transition"
                  style={{
                    borderColor: settings.language === code ? 'var(--link-color)' : 'var(--border-subtle)',
                    backgroundColor: settings.language === code ? 'var(--bg-hover)' : 'transparent',
                    color: 'var(--text-primary)',
                  }}
                >
                  {code === 'ru' ? 'Русский' : 'English'}
                </button>
              ))}
            </div>
          </section>

          <section className="chrome-surface rounded-xl p-5">
            <div className="mb-3 text-sm font-medium chrome-text">{copy.antiSeoLevel}</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'balanced', label: lang === 'ru' ? 'Баланс' : 'Normal' },
                  { id: 'strict', label: lang === 'ru' ? 'Строго' : 'Strict' },
                  { id: 'maximum', label: lang === 'ru' ? 'Макс.' : 'Max' },
                ] as const
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  onClick={() => update({ antiSeoLevel: lvl.id })}
                  className="rounded-lg border py-2 text-xs font-medium transition"
                  style={{
                    borderColor: settings.antiSeoLevel === lvl.id ? 'var(--link-color)' : 'var(--border-subtle)',
                    backgroundColor: settings.antiSeoLevel === lvl.id ? 'var(--bg-hover)' : 'transparent',
                    color: 'var(--text-primary)',
                  }}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Downloads / GitHub Actions builds */}
        <section className="chrome-surface rounded-xl p-5">
          <h2 className="text-sm font-medium chrome-text">{copy.buildTitle}</h2>
          <p className="mt-1 text-xs leading-relaxed chrome-text-secondary">{copy.buildDesc}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { os: 'Windows', ext: '.exe (NSIS + Portable)', icon: Monitor },
              { os: 'macOS', ext: '.dmg (arm64 + x64)', icon: Monitor },
              { os: 'Linux', ext: '.AppImage + .deb', icon: Monitor },
              { os: 'Android', ext: '.apk (Capacitor)', icon: Smartphone },
            ].map(({ os, ext, icon: Icon }) => (
              <div key={os} className="chrome-input rounded-lg px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-xs font-medium chrome-text">
                  <Icon className="h-3.5 w-3.5 chrome-text-muted" />
                  {os}
                </div>
                <div className="mt-0.5 text-[11px] chrome-text-muted">{ext}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
