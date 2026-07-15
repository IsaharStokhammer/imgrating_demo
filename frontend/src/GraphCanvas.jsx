import React, { useEffect, useRef, useState, useCallback } from 'react';

// ---- Color palette per node label ----
const NODE_COLORS = {
  User:  { fill: '#818cf8', stroke: '#6366f1', glow: 'rgba(129,140,248,0.5)', icon: '👤' },
  Book:  { fill: '#fb923c', stroke: '#f97316', glow: 'rgba(251,146,60,0.5)',  icon: '📖' },
  Store: { fill: '#34d399', stroke: '#10b981', glow: 'rgba(52,211,153,0.5)',  icon: '🏪' },
};
const DEFAULT_COLOR = { fill: '#c084fc', stroke: '#a855f7', glow: 'rgba(192,132,252,0.5)', icon: '◉' };

// Relation label colors
const REL_COLORS = {
  FRIEND_OF:           '#818cf8',
  TEACHER_OF:          '#fb923c',
  WROTE_COMMENTARY_ON: '#34d399',
  IS_COSRUMER_OF:      '#f472b6',
};
const DEFAULT_REL_COLOR = '#9ca3af';

const NODE_RADIUS = 32;

// ---- Force-directed layout simulation ----
function useForceLayout(nodes, edges, width, height, resetTrigger) {
  const posRef = useRef({});
  const velRef = useRef({});
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!nodes.length || !width || !height) return;

    // Initialize positions in a circle
    const cx = width / 2, cy = height / 2;
    const existingIds = new Set(Object.keys(posRef.current));
    nodes.forEach((n, i) => {
      if (!posRef.current[n.id]) {
        const angle = (2 * Math.PI * i) / nodes.length;
        const r = Math.min(width, height) * 0.3;
        posRef.current[n.id] = {
          x: cx + r * Math.cos(angle),
          y: cy + r * Math.sin(angle),
        };
        velRef.current[n.id] = { vx: 0, vy: 0 };
      }
    });
    // Remove stale nodes
    existingIds.forEach(id => {
      if (!nodes.find(n => n.id === id)) {
        delete posRef.current[id];
        delete velRef.current[id];
      }
    });

    let animId;
    let alpha = 1.0;

    const simulate = () => {
      if (alpha < 0.005) return;
      alpha *= 0.97;

      const pos = posRef.current;
      const vel = velRef.current;
      const nodeIds = nodes.map(n => n.id).filter(id => pos[id]);

      // Repulsion between all pairs
      for (let i = 0; i < nodeIds.length; i++) {
        for (let j = i + 1; j < nodeIds.length; j++) {
          const a = nodeIds[i], b = nodeIds[j];
          const dx = pos[b].x - pos[a].x;
          const dy = pos[b].y - pos[a].y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const force = (12000 / (dist * dist)) * alpha;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          vel[a].vx -= fx; vel[a].vy -= fy;
          vel[b].vx += fx; vel[b].vy += fy;
        }
      }

      // Attraction along edges
      edges.forEach(e => {
        const a = pos[e.source], b = pos[e.target];
        if (!a || !b) return;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const ideal = 170;
        const force = (dist - ideal) * 0.06 * alpha;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        vel[e.source].vx += fx; vel[e.source].vy += fy;
        vel[e.target].vx -= fx; vel[e.target].vy -= fy;
      });

      // Gravity toward center
      nodeIds.forEach(id => {
        vel[id].vx += (cx - pos[id].x) * 0.018 * alpha;
        vel[id].vy += (cy - pos[id].y) * 0.018 * alpha;
      });

      // Integrate & clamp inside canvas
      const pad = NODE_RADIUS + 30;
      nodeIds.forEach(id => {
        vel[id].vx *= 0.8;
        vel[id].vy *= 0.8;
        pos[id].x = Math.max(pad, Math.min(width - pad, pos[id].x + vel[id].vx));
        pos[id].y = Math.max(pad, Math.min(height - pad, pos[id].y + vel[id].vy));
      });

      setTick(t => t + 1);
      animId = requestAnimationFrame(simulate);
    };

    animId = requestAnimationFrame(simulate);
    return () => cancelAnimationFrame(animId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, edges, width, height, resetTrigger]);

  return posRef;
}

