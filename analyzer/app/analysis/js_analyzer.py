"""Static analysis of JavaScript files (.js, .jsx, .mjs, .cjs) using Tree-sitter (report FR3.1-FR3.3).

Tree-sitter turns the code into a syntax tree. The code is never executed.

Cyclomatic complexity = 1 + decision points, using the same idea as for Python:
  +1  if / else if, for, for...in / for...of, while, do...while
  +1  each `case` in a switch (not `default`)
  +1  catch
  +1  conditional expression  (c ? a : b)
  +1  each  &&  ||  ??  operator
Nested functions (including arrow functions and callbacks) are measured separately.
"""
import tree_sitter_javascript as tsjs
from tree_sitter import Language, Node, Parser

from .models import FileAnalysis, FunctionInfo, ImportInfo, ParseError, count_loc, one_line

JS_LANGUAGE = Language(tsjs.language())

FUNCTION_TYPES = {
    "function_declaration",
    "generator_function_declaration",
    "function_expression",
    "generator_function",
    "arrow_function",
    "method_definition",
}
DECISION_TYPES = {
    "if_statement",
    "for_statement",
    "for_in_statement",  # also covers for...of
    "while_statement",
    "do_statement",
    "switch_case",  # `default:` is a different node type (switch_default)
    "catch_clause",
    "ternary_expression",
}
LOGICAL_OPERATORS = {"&&", "||", "??"}
CLASS_TYPES = {"class_declaration", "class"}


def _text(node: Node | None) -> str:
    return node.text.decode("utf-8", errors="replace") if node is not None else ""


def _line(node: Node) -> int:
    return node.start_point[0] + 1  # Tree-sitter rows start at 0


def _string_value(node: Node | None) -> str | None:
    """The text inside a string literal: "./utils" -> ./utils"""
    if node is None or node.type != "string":
        return None
    return _text(node)[1:-1]


def _is_decision(node: Node) -> bool:
    if node.type in DECISION_TYPES:
        return True
    if node.type == "binary_expression":
        operator = node.child_by_field_name("operator")
        return operator is not None and operator.type in LOGICAL_OPERATORS
    return False


def _function_name(node: Node) -> str:
    """Best readable name for a function, including anonymous ones assigned to a variable."""
    name = node.child_by_field_name("name")
    if name is not None:
        return _text(name)
    parent = node.parent
    if parent is None:
        return "<anonymous>"
    if parent.type == "variable_declarator":  # const handler = () => {}
        return _text(parent.child_by_field_name("name"))
    if parent.type == "assignment_expression":  # module.exports.run = function () {}
        return _text(parent.child_by_field_name("left"))
    if parent.type == "pair":  # { onClick: () => {} }
        return _text(parent.child_by_field_name("key"))
    if parent.type in ("field_definition", "public_field_definition"):  # class X { handle = () => {} }
        return _text(parent.child_by_field_name("property"))
    return "<anonymous>"


def _function_kind(node: Node, enclosing_is_function: bool) -> str:
    if node.type == "method_definition":
        return "method"
    if node.type == "arrow_function":
        return "arrow function"
    return "nested function" if enclosing_is_function else "function"


def _import_from_node(node: Node) -> ImportInfo | None:
    """Recognises import statements, `export ... from`, require("x") and import("x")."""
    if node.type == "import_statement":
        module = _string_value(node.child_by_field_name("source"))
        names: list[str] = []
        for child in node.children:
            if child.type == "import_clause":
                for part in child.children:
                    if part.type == "identifier":  # default import
                        names.append(_text(part))
                    elif part.type == "namespace_import":  # * as ns
                        names.append(_text(part))
                    elif part.type == "named_imports":  # { a, b as c }
                        names.extend(_text(s.child_by_field_name("name")) for s in part.children if s.type == "import_specifier")
        if module is not None:
            return ImportInfo(raw=one_line(_text(node)), module=module, names=names, level=0, line=_line(node), kind="import")

    elif node.type == "export_statement":
        module = _string_value(node.child_by_field_name("source"))
        if module is not None:
            return ImportInfo(raw=one_line(_text(node)), module=module, names=[], level=0, line=_line(node), kind="export-from")

    elif node.type == "call_expression":
        function = node.child_by_field_name("function")
        arguments = node.child_by_field_name("arguments")
        if function is None or arguments is None:
            return None
        args = [a for a in arguments.children if a.is_named]
        module = _string_value(args[0]) if len(args) == 1 else None
        if module is None:
            return None  # require(variable) cannot be resolved statically (report risk R3)
        if function.type == "identifier" and _text(function) == "require":
            return ImportInfo(raw=one_line(_text(node)), module=module, names=[], level=0, line=_line(node), kind="require")
        if function.type == "import":
            return ImportInfo(raw=one_line(_text(node)), module=module, names=[], level=0, line=_line(node), kind="dynamic")
    return None


def analyze_javascript(path: str, data: bytes) -> FileAnalysis:
    """Analyses one JavaScript file. Tree-sitter always produces a tree, even for broken code."""
    try:
        source = data.decode("utf-8")
    except UnicodeDecodeError as err:
        raise ParseError("File is not valid UTF-8 text") from err

    tree = Parser(JS_LANGUAGE).parse(data)
    root = tree.root_node

    functions: list[FunctionInfo] = []
    imports: list[ImportInfo] = []
    module_decisions = 0

    # Walk the tree without recursion (deeply nested callbacks would hit Python's recursion limit).
    # Each entry: (node, index of the function that owns it or None for top level, enclosing class name)
    stack: list[tuple[Node, int | None, str]] = [(root, None, "")]
    while stack:
        node, owner, class_name = stack.pop()

        if node.type in FUNCTION_TYPES:
            name = _function_name(node)
            qualname = f"{class_name}.{name}" if class_name and node.type == "method_definition" else name
            functions.append(
                FunctionInfo(
                    name=name,
                    qualname=qualname,
                    kind=_function_kind(node, owner is not None),
                    start_line=_line(node),
                    end_line=node.end_point[0] + 1,
                    complexity=1,
                )
            )
            owner = len(functions) - 1
        elif _is_decision(node):
            if owner is None:
                module_decisions += 1
            else:
                functions[owner].complexity += 1

        found = _import_from_node(node)
        if found is not None:
            imports.append(found)

        if node.type in CLASS_TYPES:
            class_name = _text(node.child_by_field_name("name")) or class_name

        stack.extend((child, owner, class_name) for child in reversed(node.children))

    functions.sort(key=lambda f: f.start_line)
    imports.sort(key=lambda i: i.line)
    return FileAnalysis(
        path=path,
        language="javascript",
        loc=count_loc(source),
        functions=functions,
        imports=imports,
        module_complexity=1 + module_decisions,
        partial_parse=root.has_error,
    )
