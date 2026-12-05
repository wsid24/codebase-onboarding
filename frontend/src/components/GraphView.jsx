// The interactive dependency map (React Flow).
//   - one box per file, filled by its risk score (light = low, dark red = high)
//   - an arrow A -> B means "A imports B"
//   - clicking a file highlights the files it uses (blue) and the files that use it (orange)
//   - it opens at a size where the file names can be read (see startView in lib/layout.js)
import { memo, useEffect, useMemo, useRef } from 'react';
import { useComputedColorScheme } from '@mantine/core';
import { Background, Controls, Handle, MarkerType, MiniMap, Position, ReactFlow, ReactFlowProvider, useReactFlow } from '@xyflow/react';
import { FIT_PADDING, MAX_START_ZOOM, NODE_HEIGHT, NODE_WIDTH, layoutGraph, startView } from '../lib/layout';
import { makeLabeler, riskPoints } from '../lib/format';
import { PALETTES, riskStep } from '../lib/theme';
import classes from './GraphView.module.css';

const FileNode = memo(function FileNode({ data }) {
  return (
    <div
      className={classes.node}
      title={data.title}
      style={{
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        background: data.fill,
        color: data.text,
        borderColor: data.border,
        borderWidth: data.borderWidth,
        opacity: data.dimmed ? 0.2 : 1,
      }}
    >
      <Handle type="target" position={data.vertical ? Position.Top : Position.Left} isConnectable={false} className={classes.handle} />
      <span className={classes.label}>{data.label}</span>
      <Handle type="source" position={data.vertical ? Position.Bottom : Position.Right} isConnectable={false} className={classes.handle} />
    </div>
  );
});

const nodeTypes = { file: FileNode };

function Flow({ files, edges, scores, selectedPath, onSelect, focus, scheme, canvasRef }) {
  const palette = PALETTES[scheme];
  const { setCenter } = useReactFlow();
  const paths = useMemo(() => files.map((f) => f.path), [files]);

  // The layout only changes when the visible files change (not on selection or weights).
  const { positions, direction } = useMemo(() => layoutGraph(paths, edges), [paths, edges]);
  const label = useMemo(() => makeLabeler(paths), [paths]);

  // Set the starting view whenever the visible files change.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const el = canvasRef.current;
      if (!el || paths.length === 0) return;
      const view = startView(positions, edges, { width: el.clientWidth, height: el.clientHeight });
      setCenter(view.x, view.y, { zoom: view.zoom });
    });
    return () => cancelAnimationFrame(frame);
  }, [positions, edges, paths, setCenter, canvasRef]);

  // Move the view to a file chosen in the search box or the tables.
  useEffect(() => {
    const pos = focus && positions[focus.path];
    if (pos) setCenter(pos.x + NODE_WIDTH / 2, pos.y + NODE_HEIGHT / 2, { zoom: 1.1, duration: 300 });
  }, [focus, positions, setCenter]);

  const { uses, usedBy } = useMemo(() => {
    const out = new Set();
    const into = new Set();
    for (const e of edges) {
      if (e.source === selectedPath) out.add(e.target);
      if (e.target === selectedPath) into.add(e.source);
    }
    return { uses: out, usedBy: into };
  }, [edges, selectedPath]);

  const nodes = useMemo(
    () =>
      files.map((file) => {
        const score = scores.get(file.path)?.risk_score ?? 0;
        const step = riskStep(score, palette);
        let border = palette.nodeBorder;
        let borderWidth = 1;
        if (file.path === selectedPath) [border, borderWidth] = [palette.selectedBorder, 3];
        else if (uses.has(file.path)) [border, borderWidth] = [palette.uses, 3];
        else if (usedBy.has(file.path)) [border, borderWidth] = [palette.usedBy, 3];
        const related = file.path === selectedPath || uses.has(file.path) || usedBy.has(file.path);
        return {
          id: file.path,
          type: 'file',
          position: positions[file.path],
          data: {
            label: label(file.path),
            vertical: direction === 'TB',
            title: `${file.path}\nRisk ${riskPoints(score)} / 100 · used by ${file.fan_in} · uses ${file.fan_out}`,
            fill: step.fill,
            text: step.text,
            border,
            borderWidth,
            dimmed: Boolean(selectedPath) && !related,
          },
        };
      }),
    [files, scores, positions, direction, label, selectedPath, uses, usedBy, palette],
  );

  const flowEdges = useMemo(
    () =>
      edges.map((e) => {
        let color = palette.edge;
        let width = 1;
        let opacity = 1;
        if (selectedPath) {
          if (e.source === selectedPath) [color, width] = [palette.uses, 2];
          else if (e.target === selectedPath) [color, width] = [palette.usedBy, 2];
          else opacity = 0.1;
        }
        return {
          id: `${e.source}->${e.target}`,
          source: e.source,
          target: e.target,
          style: { stroke: color, strokeWidth: width, opacity },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
          zIndex: width > 1 ? 1 : 0,
        };
      }),
    [edges, selectedPath, palette],
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={flowEdges}
      nodeTypes={nodeTypes}
      onNodeClick={(_, node) => onSelect(node.id === selectedPath ? null : node.id)}
      onPaneClick={() => onSelect(null)}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      onlyRenderVisibleElements
      minZoom={0.05}
      maxZoom={2}
      forceColorMode={scheme}
      style={{ backgroundColor: palette.canvas }}
    >
      <Background gap={16} color={palette.dots} bgColor={palette.canvas} />
      <Controls showInteractive={false} fitViewOptions={{ padding: FIT_PADDING, maxZoom: MAX_START_ZOOM }} />
      <MiniMap
        pannable
        zoomable
        style={{ width: 150, height: 100 }}
        nodeColor={(n) => n.data.fill}
        bgColor={palette.canvas}
        nodeStrokeColor={palette.minimapStroke}
        maskColor={palette.minimapMask}
      />
    </ReactFlow>
  );
}

export default function GraphView(props) {
  const scheme = useComputedColorScheme('light');
  const canvasRef = useRef(null);
  return (
    <div className={classes.canvas} ref={canvasRef}>
      <ReactFlowProvider>
        <Flow {...props} scheme={scheme} canvasRef={canvasRef} />
      </ReactFlowProvider>
    </div>
  );
}
