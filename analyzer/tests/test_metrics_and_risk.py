import networkx as nx
import pytest

from app.graph import compute_metrics, find_cycles, normalize_weights, score_files
from app.graph.risk import min_max


def small_graph() -> nx.DiGraph:
    # main -> service -> db <-> cache, and main -> db ; utils has no links
    graph = nx.DiGraph()
    graph.add_nodes_from(["main", "service", "db", "cache", "utils"])
    graph.add_edges_from([("main", "service"), ("service", "db"), ("main", "db"), ("db", "cache"), ("cache", "db")])
    return graph


def test_fan_in_and_fan_out():
    m = compute_metrics(small_graph())
    assert {n: (v["fan_in"], v["fan_out"]) for n, v in m.items()} == {
        "main": (0, 2),
        "service": (1, 1),
        "db": (3, 1),
        "cache": (1, 1),
        "utils": (0, 0),
    }


def test_betweenness_finds_the_bridge():
    m = compute_metrics(small_graph())
    # Every path from main/service to cache passes through db.
    assert max(m, key=lambda n: m[n]["betweenness"]) == "db"
    assert m["main"]["betweenness"] == 0  # nothing passes through a file nobody imports
    assert m["utils"]["betweenness"] == 0


def test_circular_dependencies_are_found():
    assert find_cycles(small_graph()) == [["cache", "db"]]


def test_min_max_scaling():
    assert min_max([2, 4, 6]) == [0.0, 0.5, 1.0]
    assert min_max([5, 5, 5]) == [0.0, 0.0, 0.0]  # no differences -> no information
    assert min_max([]) == []


def test_weights_are_cleaned_and_scaled():
    assert normalize_weights({"complexity": 2, "fan_in": 1, "fan_out": 1, "betweenness": 0}) == {
        "complexity": 0.5, "fan_in": 0.25, "fan_out": 0.25, "betweenness": 0.0,
    }
    assert normalize_weights({"complexity": -3, "fan_in": 1}) == {"complexity": 0.0, "fan_in": 1.0, "fan_out": 0.0, "betweenness": 0.0}
    assert normalize_weights({"complexity": 0, "fan_in": 0}) == {"complexity": 0.25, "fan_in": 0.25, "fan_out": 0.25, "betweenness": 0.25}


def rows():
    return [
        {"path": "a.py", "complexity_max": 10, "complexity_sum": 10, "fan_in": 5, "fan_out": 2, "betweenness": 0.5},
        {"path": "b.py", "complexity_max": 2, "complexity_sum": 40, "fan_in": 0, "fan_out": 0, "betweenness": 0.0},
        {"path": "c.py", "complexity_max": 6, "complexity_sum": 12, "fan_in": 1, "fan_out": 4, "betweenness": 0.1},
    ]


def test_risk_score_follows_equation_5_2():
    data = rows()
    config = score_files(data)
    a, b, c = data
    # a.py: C'=1, I'=1, O'=0.5, B'=1  ->  0.25 * 3.5 = 0.875
    assert a["risk_score"] == 0.875
    assert b["risk_score"] == 0.0
    # c.py: C'=0.5, I'=0.2, O'=1, B'=0.2  ->  0.25 * 1.9 = 0.475
    assert c["risk_score"] == 0.475
    assert [r["risk_rank"] for r in data] == [1, 3, 2]
    assert config == {"weights": {"complexity": 0.25, "fan_in": 0.25, "fan_out": 0.25, "betweenness": 0.25}, "complexity_mode": "max"}


def test_complexity_mode_and_weights_change_the_ranking():
    data = rows()
    score_files(data, weights={"complexity": 1, "fan_in": 0, "fan_out": 0, "betweenness": 0}, complexity_mode="sum")
    # Only total complexity counts now: b.py (40) is first.
    assert [r["path"] for r in sorted(data, key=lambda r: r["risk_rank"])] == ["b.py", "c.py", "a.py"]


def test_unknown_complexity_mode_is_rejected():
    with pytest.raises(ValueError):
        score_files(rows(), complexity_mode="average")
