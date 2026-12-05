"""Heuristic refactor-priority (risk) score, report Eq. 5.2 (FR5.1, FR5.2).

    Risk(f) = w1·C'(f) + w2·I'(f) + w3·O'(f) + w4·B'(f)

C = complexity of the file, I = fan-in, O = fan-out, B = betweenness centrality.
A prime (') means min-max normalisation across the repository:  x' = (x - min) / (max - min),
so every metric is between 0 and 1 and the metrics can be added fairly.
The weights are non-negative and are scaled to add up to 1, so the score is also between 0 and 1.
They are research parameters (report §5.1.5): the defaults give each metric the same weight.

File complexity C can be:
  "max"  the most complex function in the file (default: points at the worst hotspot, and is not
         inflated by files that simply contain many small functions, such as test files)
  "sum"  top-level code + all functions added together (grows with file size)
"""
DEFAULT_WEIGHTS = {"complexity": 0.25, "fan_in": 0.25, "fan_out": 0.25, "betweenness": 0.25}
COMPLEXITY_MODES = {"max": "complexity_max", "sum": "complexity_sum"}
METRICS = ("complexity", "fan_in", "fan_out", "betweenness")


def min_max(values: list[float]) -> list[float]:
    """Scales values to 0..1. If all values are equal, they carry no information, so all become 0."""
    if not values:
        return []
    low, high = min(values), max(values)
    if high == low:
        return [0.0 for _ in values]
    return [(v - low) / (high - low) for v in values]


def normalize_weights(weights: dict[str, float] | None) -> dict[str, float]:
    """Negative weights become 0; the rest are scaled to add up to 1. All zero -> default weights."""
    weights = {m: max(0.0, float((weights or DEFAULT_WEIGHTS).get(m, 0.0))) for m in METRICS}
    total = sum(weights.values())
    if total == 0:
        return dict(DEFAULT_WEIGHTS)
    return {m: round(w / total, 6) for m, w in weights.items()}


def score_files(rows: list[dict], weights: dict[str, float] | None = None, complexity_mode: str = "max") -> dict:
    """Adds `normalized`, `risk_score` (0..1) and `risk_rank` (1 = highest priority) to every file row.

    Each row needs: path, complexity_max, complexity_sum, fan_in, fan_out, betweenness.
    Returns the configuration that was used.
    """
    if complexity_mode not in COMPLEXITY_MODES:
        raise ValueError(f"complexity_mode must be one of {sorted(COMPLEXITY_MODES)}")
    weights = normalize_weights(weights)
    complexity_field = COMPLEXITY_MODES[complexity_mode]

    raw = {
        "complexity": [r[complexity_field] for r in rows],
        "fan_in": [r["fan_in"] for r in rows],
        "fan_out": [r["fan_out"] for r in rows],
        "betweenness": [r["betweenness"] for r in rows],
    }
    normalized = {metric: min_max(values) for metric, values in raw.items()}

    for i, row in enumerate(rows):
        row["normalized"] = {m: round(normalized[m][i], 4) for m in METRICS}
        row["risk_score"] = round(sum(weights[m] * normalized[m][i] for m in METRICS), 4)

    # Rank: highest score first; ties are broken by path so the order is the same on every run.
    for rank, row in enumerate(sorted(rows, key=lambda r: (-r["risk_score"], r["path"])), start=1):
        row["risk_rank"] = rank

    return {"weights": weights, "complexity_mode": complexity_mode}
