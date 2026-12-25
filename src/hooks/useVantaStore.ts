import { useCallback, useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { ORBITS } from '../core/blocklist';
import { AetherBrowser, isAndroidNative } from '../core/nativeBrowser';
import { fetchReaderArticle, getAetherSuggestions, runAetherSearch, setNativeDomExtractor, setNativeHttpFetcher } from '../core/search/engine';

if (isAndroidNative) {
  setNativeHttpFetcher((url, headers) => AetherBrowser.nativeFetch({ url, headers }));
  setNativeDomExtractor((options) => AetherBrowser.scrapeDom(options));
}
import type {
  BookmarkItem,
  BrowserTab,
  HistoryEntry,
  OrbitId,
  ReaderArticle,
  SearchLens,
  SearchResponse,
  ShieldEvent,
  TrackerCategory,
  VantaSettings,
  VaultSnapshot,
} from '../core/types';
import { labelForUrl, resolveOmniboxInput, uid } from '../core/utils';

const STORAGE_KEY = 'vanta_aether_web_vault_v1';

const DEFAULT_SETTINGS: VantaSettings = {
  language: 'ru',
  theme: 'glacier',
  wallpaper: 'mountain',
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

const SEED_BOOKMARKS: BookmarkItem[] = [
  { id: 'bm_gh', url: 'https://github.com/', title: 'GitHub', orbit: 'aether', tag: 'code', createdAt: Date.now() - 86400000 * 3 },
  { id: 'bm_wiki', url: 'https://ru.wikipedia.org/', title: 'Википедия', orbit: 'aether', tag: 'reference', createdAt: Date.now() - 86400000 * 2 },
  { id: 'bm_habr', url: 'https://habr.com/ru/articles/', title: 'Habr', orbit: 'work', tag: 'engineering', createdAt: Date.now() - 86400000 },
  { id: 'bm_arxiv', url: 'https://arxiv.org/', title: 'arXiv', orbit: 'aether', tag: 'research', createdAt: Date.now() - 43200000 },
  { id: 'bm_pg', url: 'https://www.privacyguides.org/', title: 'Privacy Guides', orbit: 'ghost', tag: 'privacy', createdAt: Date.now() - 21600000 },
];

const SEED_EVENTS: ShieldEvent[] = [
  { id: 'ev_1', domain: 'google-analytics.com', url: 'https://www.google-analytics.com/g/collect', category: 'analytics', orbit: 'aether', action: 'blocked', timestamp: Date.now() - 120000 },
  { id: 'ev_2', domain: 'doubleclick.net', url: 'https://stats.g.doubleclick.net/r/collect', category: 'ads', orbit: 'aether', action: 'blocked', timestamp: Date.now() - 240000 },
  { id: 'ev_3', domain: 'mc.yandex.ru', url: 'https://mc.yandex.ru/watch/pixel', category: 'analytics', orbit: 'work', action: 'blocked', timestamp: Date.now() - 390000 },
  { id: 'ev_4', domain: 'fpjs.io', url: 'https://fpjs.io/v3/agent', category: 'fingerprint', orbit: 'ghost', action: 'blocked', timestamp: Date.now() - 520000 },
  { id: 'ev_5', domain: 'habr.com', url: 'https://habr.com/?utm_source=feed', category: 'analytics', orbit: 'work', action: 'stripped', timestamp: Date.now() - 640000, detail: 'utm_source' },
];

const EMPTY_CATEGORIES: Record<TrackerCategory, number> = {
  analytics: 0,
  ads: 0,
  fingerprint: 0,
  telemetry: 0,
  social: 0,
};

function makeTab(url = 'aether://newtab', orbit: OrbitId = 'aether', parentId?: string, lang: 'ru' | 'en' = 'ru'): BrowserTab {
  return {
    id: uid('tab'),
    url,
    title: labelForUrl(url, lang),
    orbit,
    isLoading: false,
    canGoBack: false,
    canGoForward: false,
    blockedCount: 0,
    strippedParamsCount: 0,
    parentId,
    createdAt: Date.now(),
    lastActiveAt: Date.now(),
  };
}

function loadWebVault(): VaultSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<VaultSnapshot>;
      return {
        bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : SEED_BOOKMARKS,
        history: Array.isArray(parsed.history) ? parsed.history : [],
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings || {}),
          shield: { ...DEFAULT_SETTINGS.shield, ...(parsed.settings?.shield || {}) },
        },
        shieldStats: parsed.shieldStats || {
          totalBlocked: 4,
          totalStripped: 1,
          byCategory: { analytics: 2, ads: 1, fingerprint: 1, telemetry: 0, social: 0 },
          topDomains: [
            { domain: 'google-analytics.com', count: 1, category: 'analytics' },
            { domain: 'doubleclick.net', count: 1, category: 'ads' },
            { domain: 'mc.yandex.ru', count: 1, category: 'analytics' },
            { domain: 'fpjs.io', count: 1, category: 'fingerprint' },
          ],
        },
        recentEvents: Array.isArray(parsed.recentEvents) ? parsed.recentEvents : SEED_EVENTS,
      };
    }
  } catch {
    // ignore storage errors
  }

  return {
    bookmarks: SEED_BOOKMARKS,
    history: [
      { id: 'h_1', url: 'aether://search?q=как+создать+свой+браузер+на+chromium', title: 'как создать свой браузер на chromium — Aether', orbit: 'aether', visitedAt: Date.now() - 1800000 },
      { id: 'h_2', url: 'https://github.com/', title: 'GitHub', orbit: 'work', visitedAt: Date.now() - 3600000 },
    ],
    settings: structuredClone(DEFAULT_SETTINGS),
    shieldStats: {
      totalBlocked: 4,
      totalStripped: 1,
      byCategory: { analytics: 2, ads: 1, fingerprint: 1, telemetry: 0, social: 0 },
      topDomains: [
        { domain: 'google-analytics.com', count: 1, category: 'analytics' },
        { domain: 'doubleclick.net', count: 1, category: 'ads' },
        { domain: 'mc.yandex.ru', count: 1, category: 'analytics' },
        { domain: 'fpjs.io', count: 1, category: 'fingerprint' },
      ],
    },
    recentEvents: SEED_EVENTS,
  };
}