// ---- Main Component ----
export default function GraphCanvas({ graphData, loading, error }) {
  const containerRef = useRef(null);
  const [dims, setDims] = useState({ width: 900, height: 550 });
  const [dragging, setDragging] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [selected, setSelected] = useState(null);
  const [resetTrigger, setResetTrigger] = useState(0);

  // Measure container
  useEffect(() => {
    const obs = new ResizeObserver(entries => {
      for (const entry of entries) {
        setDims({
          width: Math.max(400, entry.contentRect.width),
          height: Math.max(420, entry.contentRect.width * 0.56),
        });
      }
    });
    if (containerRef.current) obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, []);

  const nodes = graphData?.nodes || [];
  const edges = graphData?.relationships || [];
  const edgeList = edges.map(e => ({ source: e.source, target: e.target, type: e.type, id: e.id }));

  const posRef = useForceLayout(nodes, edgeList, dims.width, dims.height, resetTrigger);

  // ---- Drag handling ----
  const onMouseDown = useCallback((e, nodeId) => {
    e.stopPropagation();
    setDragging(nodeId);
    setSelected(nodeId);
  }, []);

  const onSvgMouseMove = useCallback((e) => {
    if (!dragging) return;
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    posRef.current[dragging] = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    setHovered(h => h);
  }, [dragging, posRef]);

  const onMouseUp = useCallback(() => setDragging(null), []);

  if (loading) {
    return (
      <div className="graph-canvas-empty">
        <div className="spinner" />
        <p className="loading-text">Loading graph data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="graph-canvas-empty">
        <p style={{ color: 'var(--color-error)' }}>⚠️ {error}</p>
      </div>
    );
  }

  if (!nodes.length) {
    return (
      <div className="graph-canvas-empty">
        <p className="loading-text">No graph nodes found. Run migrations first.</p>
      </div>
    );
  }

  const selectedNode = nodes.find(n => n.id === selected);
  const pos = posRef.current;

  return (
    <div className="graph-wrapper" ref={containerRef}>
      {/* Toolbar */}
      <div className="graph-toolbar">
        <div className="graph-legend">
          {Object.entries(NODE_COLORS).map(([label, c]) => (
            <span key={label} className="legend-item">
              <span className="legend-dot" style={{ background: c.fill }} />
              {label}
            </span>
          ))}
        </div>
        <div className="graph-legend" style={{ gap: '0.75rem' }}>
          {Object.entries(REL_COLORS).map(([rel, color]) => (
            <span key={rel} className="legend-item" style={{ fontSize: '0.7rem' }}>
              <span style={{ width: 18, height: 2, background: color, display: 'inline-block', verticalAlign: 'middle', borderRadius: 1 }} />
              {rel.replace(/_/g, ' ')}
            </span>
          ))}
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem' }}>
          <button className="graph-btn" onClick={() => { posRef.current = {}; setResetTrigger(t => t + 1); }}>↺ Reset</button>
        </div>
      </div>

      {/* SVG Canvas */}
      <div style={{ position: 'relative' }}>
        <svg
          width={dims.width}
          height={dims.height}
          className="graph-svg"
          onMouseMove={onSvgMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
        >
          <defs>
            {/* Arrow markers per relationship type */}
            {Object.entries(REL_COLORS).map(([type, color]) => (
              <marker
                key={type}
                id={`arrow-${type}`}
                markerWidth="10"
                markerHeight="7"
                refX="10"
                refY="3.5"
                orient="auto"
              >
                <polygon points="0 0, 10 3.5, 0 7" fill={color} opacity="0.85" />
              </marker>
            ))}
            <marker id="arrow-default" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto">
              <polygon points="0 0, 10 3.5, 0 7" fill={DEFAULT_REL_COLOR} opacity="0.7" />
            </marker>
            {/* Glow filter */}
            <filter id="node-glow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="6" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Grid background dots */}
          <pattern id="grid" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
            <circle cx="20" cy="20" r="1" fill="rgba(255,255,255,0.04)" />
          </pattern>
          <rect width={dims.width} height={dims.height} fill="url(#grid)" />

          {/* ---- Edges ---- */}
          {edgeList.map((e) => {
            const sp = pos[e.source];
            const tp = pos[e.target];
            if (!sp || !tp) return null;

            const dx = tp.x - sp.x;
            const dy = tp.y - sp.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const startX = sp.x + (dx / dist) * NODE_RADIUS;
            const startY = sp.y + (dy / dist) * NODE_RADIUS;
            const endX   = tp.x - (dx / dist) * (NODE_RADIUS + 13);
            const endY   = tp.y - (dy / dist) * (NODE_RADIUS + 13);

            // Offset curve midpoint perpendicularly
            const midX = (startX + endX) / 2 - dy * 0.15;
            const midY = (startY + endY) / 2 + dx * 0.15;

            const color = REL_COLORS[e.type] || DEFAULT_REL_COLOR;
            const markerId = REL_COLORS[e.type] ? `arrow-${e.type}` : 'arrow-default';
            const isActive = selected === e.source || selected === e.target
              || hovered === e.source || hovered === e.target;

            return (
              <g key={e.id}>
                {/* Glow behind active edge */}
                {isActive && (
                  <path
                    d={`M${startX},${startY} Q${midX},${midY} ${endX},${endY}`}
                    fill="none"
                    stroke={color}
                    strokeWidth="6"
                    strokeOpacity="0.2"
                  />
                )}
                <path
                  d={`M${startX},${startY} Q${midX},${midY} ${endX},${endY}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={isActive ? 2.5 : 1.5}
                  strokeOpacity={isActive ? 1 : 0.4}
                  markerEnd={`url(#${markerId})`}
                  style={{ transition: 'stroke-opacity 0.2s, stroke-width 0.2s' }}
                />
                {/* Label */}
                <text
                  x={midX}
                  y={midY - 8}
                  textAnchor="middle"
                  fill={color}
                  fontSize="9"
                  fontFamily="Inter, sans-serif"
                  fontWeight="600"
                  letterSpacing="0.03em"
                  opacity={isActive ? 1 : 0.45}
                  style={{ userSelect: 'none', pointerEvents: 'none', transition: 'opacity 0.2s' }}
                >
                  {e.type.replace(/_/g, ' ')}
                </text>
              </g>
            );
          })}

          {/* ---- Nodes ---- */}
          {nodes.map((node) => {
            const p = pos[node.id];
            if (!p) return null;
            const label = node.labels?.[0] || 'Node';
            const color = NODE_COLORS[label] || DEFAULT_COLOR;
            const isHovered  = hovered === node.id;
            const isSelected = selected === node.id;
            const displayName = node.props?.name || node.props?.title || node.props?.location || label;
            const r = isSelected ? NODE_RADIUS + 5 : isHovered ? NODE_RADIUS + 2 : NODE_RADIUS;

            return (
              <g
                key={node.id}
                transform={`translate(${p.x},${p.y})`}
                onMouseDown={(e) => onMouseDown(e, node.id)}
                onMouseEnter={() => setHovered(node.id)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => setSelected(selected === node.id ? null : node.id)}
                style={{ cursor: dragging === node.id ? 'grabbing' : 'grab' }}
              >
                {/* Pulse ring for selected */}
                {isSelected && (
                  <circle r={r + 10} fill="none" stroke={color.fill} strokeWidth="1.5" opacity="0.35"
                    className="pulse-ring" />
                )}
                {/* Glow halo */}
                <circle r={r + 5} fill={color.glow} opacity="0.3" filter="url(#node-glow)" />
                {/* Main circle */}
                <circle
                  r={r}
                  fill="none"
                  style={{ transition: 'r 0.15s ease' }}
                />
                <defs>
                  <radialGradient id={`ng-${label}`} cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor={color.fill} />
                    <stop offset="100%" stopColor={color.stroke} />
                  </radialGradient>
                </defs>
                <circle r={r} fill={`url(#ng-${label})`} stroke={isSelected ? '#ffffff' : color.stroke} strokeWidth={isSelected ? 2.5 : 1.5} style={{ transition: 'r 0.15s ease' }} />
                {/* Emoji icon */}
                <text textAnchor="middle" dominantBaseline="central" fontSize="18" style={{ userSelect: 'none', pointerEvents: 'none' }}>
                  {color.icon}
                </text>
                {/* Name */}
                <text
                  y={r + 15}
                  textAnchor="middle"
                  fill="#f3f4f6"
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="Inter, sans-serif"
                  style={{ userSelect: 'none', pointerEvents: 'none' }}
                >
                  {displayName.length > 14 ? displayName.slice(0, 13) + '…' : displayName}
                </text>
                {/* :Label */}
                <text
                  y={r + 28}
                  textAnchor="middle"
                  fill={color.fill}
                  fontSize="9.5"
                  fontFamily="Inter, sans-serif"
                  opacity="0.75"
                  style={{ userSelect: 'none', pointerEvents: 'none' }}
                >
                  :{label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Inspector Panel */}
        {selectedNode && (
          <div className="graph-inspector glass-panel">
            <div className="inspector-header">
              <span className="inspector-label-badge" style={{
                background: (NODE_COLORS[selectedNode.labels?.[0]] || DEFAULT_COLOR).fill + '22',
                color: (NODE_COLORS[selectedNode.labels?.[0]] || DEFAULT_COLOR).fill,
                border: `1px solid ${(NODE_COLORS[selectedNode.labels?.[0]] || DEFAULT_COLOR).fill}44`,
              }}>
                {(NODE_COLORS[selectedNode.labels?.[0]] || DEFAULT_COLOR).icon}&nbsp;
                {selectedNode.labels?.join(', ')}
              </span>
              <button className="inspector-close" onClick={() => setSelected(null)}>✕</button>
            </div>
            <div className="inspector-props">
              {Object.entries(selectedNode.props).map(([k, v]) => (
                <div key={k} className="inspector-row">
                  <span className="inspector-key">{k}</span>
                  <span className="inspector-value">{String(v)}</span>
                </div>
              ))}
            </div>
            <div className="inspector-rels">
              <span className="inspector-rels-title">Connections</span>
              {edges
                .filter(e => e.source === selectedNode.id || e.target === selectedNode.id)
                .map(e => {
                  const isOut = e.source === selectedNode.id;
                  const otherId = isOut ? e.target : e.source;
                  const otherNode = nodes.find(n => n.id === otherId);
                  const otherName = otherNode?.props?.name || otherNode?.props?.title || otherNode?.props?.location || otherId;
                  return (
                    <div key={e.id} className="inspector-rel-row">
                      <span style={{ color: REL_COLORS[e.type] || DEFAULT_REL_COLOR, fontSize: '0.75rem', fontWeight: 600 }}>
                        {isOut ? '→' : '←'} {e.type.replace(/_/g, ' ')}
                      </span>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{otherName}</span>
                    </div>
                  );
                })}
              {edges.filter(e => e.source === selectedNode.id || e.target === selectedNode.id).length === 0 && (
                <span style={{ color: 'var(--text-dimmed)', fontSize: '0.8rem' }}>No connections</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Stats bar */}
      <div className="graph-stats">
        <span>🔵 <strong>{nodes.length}</strong> nodes</span>
        <span>↔ <strong>{edges.length}</strong> relationships</span>
        <span style={{ color: 'var(--text-dimmed)', fontSize: '0.75rem' }}>Powered by Force-Directed Layout</span>
      </div>
    </div>
  );
}
