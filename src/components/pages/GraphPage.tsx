import { useMemo, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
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
  const height = 580;

  const { nodes, edges } = useMemo(() => {
    const orbitCenters: Record<OrbitId, { x: number; y: number }> = {
      aether: { x: 520, y: 265 },
      work: { x: 245, y: 355 },
      ghost: { x: 795, y: 355 },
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
        sublabel: profile.ephemeral ? (language === 'ru' ? 'Только в памяти' : 'RAM only') : (language === 'ru' ? 'Профиль' : 'Profile'),
        orbit: orbitId,
        color: profile.color,
        x: oPos.x,
        y: oPos.y,
      });

      const oTabs = tabs.filter((tab) => tab.orbit === orbitId);
      oTabs.forEach((tab, i) => {
        const angle = (i / Math.max(1, oTabs.length)) * Math.PI * 2 - Math.PI / 2;
        const radius = 126 + (i % 2) * 26;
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
        const radius = 210;
        const id = `bm_${bm.id}`;
        const pos = overrides[id] || {
          x: Math.min(width - 70, Math.max(70, oPos.x + Math.cos(angle) * radius)),
          y: Math.min(height - 60, Math.max(60, oPos.y + Math.sin(angle) * (radius * 0.65))),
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
  }, [tabs, bookmarks, filterOrbit, overrides, language]);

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
    <div className="chrome-canvas flex h-full w-full flex-col overflow-hidden p-4 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold chrome-text">{copy.graph}</h1>
          <p className="text-xs chrome-text-muted">
            {language === 'ru'
              ? 'Перетаскивайте узлы, двойной клик — открыть вкладку или закладку.'
              : 'Drag nodes to rearrange; double-click to open a tab or bookmark.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'aether', 'work', 'ghost'] as const).map((id) => (
            <button
              key={id}
              onClick={() => setFilterOrbit(id)}
              className="rounded-lg border px-3 py-1 text-xs font-medium transition"
              style={{
                borderColor: filterOrbit === id ? 'var(--link-color)' : 'var(--border-subtle)',
                backgroundColor: filterOrbit === id ? 'var(--bg-hover)' : 'transparent',
                color: filterOrbit === id ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              {id === 'all' ? (language === 'ru' ? 'Все' : 'All') : ORBITS[id].name}
            </button>
          ))}
          <button
            onClick={() => setOverrides({})}
            className="chrome-hover rounded-lg border px-3 py-1 text-xs chrome-text-secondary"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {language === 'ru' ? 'Сброс' : 'Reset'}
          </button>
        </div>
      </div>

      <div className="chrome-surface relative min-h-0 flex-1 overflow-hidden rounded-xl">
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
                stroke="var(--border-strong)"
                strokeWidth={edge.dashed ? 1 : 1.5}
                strokeDasharray={edge.dashed ? '4 4' : undefined}
              />
            );
          })}

          {nodes.map((node) => {
            const isOrbit = node.kind === 'orbit';
            const isBookmark = node.kind === 'bookmark';
            const isCurrent = node.tabId === activeTabId;
            const r = isOrbit ? 36 : isBookmark ? 11 : isCurrent ? 18 : 14;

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
                <circle
                  r={r}
                  fill="var(--bg-canvas)"
                  stroke={node.color}
                  strokeWidth={isOrbit || isCurrent ? 2 : 1.4}
                />
                {isOrbit ? (
                  <text y={4} textAnchor="middle" fill="var(--text-primary)" fontSize={11} fontWeight={600}>
                    {node.label}
                  </text>
                ) : (
                  <>
                    <circle r={isBookmark ? 3 : 4} fill={node.color} />
                    <text
                      y={r + 15}
                      textAnchor="middle"
                      fill="var(--text-primary)"
                      fontSize={10.5}
                    >
                      {node.label}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>

        {selected && (
          <div className="chrome-surface animate-aether-in absolute bottom-3 right-3 w-64 rounded-xl p-3 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase chrome-text-muted">{ORBITS[selected.orbit].name}</div>
                <div className="mt-0.5 truncate text-sm font-semibold chrome-text">{selected.label}</div>
                <div className="truncate text-[11px] chrome-text-muted">{selected.sublabel}</div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="chrome-hover rounded p-1 chrome-text-muted"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-2.5 flex gap-2">
              {selected.tabId && (
                <>
                  <button
                    onClick={() => onFocusTab(selected.tabId!)}
                    className="flex-1 rounded-lg py-1.5 text-xs font-medium"
                    style={{ backgroundColor: 'var(--link-color)', color: '#0b0c10' }}
                  >
                    {language === 'ru' ? 'Перейти' : 'Focus'}
                  </button>
                  <button
                    onClick={() => {
                      onCloseTab(selected.tabId!);
                      setSelected(null);
                    }}
                    className="chrome-input chrome-hover rounded-lg px-3 py-1.5 text-xs"
                  >
                    {language === 'ru' ? 'Закрыть' : 'Close'}
                  </button>
                </>
              )}
              {selected.kind === 'bookmark' && selected.url && (
                <button
                  onClick={() => onOpenUrl(selected.url!)}
                  className="flex-1 rounded-lg py-1.5 text-xs font-medium"
                  style={{ backgroundColor: 'var(--link-color)', color: '#0b0c10' }}
                >
                  {language === 'ru' ? 'Открыть' : 'Open'}
                </button>
              )}
              {selected.kind === 'orbit' && (
                <button
                  onClick={() => onNewTab(selected.orbit)}
                  className="chrome-input chrome-hover flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium"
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
