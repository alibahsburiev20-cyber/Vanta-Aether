import { useMemo, useRef, useState } from 'react';
import { Network, Plus, Sparkles, X } from 'lucide-react';
import { ORBITS } from '../../core/blocklist';
import type { BookmarkItem, BrowserTab, Language, OrbitId } from '../../core/types';
import { extractDomain, truncate } from '../../core/utils';
import { t } from '../../i18n';

interface GraphPageProps {
  tabs: BrowserTab[];
  bookmarks: BookmarkItem[];
  activeTabId: string;
  language: Language;
  onFocusTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onOpenUrl: (url: string) => void;
  onNewTab: (orbit: OrbitId) => void;
}

interface PositionedNode {
  id: string;
  kind: 'orbit' | 'tab' | 'bookmark';
  label: string;
  sublabel: string;
  orbit: OrbitId;
  color: string;
  x: number;
  y: number;
  tabId?: string;
  url?: string;
}

export function GraphPage({
  tabs,
  bookmarks,
  activeTabId,
  language,
  onFocusTab,
  onCloseTab,
  onOpenUrl,
  onNewTab,
}: GraphPageProps) {
  const copy = t(language);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [filterOrbit, setFilterOrbit] = useState<OrbitId | 'all'>('all');
  const [overrides, setOverrides] = useState<Record<string, { x: number; y: number }>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<PositionedNode | null>(null);

  const width = 1040;
  const height = 600;

  const { nodes, edges } = useMemo(() => {
    const orbitCenters: Record<OrbitId, { x: number; y: number }> = {
      aether: { x: 520, y: 270 },
      work: { x: 250, y: 360 },
      ghost: { x: 790, y: 360 },
    };

    const resultNodes: PositionedNode[] = [];
    const resultEdges: Array<{ from: string; to: string; color: string; dashed?: boolean }> = [];

    (['aether', 'work', 'ghost'] as OrbitId[]).forEach((orbitId) => {
      if (filterOrbit !== 'all' && filterOrbit !== orbitId) return;
      const profile = ORBITS[orbitId];
      const base = orbitCenters[orbitId];
      const oPos = overrides[`orbit_${orbitId}`] || base;
      resultNodes.push({
        id: `orbit_${orbitId}`,
        kind: 'orbit',
        label: profile.name,
        sublabel: profile.ephemeral ? 'RAM ONLY' : profile.partition,
        orbit: orbitId,
        color: profile.color,
        x: oPos.x,
        y: oPos.y,
      });

      const oTabs = tabs.filter((tab) => tab.orbit === orbitId);
      oTabs.forEach((tab, i) => {
        const angle = (i / Math.max(1, oTabs.length)) * Math.PI * 2 - Math.PI / 2;
        const radius = 128 + (i % 2) * 28;
        const id = `tab_${tab.id}`;
        const pos = overrides[id] || {
          x: oPos.x + Math.cos(angle) * radius,
          y: oPos.y + Math.sin(angle) * radius,
        };
        resultNodes.push({
          id,
          kind: 'tab',
          label: truncate(tab.title, 20),
          sublabel: extractDomain(tab.url),
          orbit: orbitId,
          color: profile.color,
          x: pos.x,
          y: pos.y,
          tabId: tab.id,
          url: tab.url,
        });
        resultEdges.push({
          from: tab.parentId && oTabs.some((t) => t.id === tab.parentId) ? `tab_${tab.parentId}` : `orbit_${orbitId}`,
          to: id,
          color: profile.color,
        });
      });

      const oBookmarks = bookmarks.filter((bm) => bm.orbit === orbitId).slice(0, 4);
      oBookmarks.forEach((bm, i) => {
        const angle = (i / Math.max(1, oBookmarks.length)) * Math.PI * 1.4 + Math.PI * 0.8;
        const radius = 215;
        const id = `bm_${bm.id}`;
        const pos = overrides[id] || {
          x: Math.min(width - 70, Math.max(70, oPos.x + Math.cos(angle) * radius)),
          y: Math.min(height - 60, Math.max(60, oPos.y + Math.sin(angle) * (radius * 0.68))),
        };
        resultNodes.push({
          id,
          kind: 'bookmark',
          label: truncate(bm.title, 18),
          sublabel: extractDomain(bm.url),
          orbit: orbitId,
          color: profile.color,
          x: pos.x,
          y: pos.y,
          url: bm.url,
        });
        resultEdges.push({ from: `orbit_${orbitId}`, to: id, color: profile.color, dashed: true });
      });
    });

    return { nodes: resultNodes, edges: resultEdges };
  }, [tabs, bookmarks, filterOrbit, overrides]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * width;
    const y = ((e.clientY - rect.top) / rect.height) * height;
    setOverrides((prev) => ({
      ...prev,
      [draggingId]: {
        x: Math.max(48, Math.min(width - 48, x)),
        y: Math.max(48, Math.min(height - 48, y)),
      },
    }));
  };

  return (
    <div className="vanta-grid-bg flex h-full w-full flex-col overflow-hidden p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Network className="h-4.5 w-4.5 text-aether-accent" />
            <h1 className="text-lg font-semibold text-white">{copy.graph}</h1>
          </div>
          <p className="mt-0.5 text-xs text-vanta-muted">
            {language === 'ru'
              ? 'Перетаскивайте узлы, чтобы организовать созвездия вкладок и орбит.'
              : 'Drag nodes freely to organize tab constellations across orbits.'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(['all', 'aether', 'work', 'ghost'] as const).map((id) => (
            <button
              key={id}
              onClick={() => setFilterOrbit(id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                filterOrbit === id
                  ? 'bg-white/12 text-white ring-1 ring-white/20'
                  : 'bg-white/[0.03] text-vanta-muted hover:text-white'
              }`}
            >
              {id === 'all' ? (language === 'ru' ? 'Все' : 'All') : ORBITS[id].name}
            </button>
          ))}
          <button
            onClick={() => setOverrides({})}
            className="ml-1 rounded-full border border-white/[0.08] px-3 py-1 text-xs text-vanta-muted transition hover:text-white"
          >
            {language === 'ru' ? 'Сброс' : 'Reset'}
          </button>
        </div>
      </div>

      {/* Interactive SVG Constellation Canvas */}
      <div className="vanta-glass relative min-h-0 flex-1 overflow-hidden rounded-2xl">
        <div className="vanta-dot-matrix pointer-events-none absolute inset-0 opacity-40" />

        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="h-full w-full select-none"
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDraggingId(null)}
          onPointerLeave={() => setDraggingId(null)}
        >
          {edges.map((edge, i) => {
            const from = nodeMap.get(edge.from);
            const to = nodeMap.get(edge.to);
            if (!from || !to) return null;
            return (
              <line
                key={i}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={`${edge.color}${edge.dashed ? '36' : '66'}`}
                strokeWidth={edge.dashed ? 1 : 1.6}
                strokeDasharray={edge.dashed ? '4 5' : undefined}
              />
            );
          })}

          {nodes.map((node) => {
            const isOrbit = node.kind === 'orbit';
            const isBookmark = node.kind === 'bookmark';
            const isCurrent = node.tabId === activeTabId;
            const r = isOrbit ? 34 : isBookmark ? 12 : isCurrent ? 20 : 16;

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setDraggingId(node.id);
                  setSelected(node);
                }}
                onDoubleClick={() => {
                  if (node.tabId) onFocusTab(node.tabId);
                  else if (node.url) onOpenUrl(node.url);
                  else if (node.kind === 'orbit') onNewTab(node.orbit);
                }}
              >
                {(isOrbit || isCurrent) && (
                  <circle r={r + 10} fill={`${node.color}16`} />
                )}
                <circle
                  r={r}
                  fill={isOrbit ? '#0a0d16' : '#080a12'}
                  stroke={node.color}
                  strokeWidth={isOrbit || isCurrent ? 2.2 : 1.3}
                  strokeOpacity={isBookmark ? 0.65 : 1}
                />
                {isOrbit && (
                  <text y={4} textAnchor="middle" fill="#fff" fontSize={12} fontWeight={600}>
                    {node.label}
                  </text>
                )}
                {!isOrbit && (
                  <>
                    <circle r={isBookmark ? 3 : 4.5} fill={node.color} />
                    <text
                      y={r + 15}
                      textAnchor="middle"
                      fill={isCurrent ? '#ffffff' : '#cbd5e1'}
                      fontSize={10.5}
                      fontFamily="Inter, sans-serif"
                    >
                      {node.label}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>

        {/* Inspector Pill */}
        {selected && (
          <div className="vanta-glass animate-aether-in absolute bottom-4 right-4 flex w-72 flex-col gap-2 rounded-2xl p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase" style={{ color: selected.color }}>
                  <Sparkles className="h-3 w-3" />
                  {selected.kind} · {selected.orbit}
                </div>
                <div className="mt-1 truncate text-sm font-semibold text-white">{selected.label}</div>
                <div className="truncate font-mono text-[10px] text-vanta-faint">{selected.sublabel}</div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="rounded-lg p-1 text-vanta-muted hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex gap-2">
              {selected.tabId && (
                <>
                  <button
                    onClick={() => onFocusTab(selected.tabId!)}
                    className="flex-1 rounded-xl bg-aether-accent/18 py-1.5 text-xs font-medium text-white ring-1 ring-aether-accent/40 hover:bg-aether-accent/28"
                  >
                    {language === 'ru' ? 'Перейти' : 'Focus'}
                  </button>
                  <button
                    onClick={() => {
                      onCloseTab(selected.tabId!);
                      setSelected(null);
                    }}
                    className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-200 hover:bg-rose-500/20"
                  >
                    {language === 'ru' ? 'Закрыть' : 'Close'}
                  </button>
                </>
              )}
              {selected.kind === 'bookmark' && selected.url && (
                <button
                  onClick={() => onOpenUrl(selected.url!)}
                  className="flex-1 rounded-xl bg-aether-accent/18 py-1.5 text-xs font-medium text-white ring-1 ring-aether-accent/40 hover:bg-aether-accent/28"
                >
                  {language === 'ru' ? 'Открыть' : 'Open'}
                </button>
              )}
              {selected.kind === 'orbit' && (
                <button
                  onClick={() => onNewTab(selected.orbit)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 py-1.5 text-xs font-medium text-white hover:bg-white/15"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {copy.newTab}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
