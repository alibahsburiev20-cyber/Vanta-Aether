export type OrbitId = 'aether' | 'work' | 'ghost';

export type SearchLens = 'all' | 'images' | 'videos' | 'news';

export type AuroraTheme = 'glacier' | 'nebula' | 'solar' | 'emerald';

export type Language = 'ru' | 'en';

export type TrackerCategory = 'analytics' | 'ads' | 'fingerprint' | 'telemetry' | 'social';

export interface OrbitProfile {
  id: OrbitId;
  name: string;
  color: string;
  glow: string;
  partition: string;
  ephemeral: boolean;
  description: {
    ru: string;
    en: string;
  };
}

export interface BrowserTab {
  id: string;
  url: string;
  title: string;
  orbit: OrbitId;
  favicon?: string;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  blockedCount: number;
  strippedParamsCount: number;
  parentId?: string;
  createdAt: number;
  lastActiveAt: number;
  searchQuery?: string;
  searchLens?: SearchLens;
  pinned?: boolean;
}

export interface BookmarkItem {
  id: string;
  url: string;
  title: string;
  orbit: OrbitId;
  tag?: string;
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  url: string;
  title: string;
  orbit: OrbitId;
  visitedAt: number;
}

export interface ShieldEvent {
  id: string;
  tabId?: string;
  domain: string;
  url: string;
  category: TrackerCategory;
  orbit: OrbitId;
  action: 'blocked' | 'stripped';
  timestamp: number;
  detail?: string;
}

export interface ShieldSettings {
  enabled: boolean;
  blockAds: boolean;
  blockAnalytics: boolean;
  blockFingerprinting: boolean;
  blockTelemetry: boolean;
  blockSocialTrackers: boolean;
  stripTrackingParams: boolean;
  strictAntiSeo: boolean;
}

export type WallpaperId = 'none' | 'mountain' | 'ocean' | 'dunes' | 'aurora' | 'light';

export interface VantaSettings {
  language: Language;
  theme: AuroraTheme;
  wallpaper?: WallpaperId;
  defaultLens: SearchLens;
  defaultOrbit: OrbitId;
  railExpanded: boolean;
  ambientParticles: boolean;
  shield: ShieldSettings;
  antiSeoLevel: 'balanced' | 'strict' | 'maximum';
}

export type ResultCluster = 'official' | 'docs' | 'code' | 'research' | 'reference' | 'community' | 'web';

export type ResultOrigin = 'live' | 'index';

export interface SignalBreakdown {
  total: number;
  relevance: number;
  trust: number;
  cleanliness: number;
  freshness: number;
  depth: number;
}

export interface SearchResult {
  id: string;
  title: string;
  url: string;
  domain: string;
  snippet: string;
  provider: string;
  origin: ResultOrigin;
  cluster: ResultCluster;
  language: 'ru' | 'en' | 'other';
  signal: SignalBreakdown;
  publishedAt?: string;
  stars?: number;
  citations?: number;
  tags: string[];
}

export interface SynthesisFact {
  text: string;
  sourceIndex: number;
  sourceDomain: string;
  sourceUrl: string;
}

export interface KnowledgeGraphNode {
  id: string;
  label: string;
  type: 'query' | 'cluster' | 'source' | 'concept';
  url?: string;
  score?: number;
  cluster?: ResultCluster;
  color: string;
}

export interface KnowledgeGraphEdge {
  from: string;
  to: string;
  weight: number;
}

export interface ProviderStatus {
  name: string;
  status: 'ok' | 'empty' | 'unavailable';
  count: number;
  latencyMs: number;
  origin: ResultOrigin;
}

export interface ImageResult {
  id: string;
  title: string;
  imageUrl: string;
  thumbnailUrl: string;
  sourceUrl: string;
  domain: string;
  width?: number;
  height?: number;
  provider: string;
}

export interface VideoResult {
  id: string;
  title: string;
  url: string;
  thumbnailUrl: string;
  channel: string;
  duration?: string;
  published?: string;
  views?: string;
  domain: string;
  provider: string;
}

export interface NewsResult {
  id: string;
  title: string;
  url: string;
  domain: string;
  source: string;
  snippet: string;
  publishedAt?: string;
  thumbnailUrl?: string;
  provider: string;
}

export interface WikiCard {
  title: string;
  extract: string;
  url: string;
  thumbnailUrl?: string;
}

export interface SearchResponse {
  query: string;
  lens: SearchLens;
  detectedLang: 'ru' | 'en';
  tookMs: number;
  mode: 'hybrid-live' | 'live' | 'index-fallback';
  totalRaw: number;
  seoFilteredCount: number;
  trackersRemovedCount: number;
  duplicatesRemovedCount: number;
  results: SearchResult[];
  images?: ImageResult[];
  videos?: VideoResult[];
  news?: NewsResult[];
  wikiCard?: WikiCard;
  synthesis: {
    summary: string;
    facts: SynthesisFact[];
    confidence: number;
  };
  clusters: Record<ResultCluster, number>;
  relatedQueries: string[];
  graph: {
    nodes: KnowledgeGraphNode[];
    edges: KnowledgeGraphEdge[];
  };
  providers: ProviderStatus[];
}

export interface ReaderArticle {
  url: string;
  domain: string;
  title: string;
  excerpt: string;
  content: string[];
  readingTimeMin: number;
  blockedElements: number;
  fetchedAt: number;
  live: boolean;
}

export interface VaultSnapshot {
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  settings: VantaSettings;
  shieldStats: {
    totalBlocked: number;
    totalStripped: number;
    byCategory: Record<TrackerCategory, number>;
    topDomains: Array<{ domain: string; count: number; category: TrackerCategory }>;
  };
  recentEvents: ShieldEvent[];
}

export interface VantaElectronAPI {
  isElectron: true;
  platform: string;
  appVersion: string;
  search: (query: string, lens: SearchLens, antiSeoLevel?: VantaSettings['antiSeoLevel']) => Promise<SearchResponse>;
  suggest: (query: string) => Promise<string[]>;
  fetchReader: (url: string) => Promise<ReaderArticle>;
  getVault: () => Promise<VaultSnapshot>;
  saveSettings: (settings: VantaSettings) => Promise<VantaSettings>;
  addBookmark: (item: Omit<BookmarkItem, 'id' | 'createdAt'>) => Promise<BookmarkItem[]>;
  removeBookmark: (id: string) => Promise<BookmarkItem[]>;
  recordHistory: (item: Omit<HistoryEntry, 'id' | 'visitedAt'>) => Promise<void>;
  clearHistory: (orbit?: OrbitId) => Promise<void>;
  vaporizeGhost: () => Promise<{ wiped: boolean; timestamp: number }>;
  openExternal: (url: string) => Promise<void>;
  windowAction: (action: 'minimize' | 'maximize' | 'close') => Promise<void>;
  isMaximized: () => Promise<boolean>;
  onShieldEvent: (callback: (event: ShieldEvent) => void) => () => void;
  onOpenUrlInTab: (callback: (url: string) => void) => () => void;
  onWindowMaximizedChange: (callback: (maximized: boolean) => void) => () => void;
}
