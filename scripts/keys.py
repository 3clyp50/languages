"""Compare a language with the text of an Agent Zero checkout.

    python scripts/keys.py it                      the Agent Zero this plugin is installed in
    python scripts/keys.py it /path/to/agent-zero  another checkout

Prints the English text that has no translation yet as { namespace: { text: "" } }, and lists
translations whose English text is gone on stderr. Names, codes and developer messages show up
as untranslated too: leave them out and they stay in English.

Keys come from markup text and capitalized or full-sentence string literals in JavaScript, <script> blocks,
Alpine expressions, the Python banners of the welcome screen and plugin descriptions.
Template literals become placeholder keys: `Project: ${p.name}` -> "Project: {name}".
"""

import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

PLUGIN = Path(__file__).resolve().parent.parent
ATTRS = ("title", "placeholder", "aria-label")
SKIP_TAGS = {"script", "style", "code", "pre", "textarea", "svg", "x-icon"}
SKIP_CLASSES = {"material-symbols-outlined", "material-icons-outlined"}
VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
STRING = re.compile(r"""(["'])((?:\\.|(?!\1)[^\\\n])+)\1|`((?:\\.|[^\\`])+)`""")
CHOICE = re.compile(r"""\$\{[^{}]*\?\s*(["'])([^"'{}]*)\1\s*:\s*(["'])([^"'{}]*)\3\s*\}""")
INTERPOLATION = re.compile(r"\$\{([^{}]*)\}")
UI_TEXT = re.compile(r"^[A-Z][a-z]")
SENTENCE = re.compile(r"^[a-z]+(?: [^<>$=;`\\]+){3,}[.!?]$")  # text that continues a title: "is on by default."
LEADING_PLACEHOLDER = re.compile(r"^\{\w+\} [A-Za-z(]")
PLACEHOLDER = re.compile(r"\{\w+\}")
CODE_ATTR = ("x-", ":", "@")
DESCRIPTION = re.compile(r"^description:[ \t]*(.*\S)", re.M)
CONSOLE = re.compile(r"console\.\w+\(.*")


def _clean(text: str | None) -> str:
    text = " ".join((text or "").split())
    return text if any(char.isalpha() for char in text) else ""


def _placeholder(match: re.Match) -> str:
    names = re.findall(r"[A-Za-z_]\w*", match[1])
    return "{" + (names[-1] if names else "value") + "}"


def _variants(template: str) -> list[str]:
    """A choice of two literals, such as `${n === 1 ? "item" : "items"}`, gives one key for each."""
    if choice := CHOICE.search(template):
        before, after = template[: choice.start()], template[choice.end() :]
        return [text for word in (choice[2], choice[4]) for text in _variants(before + word + after)]
    return [INTERPOLATION.sub(_placeholder, template)]


def _is_ui_template(text: str) -> bool:
    """A template that opens with a value, such as `${count} plugins available`."""
    rest = PLACEHOLDER.sub("", text)
    return bool(LEADING_PLACEHOLDER.match(text) and re.search(r"[A-Za-z]{2}", rest) and not re.search(r"[${}`]", rest))


def literal_keys(code: str) -> set[str]:
    """UI text in string literals: capitalized text, a whole sentence, or a template that opens with a value.
    ${...} becomes a {name} placeholder."""
    keys = set()
    for quote, plain, template in STRING.findall(CONSOLE.sub("", code)):
        for text in map(_clean, _variants(template) if template else [plain]):
            if UI_TEXT.match(text) and not (" " not in text and re.search(r"[a-z][A-Z]", text)):
                keys.add(text)
            elif SENTENCE.match(text) or template and _is_ui_template(text):
                keys.add(text)
    return keys


class _Keys(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.keys: set[str] = set()
        self.open: list[tuple[str, bool]] = []  # (tag, skipped)

    def _skipped(self) -> bool:
        return bool(self.open) and self.open[-1][1]

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        skipped = (
            self._skipped()
            or tag in SKIP_TAGS
            or "x-text" in attributes
            or "x-html" in attributes
            or attributes.get("translate") == "no"
            or bool(SKIP_CLASSES & set((attributes.get("class") or "").split()))
        )
        if not skipped:
            self.keys.update(filter(None, (_clean(attributes.get(name)) for name in ATTRS)))
        for name, value in attrs:
            if value and name.startswith(CODE_ATTR):
                self.keys |= literal_keys(value)
        if tag not in VOID_TAGS:
            self.open.append((tag, skipped))

    def handle_endtag(self, tag):
        if any(name == tag for name, _ in self.open):
            while self.open.pop()[0] != tag:
                pass

    def handle_data(self, data):
        if self.open and self.open[-1][0] == "script":
            self.keys |= literal_keys(data)
        elif not self._skipped() and (key := _clean(data)):
            self.keys.add(key)


def source_files(root: Path, ns: str) -> list[Path]:
    if ns == "core":
        webui = root / "webui"
        paths = [webui / "index.html", webui / "index.js", *webui.glob("js/*.js")]
        paths += [path for suffix in ("html", "js") for path in webui.glob(f"components/**/*.{suffix}")]
        base = root
    else:
        base = PLUGIN if ns == PLUGIN.name else root / "plugins" / ns
        paths = [
            path
            for folder in ("webui", "extensions/webui")
            for suffix in ("html", "js")
            for path in (base / folder).glob(f"**/*.{suffix}")
        ]
    return [path for path in paths if not {"vendor", "languages"} & set(path.relative_to(base).parts)] + [
        *base.glob("extensions/python/banners/*.py"),
        *base.glob("plugin.yaml"),
    ]


def source_keys(root: Path, ns: str) -> set[str]:
    keys: set[str] = set()
    for path in source_files(root, ns):
        text = path.read_text(encoding="utf-8")
        if path.suffix == ".html":
            parser = _Keys()
            parser.feed(text)
            keys |= parser.keys
        elif path.suffix == ".yaml":
            keys |= {_clean(value.strip("\"'")) for value in DESCRIPTION.findall(text)}
        else:
            keys |= literal_keys(text)
    return keys


def load(language: str) -> dict[str, dict[str, str]]:
    """The dictionaries are JavaScript modules holding plain JSON: export default {...};"""
    dictionaries = {}
    for path in (PLUGIN / "webui" / "languages" / language).glob("*.js"):
        dictionaries |= json.loads(path.read_text(encoding="utf-8").removeprefix("export default ").rstrip().removesuffix(";"))
    return dictionaries


if __name__ == "__main__":
    dictionaries = load(sys.argv[1])
    root = Path(sys.argv[2]) if len(sys.argv) > 2 else PLUGIN.parents[2]
    namespaces = ["core", PLUGIN.name, *sorted(path.parent.name for path in root.glob("plugins/*/plugin.yaml"))]
    missing = {}
    for ns in namespaces:
        keys, translated = source_keys(root, ns), dictionaries.get(ns, {})
        for key in sorted(set(translated) - keys):
            print(f"stale: {ns}: {key}", file=sys.stderr)
        known = translated if ns == "core" else translated | dictionaries.get("core", {})
        if untranslated := sorted(keys - set(known)):
            missing[ns] = dict.fromkeys(untranslated, "")
    print(json.dumps(missing, ensure_ascii=False, indent=2))
