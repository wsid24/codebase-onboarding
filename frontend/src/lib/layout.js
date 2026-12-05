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
