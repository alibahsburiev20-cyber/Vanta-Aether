import { Check, Cpu, Download, Globe, Palette, Settings, Sparkles } from 'lucide-react';
import type { AuroraTheme, Language, VantaSettings } from '../../core/types';
import { t } from '../../i18n';

interface SettingsPageProps {
  settings: VantaSettings;
  isElectron: boolean;
  onSave: (next: VantaSettings) => void;
}

const THEMES: Array<{ id: AuroraTheme; name: string; primary: string; secondary: string }> = [
  { id: 'glacier', name: 'Glacier', primary: '#6ce5ff', secondary: '#a6b8ff' },
  { id: 'nebula', name: 'Nebula', primary: '#b894ff', secondary: '#70ceff' },
  { id: 'solar', name: 'Solar', primary: '#f5c16c', secondary: '#fb923c' },
  { id: 'emerald', name: 'Emerald', primary: '#4adea4', secondary: '#6ce5ff' },
];

export function SettingsPage({ settings, isElectron, onSave }: SettingsPageProps) {
  const lang = settings.language;
  const copy = t(lang);

  const update = (patch: Partial<VantaSettings>) => {
    onSave({ ...settings, ...patch });
  };

  return (
    <div className="vanta-grid-bg h-full w-full overflow-y-auto px-5 py-6">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05]">
            <Settings className="h-5 w-5 text-aether-accent" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-white">{copy.settings}</h1>
            <p className="text-xs text-vanta-muted">Vanta-Aether v0.1.0 · {isElectron ? copy.desktopBadge : copy.previewBadge}</p>
          </div>
        </div>

        {/* Aurora Theme Selector */}
        <div className="vanta-glass-subtle rounded-2xl p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Palette className="h-4 w-4 text-aether-accent" />
            {copy.auroraTheme}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {THEMES.map((theme) => {
              const active = settings.theme === theme.id;
              return (
                <button
                  key={theme.id}
                  onClick={() => update({ theme: theme.id })}
                  className={`relative rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? 'border-white/30 bg-white/[0.08]'
                      : 'border-white/[0.07] bg-black/30 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className="h-7 w-7 rounded-full"
                      style={{
                        background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`,
                        boxShadow: `0 0 18px ${theme.primary}55`,
                      }}
                    />
                    {active && <Check className="h-4 w-4 text-white" />}
                  </div>
                  <div className="mt-2.5 text-xs font-medium text-white">{theme.name}</div>
                  <div className="font-mono text-[10px] text-vanta-faint">{theme.primary}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Preferences grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Language */}
          <div className="vanta-glass-subtle rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Globe className="h-4 w-4 text-aether-accent" />
              {copy.language}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['ru', 'en'] as Language[]).map((code) => (
                <button
                  key={code}
                  onClick={() => update({ language: code })}
                  className={`rounded-xl py-2.5 text-xs font-medium transition ${
                    settings.language === code
                      ? 'bg-aether-accent/20 text-white ring-1 ring-aether-accent/45'
                      : 'bg-white/[0.04] text-vanta-muted hover:text-white'
                  }`}
                >
                  {code === 'ru' ? 'Русский' : 'English'}
                </button>
              ))}
            </div>
          </div>

          {/* Anti-SEO sensitivity */}
          <div className="vanta-glass-subtle rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles className="h-4 w-4 text-aether-accent" />
              {copy.antiSeoLevel}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'balanced', label: lang === 'ru' ? 'Баланс' : 'Balanced' },
                  { id: 'strict', label: lang === 'ru' ? 'Строго' : 'Strict' },
                  { id: 'maximum', label: lang === 'ru' ? 'Макс.' : 'Maximum' },
                ] as const
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  onClick={() => update({ antiSeoLevel: lvl.id })}
                  className={`rounded-xl py-2.5 text-xs font-medium transition ${
                    settings.antiSeoLevel === lvl.id
                      ? 'bg-aether-accent/20 text-white ring-1 ring-aether-accent/45'
                      : 'bg-white/[0.04] text-vanta-muted hover:text-white'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Visual particles toggle */}
        <div className="vanta-glass-subtle flex items-center justify-between gap-4 rounded-2xl p-5">
          <div>
            <div className="text-sm font-semibold text-white">{copy.particles}</div>
            <div className="mt-0.5 text-xs text-vanta-muted">
              {lang === 'ru'
                ? 'Мягкое созвездие эфирных частиц на экране новой вкладки.'
                : 'Subtle floating constellation dust on the Aether Canvas new tab.'}
            </div>
          </div>
          <button
            onClick={() => update({ ambientParticles: !settings.ambientParticles })}
            className={`h-6 w-11 shrink-0 rounded-full p-0.5 transition ${
              settings.ambientParticles ? 'bg-aether-accent/85' : 'bg-white/15'
            }`}
          >
            <span
              className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                settings.ambientParticles ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* GitHub Actions Build Card */}
        <div className="vanta-glass rounded-2xl p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-aether-accent/15 text-aether-accent">
              <Download className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-white">{copy.buildTitle}</h2>
              <p className="mt-1 text-xs leading-relaxed text-vanta-muted">{copy.buildDesc}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { os: 'Windows', ext: '.exe (NSIS + Portable)' },
                  { os: 'macOS', ext: '.dmg (arm64 + x64)' },
                  { os: 'Linux', ext: '.AppImage + .deb' },
                  { os: 'Android', ext: '.apk (Capacitor)' },
                ].map((target) => (
                  <div
                    key={target.os}
                    className="rounded-xl border border-white/[0.07] bg-black/35 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                      <Cpu className="h-3.5 w-3.5 text-aether-accent" />
                      {target.os}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-vanta-faint">{target.ext}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 rounded-xl border border-white/[0.06] bg-black/45 px-3 py-2 font-mono text-[11px] text-vanta-muted">
                .github/workflows/build.yml · workflow_dispatch + push + tags (v*)
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
