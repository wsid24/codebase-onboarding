// Positions the files on the dependency map with the dagre layout algorithm (layered graph drawing).
// Files are placed in layers so that arrows (A imports B) point in one direction.
// We try top-to-bottom and left-to-right and keep the one that fits the screen better:
// deep import chains fit better left-to-right, wide ones (many files importing one) top-to-bottom.
import dagre from '@dagrejs/dagre';

export const NODE_WIDTH = 124;
export const NODE_HEIGHT = 40;

function runDagre(paths, edges, direction) {
  const graph = new dagre.graphlib.Graph();
  graph.setGraph({
    rankdir: direction,
    nodesep: direction === 'TB' ? 10 : 8, // gap between files in the same layer
    ranksep: direction === 'TB' ? 36 : 50, // gap between layers
    marginx: 16,
    marginy: 16,
  });
  graph.setDefaultEdgeLabel(() => ({}));
  for (const path of paths) graph.setNode(path, { width: NODE_WIDTH, height: NODE_HEIGHT });
  for (const edge of edges) graph.setEdge(edge.source, edge.target);
  dagre.layout(graph);

  const positions = {};
  for (const path of paths) {
    const { x, y } = graph.node(path);
    positions[path] = { x: x - NODE_WIDTH / 2, y: y - NODE_HEIGHT / 2 }; // React Flow uses the top-left corner
  }
  const { width, height } = graph.graph();
  return { direction, positions, width, height };
}

/** Returns { direction: 'TB'|'LR', positions: { [path]: {x, y} } } for a canvas of the given size. */
export function layoutGraph(paths, edges, canvas = { width: 800, height: 660 }) {
  const candidates = ['TB', 'LR'].map((direction) => runDagre(paths, edges, direction));
  const zoomToFit = (layout) => Math.min(canvas.width / layout.width, canvas.height / layout.height);
  return zoomToFit(candidates[0]) >= zoomToFit(candidates[1]) ? candidates[0] : candidates[1];
}

export const READABLE_ZOOM = 0.9; // below this zoom the file names are too small to read
export const MAX_START_ZOOM = 1.2; // small maps are not blown up beyond this
export const FIT_PADDING = 0.06; // empty margin around the map when it fits (6% on each side)

/**
 * The first view of the map, as { x, y, zoom } (x, y = the point to put in the middle).
 * If the whole map fits at a readable size, show all of it.
 * Otherwise zoom in on the file with the most links (the hub of the project);
 * the user can then zoom out, or press the "fit view" button to see everything.
 */
export function startView(positions, edges, canvas) {
  const points = Object.values(positions);
  const left = Math.min(...points.map((p) => p.x));
  const top = Math.min(...points.map((p) => p.y));
  const width = Math.max(...points.map((p) => p.x)) + NODE_WIDTH - left;
  const height = Math.max(...points.map((p) => p.y)) + NODE_HEIGHT - top;
  const fitZoom = Math.min(canvas.width / width, canvas.height / height) / (1 + 2 * FIT_PADDING);
  if (fitZoom >= READABLE_ZOOM) {
    return { x: left + width / 2, y: top + height / 2, zoom: Math.min(fitZoom, MAX_START_ZOOM) };
  }
  const links = {};
  for (const e of edges) {
    links[e.source] = (links[e.source] ?? 0) + 1;
    links[e.target] = (links[e.target] ?? 0) + 1;
  }
  const hub = Object.keys(positions).reduce((best, path) => ((links[path] ?? 0) > (links[best] ?? 0) ? path : best));
  return { x: positions[hub].x + NODE_WIDTH / 2, y: positions[hub].y + NODE_HEIGHT / 2, zoom: READABLE_ZOOM };
}
