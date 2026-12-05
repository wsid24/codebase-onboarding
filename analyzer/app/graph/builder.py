"""Builds the file-level dependency graph with NetworkX (report FR4.1).

Every analysed file is a node. An edge A -> B means "file A imports file B".
"""
import networkx as nx

from ..analysis import FileAnalysis
from .resolver import ResolvedImport


def build_graph(analysed: list[FileAnalysis], resolutions: dict[str, list[ResolvedImport]]) -> nx.DiGraph:
    graph = nx.DiGraph()
    for file in analysed:
        graph.add_node(file.path)  # files with no imports are still part of the map

    for source, imports in resolutions.items():
        for imp in imports:
            target = imp.resolved_path
            if imp.status != "internal" or target is None or target == source:
                continue  # self-imports are ignored
            if graph.has_edge(source, target):
                statements = graph.edges[source, target]["statements"]
                if imp.raw not in statements:
                    statements.append(imp.raw)
            else:
                graph.add_edge(source, target, statements=[imp.raw])
    return graph
