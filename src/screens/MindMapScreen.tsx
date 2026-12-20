import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minus,
  Network,
  Plus,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import type { FolioStore } from '../hooks/useFolioStore';
import { ModalShell } from '../components/ModalShell';
import { ClearFilterChip } from '../components/MarkdownToolbar';
import { PWAInstallButton } from '../components/PWAInstallButton';

const CLUSTER_COLORS_LIGHT = ['#1B4D44', '#B85D3B', '#545B77', '#6E5A3A', '#3B6E8C'];
const CLUSTER_COLORS_DARK = ['#8FD3C1', '#F0A98A', '#B5BCE2', '#D8BF92', '#8EC5E6'];

export function MindMapScreen({ store }: { store: FolioStore }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 600, h: 500 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [dragging, setDragging] = useState<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const didDragRef = useRef(false);
  const panRef = useRef(pan);
  const zoomRef = useRef(zoom);
  const hasAutoFittedRef = useRef(false);
  const [activeClusterId, setActiveClusterId] = useState<number | null>(null);
  const [showFilterModal, setShowFilterModal] = useState(false);

  useEffect(() => {
    panRef.current = pan;
  }, [pan]);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const graph = store.filteredMindMapGraph;
  const nodeById = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes]);
  const clusterById = useMemo(() => new Map(graph.clusters.map((c) => [c.id, c])), [graph.clusters]);
  const palette = store.isDark ? CLUSTER_COLORS_DARK : CLUSTER_COLORS_LIGHT;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r && r.width > 0 && r.height > 0) setSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Native non-passive wheel listener so preventDefault works cleanly without console warnings
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const curZoom = zoomRef.current;
      const curPan = panRef.current;
      const nextZoom = Math.max(0.2, Math.min(2.8, curZoom * factor));
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const wx = (mx - curPan.x) / curZoom;
      const wy = (my - curPan.y) / curZoom;
      setZoom(nextZoom);
      setPan({ x: mx - wx * nextZoom, y: my - wy * nextZoom });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const fitBounds = useCallback(
    (minX: number, minY: number, maxX: number, maxY: number) => {
      const bw = Math.max(120, maxX - minX);
      const bh = Math.max(120, maxY - minY);
      const nextZoom = Math.max(0.25, Math.min(1.6, Math.min((size.w * 0.84) / bw, (size.h * 0.82) / bh)));
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      setZoom(nextZoom);
      setPan({ x: size.w / 2 - cx * nextZoom, y: size.h / 2 - cy * nextZoom });
    },
    [size.w, size.h]
  );

  const fitAll = useCallback(() => {
    setActiveClusterId(null);
    if (graph.nodes.length === 0) return;
    fitBounds(graph.boundsMinX, graph.boundsMinY, graph.boundsMaxX, graph.boundsMaxY);
  }, [fitBounds, graph]);

  const fitBoundsRef = useRef(fitBounds);
  fitBoundsRef.current = fitBounds;

  useEffect(() => {
    if (graph.nodes.length > 0 && size.w > 0 && size.h > 0) {
      if (!hasAutoFittedRef.current || activeClusterId === null) {
        hasAutoFittedRef.current = true;
        fitBoundsRef.current(graph.boundsMinX, graph.boundsMinY, graph.boundsMaxX, graph.boundsMaxY);
      }
    }
  }, [graph.nodes.length, graph.edges.length, graph.boundsMinX, graph.boundsMinY, graph.boundsMaxX, graph.boundsMaxY, size.w > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomToCluster = (clusterId: number) => {
    const c = graph.clusters.find((x) => x.id === clusterId);
    if (!c) return;
    setActiveClusterId(clusterId);
    fitBounds(c.centerX - c.radius, c.centerY - c.radius, c.centerX + c.radius, c.centerY + c.radius);
  };

  const hasFilters = store.mindMapLinkedOnly || store.mindMapLabelFilters.size > 0;
  const linkedCollectionsCount = graph.clusters.filter((c) => c.isLinkedCollection).length;

  return (
    <div className="flex flex-col h-full bg-[var(--folio-paper)] text-[var(--folio-ink)]">
      {/* Header */}
      <header className="shrink-0 px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-[var(--folio-outline-variant)]/70">
        <div className="min-w-0">
          <h1 className="font-editorial text-[24px] leading-none font-semibold tracking-tight">
            MindMap
          </h1>
          <p className="text-[11px] text-[var(--folio-ink-muted)] mt-1 tabular-nums">
            {linkedCollectionsCount} collection{linkedCollectionsCount === 1 ? '' : 's'} · {graph.edges.length} link
            {graph.edges.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setShowFilterModal(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              hasFilters
                ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] border-[var(--folio-primary)]'
                : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)] hover:border-[var(--folio-primary)]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filter
          </button>
          <button
            type="button"
            onClick={() => void store.refreshAll()}
            className="p-2 rounded-full text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)]"
            aria-label="Refresh graph"
          >
            <RefreshCw className={`w-4 h-4 ${store.isLoadingMindMap ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Active filter chips & cluster zoom strip */}
      {(hasFilters || graph.clusters.length > 0) && (
        <div className="shrink-0 px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-[var(--folio-outline-variant)]/50">
          {hasFilters && (
            <ClearFilterChip
              onClick={() => {
                store.setMindMapLinkedOnly(false);
                store.setMindMapLabelFilters(new Set());
              }}
            />
          )}
          <button
            type="button"
            onClick={fitAll}
            className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
              activeClusterId === null
                ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] border-[var(--folio-primary)]'
                : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)]'
            }`}
          >
            All ({graph.nodes.length})
          </button>
          {graph.clusters.map((cluster) => {
            const color = cluster.colorSlot >= 0 ? palette[cluster.colorSlot % palette.length] : 'var(--folio-ink-subtle)';
            const isSel = activeClusterId === cluster.id;
            return (
              <button
                key={cluster.id}
                type="button"
                onClick={() => zoomToCluster(cluster.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                  isSel
                    ? 'bg-[var(--folio-primary-container)] text-[var(--folio-on-primary-container)] border-[var(--folio-primary)]'
                    : 'bg-[var(--folio-surface-lowest)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)] hover:border-[var(--folio-primary)]'
                }`}
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span className="truncate max-w-[140px]">{cluster.title}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Interactive SVG Canvas */}
      <div
        ref={containerRef}
        className={`relative flex-1 overflow-hidden select-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{
          backgroundImage: `radial-gradient(var(--folio-outline) 1px, transparent 1px)`,
          backgroundSize: '22px 22px',
          backgroundPosition: `${pan.x % 22}px ${pan.y % 22}px`,
        }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          didDragRef.current = false;
          setDragging({ startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y });
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          const dx = e.clientX - dragging.startX;
          const dy = e.clientY - dragging.startY;
          if (Math.hypot(dx, dy) > 5) didDragRef.current = true;
          setPan({ x: dragging.origX + dx, y: dragging.origY + dy });
        }}
        onPointerUp={() => setDragging(null)}
        onPointerCancel={() => setDragging(null)}
      >
        {graph.nodes.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 pointer-events-none">
            <Network className="w-10 h-10 text-[var(--folio-ink-subtle)] mb-2" />
            <p className="font-editorial text-lg font-semibold text-[var(--folio-ink)]">
              {hasFilters ? 'No matching notes in graph' : 'Your knowledge graph is waiting'}
            </p>
            <p className="text-xs text-[var(--folio-ink-muted)] mt-1 max-w-xs">
              Link notes together with <code className="font-mono-code">[[Note Title]]</code> to watch collections emerge.
            </p>
          </div>
        ) : (
          <svg width={size.w} height={size.h} className="block w-full h-full">
            <defs>
              <marker id="folio-arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill={store.isDark ? '#8FD3C1' : '#1B4D44'} fillOpacity="0.6" />
              </marker>
              <marker id="folio-arrow-start" markerWidth="8" markerHeight="6" refX="1" refY="3" orient="auto">
                <polygon points="8 0, 0 3, 8 6" fill={store.isDark ? '#8FD3C1' : '#1B4D44'} fillOpacity="0.6" />
              </marker>
            </defs>

            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {/* Cluster Halos */}
              {graph.clusters.map((cluster) => {
                const color = cluster.colorSlot >= 0 ? palette[cluster.colorSlot % palette.length] : store.isDark ? '#8E8A84' : '#78716C';
                return (
                  <g
                    key={`halo-${cluster.id}`}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (didDragRef.current) return;
                      zoomToCluster(cluster.id);
                    }}
                  >
                    <circle
                      cx={cluster.centerX}
                      cy={cluster.centerY}
                      r={cluster.radius}
                      fill={color}
                      fillOpacity={store.isDark ? 0.08 : 0.06}
                      stroke={color}
                      strokeOpacity={0.35}
                      strokeDasharray={cluster.isLinkedCollection ? '6 5' : '3 6'}
                      strokeWidth={1.5}
                    />
                    <text
                      x={cluster.centerX}
                      y={cluster.centerY - cluster.radius - 10}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="600"
                      fill={color}
                    >
                      {cluster.title} ({cluster.noteIds.length})
                    </text>
                  </g>
                );
              })}

              {/* Edges */}
              {graph.edges.map((edge) => {
                const from = nodeById.get(edge.fromId);
                const to = nodeById.get(edge.toId);
                if (!from || !to) return null;
                const dx = to.x - from.x;
                const dy = to.y - from.y;
                const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
                const ux = dx / dist;
                const uy = dy / dist;
                const sx = from.x + ux * (from.radius + 4);
                const sy = from.y + uy * (from.radius + 4);
                const ex = to.x - ux * (to.radius + 6);
                const ey = to.y - uy * (to.radius + 6);
                const cx = (sx + ex) / 2 - uy * 14;
                const cy = (sy + ey) / 2 + ux * 14;
                const edgeColor = store.isDark ? '#8FD3C1' : '#1B4D44';

                return (
                  <path
                    key={`${edge.fromId}-${edge.toId}`}
                    d={`M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`}
                    fill="none"
                    stroke={edgeColor}
                    strokeOpacity={edge.isBidirectional ? 0.65 : 0.42}
                    strokeWidth={edge.isBidirectional ? 2.2 : 1.5}
                    markerEnd="url(#folio-arrow)"
                    markerStart={edge.isBidirectional ? 'url(#folio-arrow-start)' : undefined}
                  />
                );
              })}

              {/* Nodes */}
              {graph.nodes.map((node) => {
                const cluster = clusterById.get(node.clusterId);
                const color = cluster && cluster.colorSlot >= 0 ? palette[cluster.colorSlot % palette.length] : store.isDark ? '#9E9A94' : '#78716C';
                const isSelected = store.activeNote?.id === node.id;
                const degree = node.incomingCount + node.outgoingCount;
                const label = node.note.title.length > 22 ? `${node.note.title.slice(0, 21)}…` : node.note.title;
                const pillWidth = Math.max(76, Math.ceil(label.length * 7.2 + 28));

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (didDragRef.current) return;
                      void store.openNote(node.note);
                    }}
                  >
                    {degree >= 3 && (
                      <circle r={node.radius + 8} fill={color} fillOpacity={0.14} />
                    )}
                    <circle
                      r={node.radius}
                      fill={isSelected ? color : store.isDark ? '#222120' : '#FFFFFF'}
                      stroke={color}
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    <text
                      y={4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill={isSelected ? (store.isDark ? '#141413' : '#FFFFFF') : color}
                    >
                      {degree > 0 ? degree : '•'}
                    </text>
                    <g transform={`translate(0, ${node.radius + 16})`}>
                      <rect
                        x={-pillWidth / 2}
                        y={-11}
                        width={pillWidth}
                        height={20}
                        rx={10}
                        fill={store.isDark ? '#1C1B1A' : '#FAF7F2'}
                        fillOpacity={0.94}
                        stroke={store.isDark ? '#3A3734' : '#E3DDD4'}
                        strokeWidth={1}
                      />
                      <text
                        y={3}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="600"
                        fill={store.isDark ? '#ECE8E1' : '#1E1D1B'}
                      >
                        {label}
                      </text>
                    </g>
                  </g>
                );
              })}
            </g>
          </svg>
        )}

        {/* Hint pill bottom-left */}
        <div className="pointer-events-none absolute bottom-3.5 left-3.5 px-3 py-1 rounded-full bg-[var(--folio-surface-lowest)]/88 border border-[var(--folio-outline-variant)] text-[10.5px] text-[var(--folio-ink-muted)] backdrop-blur-xs">
          Drag to pan · Scroll to zoom · Tap node to open
        </div>

        {/* Zoom Controls bottom-right */}
        <div className="absolute bottom-3.5 right-3.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.8, z * 1.25))}
            className="w-9 h-9 rounded-xl bg-[var(--folio-surface-lowest)] border border-[var(--folio-outline)] text-[var(--folio-ink)] shadow-sm flex items-center justify-center hover:bg-[var(--folio-surface-container)]"
            title="Zoom in"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.2, z * 0.8))}
            className="w-9 h-9 rounded-xl bg-[var(--folio-surface-lowest)] border border-[var(--folio-outline)] text-[var(--folio-ink)] shadow-sm flex items-center justify-center hover:bg-[var(--folio-surface-container)]"
            title="Zoom out"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={fitAll}
            className="w-9 h-9 rounded-xl bg-[var(--folio-primary)] text-[var(--folio-on-primary)] shadow-sm flex items-center justify-center hover:opacity-90"
            title="Fit all"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>

        {/* No-links tip */}
        {graph.nodes.length > 0 && graph.edges.length === 0 && !hasFilters && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-[var(--folio-secondary-container)] text-[var(--folio-on-secondary-container)] border border-[var(--folio-secondary)]/20 text-[11px] font-medium shadow-xs whitespace-nowrap">
            Tip: Link notes with <code className="font-mono-code">[[Title]]</code> to connect clusters
          </div>
        )}
      </div>

      {/* Filter Modal */}
      <ModalShell
        open={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        title="Filter MindMap"
        maxWidthClass="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                store.setMindMapLinkedOnly(false);
                store.setMindMapLabelFilters(new Set());
              }}
              className="mr-auto text-xs font-semibold text-[var(--folio-secondary)] hover:underline"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setShowFilterModal(false)}
              className="px-4 py-2 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-sm font-semibold"
            >
              Done
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => store.setMindMapLinkedOnly(!store.mindMapLinkedOnly)}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
              store.mindMapLinkedOnly
                ? 'bg-[var(--folio-primary-container)]/50 border-[var(--folio-primary)] text-[var(--folio-on-primary-container)]'
                : 'bg-[var(--folio-surface-container)] border-[var(--folio-outline)] text-[var(--folio-ink)]'
            }`}
          >
            <span>Linked notes only</span>
            <span
              className={`w-9 h-5 rounded-full p-0.5 flex transition-colors ${
                store.mindMapLinkedOnly ? 'bg-[var(--folio-primary)] justify-end' : 'bg-[var(--folio-outline)] justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
            </span>
          </button>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--folio-ink-subtle)]">
              Labels
            </div>
            <div className="flex flex-wrap gap-1.5">
              {store.availableLabels.map((label) => {
                const selected = store.mindMapLabelFilters.has(label);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      const next = new Set(store.mindMapLabelFilters);
                      if (selected) next.delete(label);
                      else next.add(label);
                      store.setMindMapLabelFilters(next);
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-medium border ${
                      selected
                        ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] border-[var(--folio-primary)]'
                        : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
