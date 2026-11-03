import ast
import io
import re
import sys
import tokenize
from pathlib import Path


def check_file(path, root):
    relative_path = path.relative_to(root)
    errors = []
    if path.suffix.lower() == ".webp" and relative_path.parts[0] == "frontend":
        if path.stat().st_size > 400 * 1024:
            errors.append("WebP exceeds 400 KB")
    try:
        source = path.read_text(encoding="utf-8-sig")
    except UnicodeDecodeError:
        return errors

    if re.search(r"[\U0001f300-\U0001faff\u2600-\u27bf]", source):
        errors.append("Emoji or decorative symbol")
    if "\u2014" in source:
        errors.append("Em dash")

    if relative_path.parts[0] == "content":
        return errors

    extension = path.suffix.lower()
    if extension == ".py":
        try:
            for token in tokenize.generate_tokens(io.StringIO(source).readline):
                if token.type == tokenize.COMMENT:
                    if token.start == (1, 0) and token.string.startswith("#!"):
                        continue
                    errors.append(f"Line {token.start[0]}: Python comment")
            tree = ast.parse(source)
            for node in ast.walk(tree):
                if isinstance(node, (ast.Module, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                    if ast.get_docstring(node, clean=False) is not None:
                        errors.append(f"Line {node.body[0].lineno}: Python docstring")
        except (SyntaxError, tokenize.TokenError) as error:
            errors.append(f"Invalid Python: {error}")

    if extension in {".yml", ".yaml", ".js"}:
        marker = "//" if extension == ".js" else "#"
        for number, line in enumerate(source.splitlines(), 1):
            if line.lstrip().startswith(marker):
                if number == 1 and line.startswith("#!"):
                    continue
                errors.append(f"Line {number}: Comment")

    if extension in {".js", ".css"} and re.search(r"/\*|\*/", source):
        errors.append("Block comment")

    if extension == ".html" and re.search(r"<!--|-->", source):
        errors.append("HTML comment")

    policy_ranges = []
    if extension == ".html":
        for tag in re.finditer(r"<([a-z][\w:-]*)\b((?:[^>\"']|\"[^\"]*\"|'[^']*')*)>", source, re.I):
            attributes = {}
            for attribute in re.finditer(
                r"([^\s=/'\">]+)(?:\s*=\s*(?:\"([^\"]*)\"|'([^']*)'|([^\s>]+)))?",
                tag.group(2),
            ):
                attributes[attribute.group(1).lower()] = next(
                    (value for value in attribute.groups()[1:] if value is not None), ""
                )
            line_number = source.count("\n", 0, tag.start()) + 1
            if "style" in attributes or any(name.startswith("on") for name in attributes):
                errors.append(f"Line {line_number}: Inline style or event handler")
            if tag.group(1).lower() == "script" and not attributes.get("src"):
                errors.append(f"Line {line_number}: Inline script")
            if tag.group(1).lower() == "meta":
                if attributes.get("http-equiv", "").lower() == "content-security-policy":
                    policy_ranges.append(tag.span())

    if relative_path.parts[0] == "frontend" and extension in {".html", ".js", ".css"}:
        backend_ranges = []
        if relative_path.as_posix() == "frontend/config.js":
            backend_ranges = [match.span(2) for match in re.finditer(
                r"^\s*(?:export\s+)?const\s+BACKEND_URL\s*=\s*([\"'])(https?://[^\s\"']+)\1\s*;?\s*$",
                source,
                re.M,
            )]
            if len(backend_ranges) > 1:
                errors.append("Multiple backend URLs")
        for address in re.finditer(r"https?://[^\s\"'<>`;)]+", source):
            line_number = source.count("\n", 0, address.start()) + 1
            print(f"{relative_path.as_posix()}:{line_number}: {address.group()}")
            if not any(start <= address.start() < end for start, end in policy_ranges + backend_ranges):
                errors.append(f"Line {line_number}: Outside URL")

    return errors


if __name__ == "__main__":
    project_root = Path(__file__).resolve().parent.parent
    failures = []
    for directory in ("backend", "frontend", "tools", "content", ".github"):
        for file_path in sorted((project_root / directory).rglob("*")):
            if not file_path.is_file() or "__pycache__" in file_path.parts:
                continue
            if file_path.name == ".env" or file_path.name.startswith(".env."):
                continue
            for failure in check_file(file_path, project_root):
                failures.append(f"{file_path.relative_to(project_root).as_posix()}: {failure}")
    for failure in failures:
        print(failure)
    print(f"Style checks failed: {len(failures)}" if failures else "Style checks passed")
    sys.exit(1 if failures else 0)
