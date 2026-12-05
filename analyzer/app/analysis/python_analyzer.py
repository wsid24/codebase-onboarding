"""Static analysis of Python files using Python's built-in `ast` module (report FR3.1-FR3.3).

The code is only parsed, never executed.

Cyclomatic complexity (McCabe) of a function = 1 + number of decision points.
Decision points we count (the same rules as the `radon` library):
  +1  if / elif
  +1  for, async for, while            (+1 more if the loop has an `else`)
  +1  except                           (+1 more if the try has an `else`)
  +1  conditional expression  (a if c else b)
  +1  assert
  +1  each `for` and each `if` inside a comprehension
  +1  each `case` in a match statement (except the catch-all `case _`)
  +(n-1)  a boolean expression with n operands  (a and b or c  ->  +2)
Nested functions are measured separately and are not added to their parent.
Code outside any function (the "top level") is measured the same way.
"""
import ast
import importlib.util
import warnings

from .models import FileAnalysis, FunctionInfo, ImportInfo, ParseError, count_loc, one_line

FUNCTION_NODES = (ast.FunctionDef, ast.AsyncFunctionDef)
TRY_NODES = (ast.Try, ast.TryStar)


def _is_catch_all(pattern: ast.pattern) -> bool:
    """`case _:` (or `case x:`) matches everything, so it is not a decision."""
    return isinstance(pattern, ast.MatchAs) and pattern.pattern is None


def _decision_points(node: ast.AST) -> int:
    """How many decision points this single node adds."""
    if isinstance(node, (ast.If, ast.IfExp, ast.ExceptHandler, ast.Assert)):
        return 1
    if isinstance(node, (ast.For, ast.AsyncFor, ast.While)):
        return 1 + (1 if node.orelse else 0)
    if isinstance(node, TRY_NODES):
        return 1 if node.orelse else 0  # each `except` is counted on its own handler node
    if isinstance(node, ast.comprehension):
        return 1 + len(node.ifs)
    if isinstance(node, ast.BoolOp):
        return len(node.values) - 1
    if isinstance(node, ast.match_case):
        return 0 if _is_catch_all(node.pattern) else 1
    return 0


def _count_decisions(node: ast.AST) -> int:
    """Total decision points below `node`, without entering nested functions."""
    total = 0
    stack = list(ast.iter_child_nodes(node))
    while stack:
        child = stack.pop()
        if isinstance(child, FUNCTION_NODES):
            continue  # measured separately
        total += _decision_points(child)
        stack.extend(ast.iter_child_nodes(child))
    return total


def _collect_functions(tree: ast.Module) -> list[FunctionInfo]:
    """Finds every function and method, with a readable qualified name like `Session.request`."""
    functions: list[FunctionInfo] = []
    # Each stack entry: (node, qualified-name prefix, what encloses it: "module" | "class" | "function")
    stack: list[tuple[ast.AST, str, str]] = [(tree, "", "module")]
    while stack:
        node, prefix, enclosing = stack.pop()
        for child in ast.iter_child_nodes(node):
            if isinstance(child, FUNCTION_NODES):
                qualname = f"{prefix}.{child.name}" if prefix else child.name
                kind = {"class": "method", "function": "nested function"}.get(enclosing, "function")
                functions.append(
                    FunctionInfo(
                        name=child.name,
                        qualname=qualname,
                        kind=kind,
                        start_line=child.lineno,
                        end_line=child.end_lineno or child.lineno,
                        complexity=1 + _count_decisions(child),
                    )
                )
                stack.append((child, qualname, "function"))
            elif isinstance(child, ast.ClassDef):
                stack.append((child, f"{prefix}.{child.name}" if prefix else child.name, "class"))
            else:
                stack.append((child, prefix, enclosing))
    functions.sort(key=lambda f: f.start_line)
    return functions


def _collect_imports(tree: ast.Module, source: str) -> list[ImportInfo]:
    """Every `import x` and `from x import y`, including ones inside functions."""
    imports: list[ImportInfo] = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            raw = one_line(ast.get_source_segment(source, node) or "")
            for alias in node.names:
                imports.append(ImportInfo(raw=raw, module=alias.name, names=[], level=0, line=node.lineno, kind="import"))
        elif isinstance(node, ast.ImportFrom):
            raw = one_line(ast.get_source_segment(source, node) or "")
            imports.append(
                ImportInfo(
                    raw=raw,
                    module=node.module or "",
                    names=[alias.name for alias in node.names],
                    level=node.level,
                    line=node.lineno,
                    kind="from",
                )
            )
    imports.sort(key=lambda i: i.line)
    return imports


def analyze_python(path: str, data: bytes) -> FileAnalysis:
    """Analyses one Python file. Raises ParseError if it cannot be parsed."""
    try:
        source = importlib.util.decode_source(data)  # respects BOMs and `# -*- coding: ... -*-` lines
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")  # e.g. "invalid escape sequence" warnings from the repo's code
            tree = ast.parse(source, filename=path)
    except SyntaxError as err:
        raise ParseError(f"Python syntax error at line {err.lineno}: {err.msg}") from err
    except (UnicodeDecodeError, LookupError) as err:
        raise ParseError("File is not valid text (unknown encoding)") from err
    except (ValueError, RecursionError, MemoryError) as err:
        raise ParseError(f"Could not parse file: {type(err).__name__}") from err

    return FileAnalysis(
        path=path,
        language="python",
        loc=count_loc(source),
        functions=_collect_functions(tree),
        imports=_collect_imports(tree, source),
        module_complexity=1 + _count_decisions(tree),
    )
