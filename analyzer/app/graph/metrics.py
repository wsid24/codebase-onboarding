"""Graph metrics for every file (report FR4.2).

fan-in       how many files import this file      (if it breaks, they can all break)
fan-out      how many files this file imports      (how much it depends on others)
betweenness  how often this file lies on the shortest path between two other files
             (a "bridge" or bottleneck in the architecture), between 0 and 1
cycles       groups of files that import each other in a circle (circular dependencies)
"""
import networkx as nx

# Exact betweenness takes roughly (files x edges) time. Above this size we use a fixed-seed sample of
# source files, which is much faster and gives (almost) the same ranking.
EXACT_BETWEENNESS_LIMIT = 800
BETWEENNESS_SAMPLE = 300


def compute_metrics(graph: nx.DiGraph) -> dict[str, dict]:
    n = graph.number_of_nodes()
    if n > EXACT_BETWEENNESS_LIMIT:
        betweenness = nx.betweenness_centrality(graph, k=BETWEENNESS_SAMPLE, normalized=True, seed=42)
    else:
        betweenness = nx.betweenness_centrality(graph, normalized=True)

    return {
        node: {
            "fan_in": graph.in_degree(node),
            "fan_out": graph.out_degree(node),
            "betweenness": round(betweenness[node], 6),
        }
        for node in graph.nodes
    }


def find_cycles(graph: nx.DiGraph) -> list[list[str]]:
    """Circular dependency groups = strongly connected components with more than one file.

    Inside such a group every file can reach every other file by following imports.
    (Listing every individual cycle can take exponential time, so groups are reported instead.)
    """
    groups = [sorted(group) for group in nx.strongly_connected_components(graph) if len(group) > 1]
    return sorted(groups, key=lambda g: (-len(g), g))