function saveWebVault(vault: VaultSnapshot): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(vault));
  } catch {
    // ignore quota errors
  }
}

export async function apiSearch(
  query: string,
  lens: SearchLens,
  antiSeoLevel: VantaSettings['antiSeoLevel'],
): Promise<SearchResponse> {
  if (window.vantaAPI) {
    return window.vantaAPI.search(query, lens, antiSeoLevel);
  }
  // In Capacitor Android/iOS APK there is no local /api middleware -> run engine directly
  if (Capacitor.isNativePlatform()) {
    return runAetherSearch(query, lens, antiSeoLevel);
  }
  try {
    const params = new URLSearchParams({ q: query, lens, antiSeo: antiSeoLevel });
    const res = await fetch(`/api/aether/search?${params.toString()}`);
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      return (await res.json()) as SearchResponse;
    }
  } catch {
    // Fall through to client-side engine (e.g. static PWA deployment)
  }
  return runAetherSearch(query, lens, antiSeoLevel);
}

export async function apiSuggest(query: string): Promise<string[]> {
  if (window.vantaAPI) {
    return window.vantaAPI.suggest(query);
  }
  if (Capacitor.isNativePlatform()) {
    return getAetherSuggestions(query);
  }
  try {
    const res = await fetch(`/api/aether/suggest?q=${encodeURIComponent(query)}`);
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      const data = (await res.json()) as { suggestions?: string[] };
      return data.suggestions || [];
    }
  } catch {
    // Fall through to client-side suggestions
  }
  return getAetherSuggestions(query);
}

export async function apiFetchReader(url: string): Promise<ReaderArticle> {
  if (window.vantaAPI) {
    return window.vantaAPI.fetchReader(url);
  }
  if (Capacitor.isNativePlatform()) {
    return fetchReaderArticle(url);
  }
  try {
    const res = await fetch(`/api/aether/reader?url=${encodeURIComponent(url)}`);
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      return (await res.json()) as ReaderArticle;
    }
  } catch {
    // Fall through to client-side reader
  }
  return fetchReaderArticle(url);
}

