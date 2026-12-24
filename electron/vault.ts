import fs from 'node:fs';
import path from 'node:path';
import type {
  BookmarkItem,
  HistoryEntry,
  OrbitId,
  ShieldEvent,
  TrackerCategory,
  VantaSettings,
  VaultSnapshot,
} from '../src/core/types';

export const DEFAULT_SETTINGS: VantaSettings = {
  language: 'ru',
  theme: 'glacier',
  defaultLens: 'all',
  defaultOrbit: 'aether',
  railExpanded: true,
  ambientParticles: true,
  antiSeoLevel: 'strict',
  shield: {
    enabled: true,
    blockAds: true,
    blockAnalytics: true,
    blockFingerprinting: true,
    blockTelemetry: true,
    blockSocialTrackers: true,
    stripTrackingParams: true,
    strictAntiSeo: true,
  },
};

export const DEFAULT_BOOKMARKS: BookmarkItem[] = [
  {
    id: 'bm_github',
    url: 'https://github.com/',
    title: 'GitHub',
    orbit: 'aether',
    tag: 'code',
    createdAt: Date.now() - 1000 * 60 * 60 * 48,
  },
  {
    id: 'bm_wiki',
    url: 'https://ru.wikipedia.org/',
    title: 'Википедия',
    orbit: 'aether',
    tag: 'reference',
    createdAt: Date.now() - 1000 * 60 * 60 * 36,
  },
  {
    id: 'bm_habr',
    url: 'https://habr.com/ru/articles/',
    title: 'Habr',
    orbit: 'work',
    tag: 'engineering',
    createdAt: Date.now() - 1000 * 60 * 60 * 24,
  },
  {
    id: 'bm_arxiv',
    url: 'https://arxiv.org/',
    title: 'arXiv',
    orbit: 'aether',
    tag: 'research',
    createdAt: Date.now() - 1000 * 60 * 60 * 12,
  },
  {
    id: 'bm_privacy',
    url: 'https://www.privacyguides.org/',
    title: 'Privacy Guides',
    orbit: 'ghost',
    tag: 'privacy',
    createdAt: Date.now() - 1000 * 60 * 60 * 6,
  },
];

interface PersistedVault {
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  settings: VantaSettings;
  totalBlocked: number;
  totalStripped: number;
  byCategory: Record<TrackerCategory, number>;
  domainCounts: Record<string, { count: number; category: TrackerCategory }>;
}

const EMPTY_CATEGORY_COUNTS: Record<TrackerCategory, number> = {
  analytics: 0,
  ads: 0,
  fingerprint: 0,
  telemetry: 0,
  social: 0,
};

export class VantaVault {
  private filePath: string;
  private data: PersistedVault;
  private recentEvents: ShieldEvent[] = [];
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(userDataDir: string) {
    this.filePath = path.join(userDataDir, 'vanta-vault.json');
    this.data = this.load();
  }

  private load(): PersistedVault {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<PersistedVault>;
        return {
          bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [...DEFAULT_BOOKMARKS],
          history: Array.isArray(parsed.history) ? parsed.history : [],
          settings: {
            ...DEFAULT_SETTINGS,
            ...(parsed.settings || {}),
            shield: {
              ...DEFAULT_SETTINGS.shield,
              ...(parsed.settings?.shield || {}),
            },
          },
          totalBlocked: typeof parsed.totalBlocked === 'number' ? parsed.totalBlocked : 0,
          totalStripped: typeof parsed.totalStripped === 'number' ? parsed.totalStripped : 0,
          byCategory: { ...EMPTY_CATEGORY_COUNTS, ...(parsed.byCategory || {}) },
          domainCounts: parsed.domainCounts || {},
        };
      }
    } catch {
      // Fallback to clean defaults on corrupt JSON
    }
    return {
      bookmarks: [...DEFAULT_BOOKMARKS],
      history: [],
      settings: structuredClone(DEFAULT_SETTINGS),
      totalBlocked: 0,
      totalStripped: 0,
      byCategory: { ...EMPTY_CATEGORY_COUNTS },
      domainCounts: {},
    };
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      try {
        fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
        fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
      } catch {
        // Ignore non-fatal disk errors
      }
    }, 450);
  }

  getSettings(): VantaSettings {
    return this.data.settings;
  }

  saveSettings(settings: VantaSettings): VantaSettings {
    this.data.settings = {
      ...DEFAULT_SETTINGS,
      ...settings,
      shield: {
        ...DEFAULT_SETTINGS.shield,
        ...settings.shield,
      },
    };
    this.scheduleSave();
    return this.data.settings;
  }

  addBookmark(item: Omit<BookmarkItem, 'id' | 'createdAt'>): BookmarkItem[] {
    const exists = this.data.bookmarks.find((b) => b.url === item.url && b.orbit === item.orbit);
    if (!exists) {
      this.data.bookmarks.unshift({
        ...item,
        id: `bm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
      });
      this.scheduleSave();
    }
    return this.data.bookmarks;
  }

  removeBookmark(id: string): BookmarkItem[] {
    this.data.bookmarks = this.data.bookmarks.filter((b) => b.id !== id);
    this.scheduleSave();
    return this.data.bookmarks;
  }

  recordHistory(entry: Omit<HistoryEntry, 'id' | 'visitedAt'>): void {
    // Never persist Ghost orbit history!
    if (entry.orbit === 'ghost') return;
    if (entry.url.startsWith('aether://newtab')) return;

    this.data.history.unshift({
      ...entry,
      id: `hist_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      visitedAt: Date.now(),
    });
    if (this.data.history.length > 500) {
      this.data.history.length = 500;
    }
    this.scheduleSave();
  }

  clearHistory(orbit?: OrbitId): void {
    if (!orbit) {
      this.data.history = [];
    } else {
      this.data.history = this.data.history.filter((h) => h.orbit !== orbit);
    }
    this.scheduleSave();
  }

  recordShieldEvent(event: ShieldEvent): void {
    // Do not persist exact Ghost domains to disk, only volatile UI ring buffer
    this.recentEvents.unshift(event);
    if (this.recentEvents.length > 120) {
      this.recentEvents.length = 120;
    }

    if (event.action === 'blocked') {
      this.data.totalBlocked += 1;
      this.data.byCategory[event.category] = (this.data.byCategory[event.category] || 0) + 1;
      if (event.orbit !== 'ghost' && event.domain) {
        const prev = this.data.domainCounts[event.domain] || { count: 0, category: event.category };
        this.data.domainCounts[event.domain] = { count: prev.count + 1, category: event.category };
      }
      this.scheduleSave();
    } else if (event.action === 'stripped') {
      this.data.totalStripped += 1;
      this.scheduleSave();
    }
  }

  clearGhostEvents(): void {
    this.recentEvents = this.recentEvents.filter((e) => e.orbit !== 'ghost');
  }

  getSnapshot(): VaultSnapshot {
    const topDomains = Object.entries(this.data.domainCounts)
      .map(([domain, meta]) => ({ domain, count: meta.count, category: meta.category }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);

    return {
      bookmarks: this.data.bookmarks,
      history: this.data.history.slice(0, 150),
      settings: this.data.settings,
      shieldStats: {
        totalBlocked: this.data.totalBlocked,
        totalStripped: this.data.totalStripped,
        byCategory: { ...this.data.byCategory },
        topDomains,
      },
      recentEvents: this.recentEvents.slice(0, 60),
    };
  }
}
