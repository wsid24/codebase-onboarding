"""Plain data classes for what static analysis finds in one file."""
from dataclasses import dataclass, field


@dataclass
class FunctionInfo:
    name: str  # e.g. "request"
    qualname: str  # e.g. "Session.request"
    kind: str  # "function", "method", "nested function", "arrow function"
    start_line: int
    end_line: int
    complexity: int  # cyclomatic complexity (1 + decision points)


@dataclass
class ImportInfo:
    raw: str  # the import statement as written (one line, shortened)
    module: str  # what is imported: "os.path", "./utils", "react"
    names: list[str]  # imported names: from x import a, b  ->  ["a", "b"]
    level: int  # Python relative-import dots (from ..x -> 2); 0 otherwise
    line: int
    kind: str  # "import", "from", "require", "dynamic", "export-from"


@dataclass
class FileAnalysis:
    path: str
    language: str
    loc: int  # non-blank lines
    functions: list[FunctionInfo] = field(default_factory=list)
    imports: list[ImportInfo] = field(default_factory=list)
    module_complexity: int = 1  # complexity of the top-level code (outside functions)
    partial_parse: bool = False  # JavaScript only: the file had syntax errors, so results may be incomplete

    # File complexity = top-level code + every function (each counted as one unit).
    @property
    def complexity_sum(self) -> int:
        return self.module_complexity + sum(f.complexity for f in self.functions)

    @property
    def complexity_max(self) -> int:
        return max([self.module_complexity, *(f.complexity for f in self.functions)])

    @property
    def complexity_avg(self) -> float:
        return round(self.complexity_sum / (len(self.functions) + 1), 2)


@dataclass
class SkippedFile:
    path: str
    reason: str


class ParseError(Exception):
    """Raised when a file cannot be read or parsed. The message is shown to the user."""


def count_loc(source: str) -> int:
    """Lines of code = lines that are not blank."""
    return sum(1 for line in source.splitlines() if line.strip())


def one_line(text: str, limit: int = 200) -> str:
    """Collapses an import statement onto one line and shortens it for display."""
    collapsed = " ".join(text.split())
    return collapsed if len(collapsed) <= limit else collapsed[: limit - 1] + "…"
