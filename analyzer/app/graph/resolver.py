"""Import resolution: which file in the repository does each import statement point to?

This turns import statements into the edges of the dependency graph (report FR4.1).
Only static imports written in the code are seen; dynamic tricks are not (report risk R3).

Python
  * relative imports (from . import x, from ..pkg import y) are resolved from the importing file's folder,
    exactly like Python does;
  * absolute imports (import a.b, from a import b) are looked up from the repository's source roots:
    the repository root, `src/`, and the folder above every top-level package. As a last try they are
    looked up next to the importing file (how scripts and test folders import their neighbours);
  * `from pkg import name` links to pkg/name.py when that file exists, otherwise to pkg/__init__.py.
JavaScript
  * relative paths (./x, ../x) are tried as written, then with .js/.jsx/.mjs/.cjs, then as a folder with index.*;
  * `@/x` is tried as `src/x` (a common project alias);
  * anything else (react, lodash/fp, @babel/core, node:fs) is an outside package.
"""
import posixpath
import sys
from dataclasses import dataclass

from ..analysis import FileAnalysis, ImportInfo

JS_EXTENSIONS = (".js", ".jsx", ".mjs", ".cjs")
NODE_BUILTINS = {
    "assert", "async_hooks", "buffer", "child_process", "cluster", "console", "constants", "crypto", "dgram",
    "diagnostics_channel", "dns", "domain", "events", "fs", "http", "http2", "https", "inspector", "module", "net",
    "os", "path", "perf_hooks", "process", "punycode", "querystring", "readline", "repl", "stream", "string_decoder",
    "sys", "timers", "tls", "trace_events", "tty", "url", "util", "v8", "vm", "wasi", "worker_threads", "zlib",
}


@dataclass
class ResolvedImport:
    raw: str
    line: int
    module: str
    status: str  # "internal" (file in this repo), "external" (outside package), "unresolved"
    resolved_path: str | None = None  # set when internal
    external: str | None = None  # package name when external, e.g. "requests", "@babel/core"
    external_kind: str | None = None  # "standard library" / "built-in" / "third-party"


def _dirname(path: str) -> str:
    return posixpath.dirname(path)


def _join(base: str, *parts: str) -> str:
    joined = posixpath.normpath(posixpath.join(base, *parts)) if base else posixpath.normpath(posixpath.join(*parts))
    return "" if joined == "." else joined


class PythonResolver:
    def __init__(self, python_files: set[str]):
        self.files = python_files
        self.roots = self._find_source_roots()

    def _find_source_roots(self) -> list[str]:
        package_dirs = {_dirname(p) for p in self.files if posixpath.basename(p) == "__init__.py"}
        roots = {""}
        for package in package_dirs:
            parent = _dirname(package)
            if parent not in package_dirs:  # `package` is a top-level package, so its parent is a source root
                roots.add(parent)
        if any(p.startswith("src/") for p in self.files):
            roots.add("src")
        return sorted(roots, key=len, reverse=True)

    def _module_file(self, base_dir: str, dotted: str) -> str | None:
        """a.b inside base_dir -> base_dir/a/b.py or base_dir/a/b/__init__.py, if that file exists."""
        relative = dotted.replace(".", "/")
        for candidate in (f"{relative}.py", f"{relative}/__init__.py"):
            path = _join(base_dir, candidate)
            if path in self.files:
                return path
        return None

    def _search_dirs(self, importer: str) -> list[str]:
        """Where absolute imports are looked up: roots containing the importer first, then other roots, then its own folder."""
        own = [r for r in self.roots if r == "" or importer.startswith(r + "/")]
        others = [r for r in self.roots if r not in own]
        return [*own, *others, _dirname(importer)]

    def _find_absolute(self, importer: str, dotted: str) -> str | None:
        """Longest matching prefix: import a.b.c -> a/b/c.py, else a/b.py (or package), else a."""
        parts = dotted.split(".")
        for length in range(len(parts), 0, -1):
            prefix = ".".join(parts[:length])
            for base in self._search_dirs(importer):
                found = self._module_file(base, prefix)
                if found:
                    return found
        return None

    def resolve(self, importer: str, imp: ImportInfo) -> list[ResolvedImport]:
        base = dict(raw=imp.raw, line=imp.line, module=imp.module)

        if imp.level > 0:  # relative import: start from the importer's folder, go up level-1 times
            start = _dirname(importer)
            for _ in range(imp.level - 1):
                if start == "":
                    return [ResolvedImport(**base, status="unresolved")]  # goes above the repository root
                start = _dirname(start)
            return self._resolve_from(base, lambda dotted: self._module_file(start, dotted), imp)

        if imp.kind == "import":
            found = self._find_absolute(importer, imp.module)
            if found:
                return [ResolvedImport(**base, status="internal", resolved_path=found)]
            return [self._external(base, imp.module)]

        results = self._resolve_from(base, lambda dotted: self._find_absolute(importer, dotted), imp)
        if all(r.status == "unresolved" for r in results):
            return [self._external(base, imp.module)]
        return results

    @staticmethod
    def _resolve_from(base: dict, find, imp: ImportInfo) -> list[ResolvedImport]:
        """from X import a, b: link to X/a.py and X/b.py when they exist, otherwise to X itself."""
        targets: list[str] = []
        for name in imp.names:
            if name == "*":
                continue
            submodule = f"{imp.module}.{name}" if imp.module else name
            found = find(submodule)
            if found and found not in targets:
                targets.append(found)
        if not targets and imp.module:
            found = find(imp.module)
            if found:
                targets.append(found)
        if not targets and not imp.module:  # `from . import x` where x is defined in the package's __init__.py
            found = find("__init__")
            if found:
                targets.append(found)
        if not targets:
            return [ResolvedImport(**base, status="unresolved")]
        return [ResolvedImport(**base, status="internal", resolved_path=t) for t in targets]

    @staticmethod
    def _external(base: dict, module: str) -> ResolvedImport:
        top = module.split(".")[0]
        kind = "standard library" if top in sys.stdlib_module_names else "third-party"
        return ResolvedImport(**base, status="external", external=top, external_kind=kind)