export async function openExternalUrl(url: string): Promise<void> {
  if (window.vantaAPI) {
    await window.vantaAPI.openExternal(url);
    return;
  }
  if (Capacitor.isNativePlatform()) {
    await Browser.open({ url, toolbarColor: '#040407' });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function useVantaStore() {
  const isElectron = Boolean(window.vantaAPI?.isElectron);

  const initialVault = useMemo(() => loadWebVault(), []);
  const [vault, setVault] = useState<VaultSnapshot>(initialVault);
  const [activeOrbit, setActiveOrbit] = useState<OrbitId>(initialVault.settings.defaultOrbit || 'aether');
  const [tabs, setTabs] = useState<BrowserTab[]>(() => [
    makeTab('aether://newtab', 'aether', undefined, initialVault.settings.language),
  ]);
  const [activeTabId, setActiveTabId] = useState<string>(() => '');
  const [splitTabId, setSplitTabId] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [tabHistoryMap, setTabHistoryMap] = useState<Record<string, { stack: string[]; index: number }>>({});
  const [isMaximized, setIsMaximized] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  }, []);

  // Ensure valid activeTabId
  const currentActiveTabId = useMemo(() => {
    if (tabs.some((t) => t.id === activeTabId)) return activeTabId;
    const orbitTab = tabs.find((t) => t.orbit === activeOrbit);
    return orbitTab?.id || tabs[0]?.id || '';
  }, [tabs, activeTabId, activeOrbit]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === currentActiveTabId) || tabs[0],
    [tabs, currentActiveTabId],
  );

  const splitTab = useMemo(
    () => (splitTabId && splitTabId !== activeTab?.id ? tabs.find((t) => t.id === splitTabId) || null : null),
    [tabs, splitTabId, activeTab?.id],
  );

  // Sync theme attribute on root element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', vault.settings.theme);
    document.documentElement.lang = vault.settings.language;
  }, [vault.settings.theme, vault.settings.language]);

  // Persist web vault changes
  useEffect(() => {
    if (!isElectron) {
      saveWebVault(vault);
    }
  }, [vault, isElectron]);

  // Load vault & subscribe to events in Electron
  useEffect(() => {
    if (!window.vantaAPI) return;
    window.vantaAPI.getVault().then((snap) => {
      setVault(snap);
    });
    window.vantaAPI.isMaximized().then(setIsMaximized).catch(() => {});

    const unsubShield = window.vantaAPI.onShieldEvent((event) => {
      setVault((prev) => {
        const byCategory = { ...EMPTY_CATEGORIES, ...prev.shieldStats.byCategory };
        let totalBlocked = prev.shieldStats.totalBlocked;
        let totalStripped = prev.shieldStats.totalStripped;
        const topMap = new Map(prev.shieldStats.topDomains.map((d) => [d.domain, { ...d }]));

        if (event.action === 'blocked') {
          totalBlocked += 1;
          byCategory[event.category] = (byCategory[event.category] || 0) + 1;
          if (event.orbit !== 'ghost' && event.domain) {
            const existing = topMap.get(event.domain);
            if (existing) existing.count += 1;
            else topMap.set(event.domain, { domain: event.domain, count: 1, category: event.category });
          }
        } else {
          totalStripped += 1;
        }

        return {
          ...prev,
          shieldStats: {
            totalBlocked,
            totalStripped,
            byCategory,
            topDomains: Array.from(topMap.values()).sort((a, b) => b.count - a.count).slice(0, 12),
          },
          recentEvents: [event, ...prev.recentEvents].slice(0, 60),
        };
      });

      setTabs((prevTabs) =>
        prevTabs.map((tab) =>
          tab.orbit === event.orbit && tab.id === currentActiveTabId
            ? {
                ...tab,
                blockedCount: tab.blockedCount + (event.action === 'blocked' ? 1 : 0),
                strippedParamsCount: tab.strippedParamsCount + (event.action === 'stripped' ? 1 : 0),
              }
            : tab,
        ),
      );
    });

    const unsubMax = window.vantaAPI.onWindowMaximizedChange(setIsMaximized);

    return () => {
      unsubShield();
      unsubMax();
    };
  }, [currentActiveTabId]);

  const recordHistory = useCallback(
    (url: string, title: string, orbit: OrbitId) => {
      if (orbit === 'ghost' || url === 'aether://newtab') return;
      if (window.vantaAPI) {
        window.vantaAPI.recordHistory({ url, title, orbit }).catch(() => {});
      }
      setVault((prev) => {
        const nextEntry: HistoryEntry = {
          id: uid('hist'),
          url,
          title,
          orbit,
          visitedAt: Date.now(),
        };
        const filtered = prev.history.filter((h) => !(h.url === url && Date.now() - h.visitedAt < 10000));
        return { ...prev, history: [nextEntry, ...filtered].slice(0, 150) };
      });
    },
    [],
  );

  const openTab = useCallback(
    (rawUrl = 'aether://newtab', options?: { orbit?: OrbitId; activate?: boolean; parentId?: string; asSplit?: boolean }) => {
      const targetOrbit = options?.orbit || activeOrbit;
      const resolved = resolveOmniboxInput(rawUrl, vault.settings.defaultLens).url;
      const tab = makeTab(resolved, targetOrbit, options?.parentId, vault.settings.language);
      setTabs((prev) => [...prev, tab]);
      setTabHistoryMap((prev) => ({ ...prev, [tab.id]: { stack: [resolved], index: 0 } }));
      if (options?.asSplit) {
        setSplitTabId(tab.id);
      } else if (options?.activate !== false) {
        setActiveOrbit(targetOrbit);
        setActiveTabId(tab.id);
      }
      recordHistory(resolved, tab.title, targetOrbit);
      return tab.id;
    },
    [activeOrbit, vault.settings.defaultLens, vault.settings.language, recordHistory],
  );

  // Listen to popups intercepted by Electron main process
  useEffect(() => {
    if (!window.vantaAPI) return;
    return window.vantaAPI.onOpenUrlInTab((url) => {
      openTab(url, { orbit: activeOrbit, activate: true, parentId: activeTab?.id });
    });
  }, [openTab, activeOrbit, activeTab?.id]);

  const navigateTab = useCallback(
    (tabId: string, rawInput: string) => {
      const resolved = resolveOmniboxInput(rawInput, vault.settings.defaultLens).url;
      const tab = tabs.find((t) => t.id === tabId);
      const orbit = tab?.orbit || activeOrbit;
      const nextTitle = labelForUrl(resolved, vault.settings.language);

      setTabHistoryMap((prev) => {
        const entry = prev[tabId] || { stack: [tab?.url || 'aether://newtab'], index: 0 };
        const trimmed = entry.stack.slice(0, entry.index + 1);
        if (trimmed[trimmed.length - 1] !== resolved) {
          trimmed.push(resolved);
        }
        return { ...prev, [tabId]: { stack: trimmed, index: trimmed.length - 1 } };
      });

      setTabs((prev) =>
        prev.map((item) => {
          if (item.id !== tabId) return item;
          return {
            ...item,
            url: resolved,
            title: nextTitle,
            canGoBack: true,
            canGoForward: false,
            lastActiveAt: Date.now(),
          };
        }),
      );

      recordHistory(resolved, nextTitle, orbit);
    },
    [tabs, activeOrbit, vault.settings.defaultLens, vault.settings.language, recordHistory],
  );

  const navigateActive = useCallback(
    (rawInput: string) => {
      if (!activeTab) return;
      navigateTab(activeTab.id, rawInput);
    },
    [activeTab, navigateTab],
  );

  const goBack = useCallback(
    (tabId: string) => {
      const entry = tabHistoryMap[tabId];
      if (!entry || entry.index <= 0) return;
      const newIndex = entry.index - 1;
      const targetUrl = entry.stack[newIndex];
      setTabHistoryMap((prev) => ({ ...prev, [tabId]: { ...entry, index: newIndex } }));
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId
            ? {
                ...t,
                url: targetUrl,
                title: labelForUrl(targetUrl, vault.settings.language),
                canGoBack: newIndex > 0,
                canGoForward: newIndex < entry.stack.length - 1,
              }
            : t,
        ),
      );
    },
    [tabHistoryMap, vault.settings.language],
  );

  const goForward = useCallback(
    (tabId: string) => {
      const entry = tabHistoryMap[tabId];
      if (!entry || entry.index >= entry.stack.length - 1) return;
      const newIndex = entry.index + 1;
      const targetUrl = entry.stack[newIndex];
      setTabHistoryMap((prev) => ({ ...prev, [tabId]: { ...entry, index: newIndex } }));
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId
            ? {
                ...t,
                url: targetUrl,
                title: labelForUrl(targetUrl, vault.settings.language),
                canGoBack: newIndex > 0,
                canGoForward: newIndex < entry.stack.length - 1,
              }
            : t,
        ),
      );
    },
    [tabHistoryMap, vault.settings.language],
  );

  const updateTabMeta = useCallback((tabId: string, patch: Partial<BrowserTab>) => {
    setTabs((prev) => prev.map((t) => (t.id === tabId ? { ...t, ...patch } : t)));
  }, []);

  const closeTab = useCallback(
    (tabId: string) => {
      if (splitTabId === tabId) setSplitTabId(null);
      setTabs((prev) => {
        const remaining = prev.filter((t) => t.id !== tabId);
        if (remaining.length === 0) {
          const fresh = makeTab('aether://newtab', activeOrbit, undefined, vault.settings.language);
          setActiveTabId(fresh.id);
          return [fresh];
        }
        if (tabId === currentActiveTabId) {
          const sameOrbit = remaining.filter((t) => t.orbit === activeOrbit);
          const next = sameOrbit[sameOrbit.length - 1] || remaining[remaining.length - 1];
          setActiveTabId(next.id);
          setActiveOrbit(next.orbit);
        }
        return remaining;
      });
    },
    [splitTabId, activeOrbit, currentActiveTabId, vault.settings.language],
  );

  const switchOrbit = useCallback(
    (orbit: OrbitId) => {
      setActiveOrbit(orbit);
      const existing = tabs.filter((t) => t.orbit === orbit);
      if (existing.length > 0) {
        const latest = [...existing].sort((a, b) => b.lastActiveAt - a.lastActiveAt)[0];
        setActiveTabId(latest.id);
      } else {
        openTab('aether://newtab', { orbit, activate: true });
      }
    },
    [tabs, openTab],
  );

  const focusTab = useCallback((tabId: string) => {
    const target = tabs.find((t) => t.id === tabId);
    if (!target) return;
    setActiveOrbit(target.orbit);
    setActiveTabId(target.id);
    setTabs((prev) => prev.map((t) => (t.id === tabId ? { ...t, lastActiveAt: Date.now() } : t)));
  }, [tabs]);

  const toggleSplitView = useCallback(() => {
    if (splitTabId) {
      setSplitTabId(null);
      return;
    }
    const candidate = tabs.find((t) => t.id !== activeTab?.id);
    if (candidate) {
      setSplitTabId(candidate.id);
    } else {
      openTab('aether://search?q=privacy+anti-fingerprinting+browser', { orbit: activeOrbit, asSplit: true });
    }
  }, [splitTabId, tabs, activeTab?.id, openTab, activeOrbit]);

  const saveSettings = useCallback(
    (next: VantaSettings) => {
      setVault((prev) => ({ ...prev, settings: next }));
      if (window.vantaAPI) {
        window.vantaAPI.saveSettings(next).catch(() => {});
      }
    },
    [],
  );

  const toggleBookmark = useCallback(
    (url: string, title: string, orbit: OrbitId = activeOrbit) => {
      const existing = vault.bookmarks.find((b) => b.url === url);
      if (existing) {
        if (window.vantaAPI) {
          window.vantaAPI.removeBookmark(existing.id).then((list) => {
            setVault((prev) => ({ ...prev, bookmarks: list }));
          });
        } else {
          setVault((prev) => ({ ...prev, bookmarks: prev.bookmarks.filter((b) => b.id !== existing.id) }));
        }
        return false;
      }
      const newItem = { url, title: title || labelForUrl(url, vault.settings.language), orbit };
      if (window.vantaAPI) {
        window.vantaAPI.addBookmark(newItem).then((list) => {
          setVault((prev) => ({ ...prev, bookmarks: list }));
        });
      } else {
        setVault((prev) => ({
          ...prev,
          bookmarks: [{ ...newItem, id: uid('bm'), createdAt: Date.now() }, ...prev.bookmarks],
        }));
      }
      return true;
    },
    [vault.bookmarks, vault.settings.language, activeOrbit],
  );

  const clearHistory = useCallback((orbit?: OrbitId) => {
    if (window.vantaAPI) {
      window.vantaAPI.clearHistory(orbit).catch(() => {});
    }
    setVault((prev) => ({
      ...prev,
      history: orbit ? prev.history.filter((h) => h.orbit !== orbit) : [],
    }));
  }, []);

  const vaporizeGhost = useCallback(async () => {
    if (window.vantaAPI) {
      await window.vantaAPI.vaporizeGhost();
    }
    setTabs((prev) => {
      const nonGhost = prev.filter((t) => t.orbit !== 'ghost');
      if (nonGhost.length === 0) {
        const fresh = makeTab('aether://newtab', 'aether', undefined, vault.settings.language);
        setActiveOrbit('aether');
        setActiveTabId(fresh.id);
        return [fresh];
      }
      if (activeOrbit === 'ghost') {
        setActiveOrbit('aether');
        setActiveTabId(nonGhost[nonGhost.length - 1].id);
      }
      return nonGhost;
    });
    setVault((prev) => ({
      ...prev,
      recentEvents: prev.recentEvents.filter((e) => e.orbit !== 'ghost'),
    }));
    showToast(vault.settings.language === 'ru' ? 'Сессия Ghost полностью стёрта из памяти' : 'Ghost session wiped from memory');
  }, [activeOrbit, vault.settings.language, showToast]);

  const recordSyntheticShieldEvent = useCallback((event: ShieldEvent) => {
    setVault((prev) => {
      const byCategory = { ...prev.shieldStats.byCategory };
      let totalBlocked = prev.shieldStats.totalBlocked;
      let totalStripped = prev.shieldStats.totalStripped;
      if (event.action === 'blocked') {
        totalBlocked += 1;
        byCategory[event.category] = (byCategory[event.category] || 0) + 1;
      } else {
        totalStripped += 1;
      }
      return {
        ...prev,
        shieldStats: { ...prev.shieldStats, totalBlocked, totalStripped, byCategory },
        recentEvents: [event, ...prev.recentEvents].slice(0, 60),
      };
    });
  }, []);

  // Global keyboard shortcuts (Ctrl/Cmd+K, Ctrl/Cmd+T, Ctrl/Cmd+W, Ctrl/Cmd+\)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      } else if (mod && e.key.toLowerCase() === 't') {
        e.preventDefault();
        openTab('aether://newtab', { orbit: activeOrbit });
      } else if (mod && e.key.toLowerCase() === 'w') {
        if (activeTab) {
          e.preventDefault();
          closeTab(activeTab.id);
        }
      } else if (mod && e.key === '\\') {
        e.preventDefault();
        toggleSplitView();
      } else if (e.key === 'Escape' && commandOpen) {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openTab, closeTab, activeOrbit, activeTab, toggleSplitView, commandOpen]);

  return {
    isElectron,
    isMaximized,
    vault,
    orbitProfile: ORBITS[activeOrbit],
    activeOrbit,
    tabs,
    activeTab,
    splitTab,
    commandOpen,
    toast,
    setCommandOpen,
    setSplitTabId,
    showToast,
    openTab,
    navigateTab,
    navigateActive,
    goBack,
    goForward,
    updateTabMeta,
    closeTab,
    switchOrbit,
    focusTab,
    toggleSplitView,
    saveSettings,
    toggleBookmark,
    clearHistory,
    vaporizeGhost,
    recordSyntheticShieldEvent,
  };
}