class JavaScriptResolver:
    def __init__(self, js_files: set[str]):
        self.files = js_files

    def _file_for(self, target: str) -> str | None:
        """The repo file a path points to: exact, + an extension, or the folder's index file."""
        if target == "":  # the repository root itself, e.g. require('..') from a test folder
            return next((f"index{ext}" for ext in JS_EXTENSIONS if f"index{ext}" in self.files), None)
        candidates = [target, *(target + ext for ext in JS_EXTENSIONS), *(f"{target}/index{ext}" for ext in JS_EXTENSIONS)]
        for candidate in candidates:
            if candidate in self.files:
                return candidate
        return None

    def resolve(self, importer: str, imp: ImportInfo) -> list[ResolvedImport]:
        base = dict(raw=imp.raw, line=imp.line, module=imp.module)
        spec = imp.module

        if spec.startswith(("./", "../")) or spec in (".", ".."):
            target = _join(_dirname(importer), spec)
            found = None if target.startswith("..") else self._file_for(target)
            if found:
                return [ResolvedImport(**base, status="internal", resolved_path=found)]
            return [ResolvedImport(**base, status="unresolved")]

        if spec.startswith("@/"):  # common alias for the src/ folder
            found = self._file_for(_join("src", spec[2:]))
            if found:
                return [ResolvedImport(**base, status="internal", resolved_path=found)]
            return [ResolvedImport(**base, status="unresolved")]

        if spec.startswith(("/", "~", "#")):  # absolute paths and other project aliases
            return [ResolvedImport(**base, status="unresolved")]

        name = spec.removeprefix("node:")
        parts = name.split("/")
        package = "/".join(parts[:2]) if name.startswith("@") else parts[0]
        kind = "built-in" if spec.startswith("node:") or package in NODE_BUILTINS else "third-party"
        return [ResolvedImport(**base, status="external", external=package, external_kind=kind)]


def resolve_imports(analysed: list[FileAnalysis]) -> dict[str, list[ResolvedImport]]:
    """For every analysed file, the resolution of each of its import statements."""
    python = PythonResolver({f.path for f in analysed if f.language == "python"})
    javascript = JavaScriptResolver({f.path for f in analysed if f.language == "javascript"})
    resolvers = {"python": python, "javascript": javascript}

    result: dict[str, list[ResolvedImport]] = {}
    for file in analysed:
        resolver = resolvers[file.language]
        result[file.path] = [r for imp in file.imports for r in resolver.resolve(file.path, imp)]
    return result
