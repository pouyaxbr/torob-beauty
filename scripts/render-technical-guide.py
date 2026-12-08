"""Render the personal HTML technical guide with markdown-it-py 4.0.0."""
from html import escape
from pathlib import Path
from os.path import relpath
from urllib.parse import urlsplit
import re

from markdown_it import MarkdownIt

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
SOURCE = DOCS / "TECHNICAL-GUIDE.md"

STYLES = """
@font-face {
  font-family: Vazirmatn;
  src: url("../public/fonts/Vazirmatn-FD-Regular.woff2") format("woff2");
  font-display: swap;
}
:root {
  color-scheme: light dark;
  --bg: #f7f7fa; --panel: #fff; --text: #22212b; --muted: #585768;
  --line: #dfdee6; --accent: #aa2146; --subtle: #f9ecf1;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #19181f; --panel: #24232c; --text: #efedf4; --muted: #c1bdcc;
    --line: #45424f; --accent: #ff9db7; --subtle: #3a2932;
  }
}
* { box-sizing: border-box }
body {
  margin: 0; background: var(--bg); color: var(--text);
  font: 16px/1.95 Vazirmatn, Tahoma, sans-serif;
}
a { color: var(--accent); text-underline-offset: .25em }
a:focus-visible, .table-scroll:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px }
.layout {
  max-width: 1280px; margin: auto; padding: 32px 24px;
  display: grid; grid-template-columns: minmax(195px, 250px) minmax(0, 1fr);
  gap: 24px; align-items: start;
}
nav {
  position: sticky; top: 24px; border: 1px solid var(--line); border-radius: 16px;
  background: var(--panel); padding: 16px;
}
nav strong { display: block; padding: 2px 8px 8px }
nav a {
  display: block; color: var(--text); padding: 6px 8px;
  font-size: .9rem; line-height: 1.65; text-decoration: none; border-radius: 6px;
}
nav a:hover, nav a:focus-visible { color: var(--accent); background: var(--subtle) }
main { min-width: 0 }
header, section {
  border: 1px solid var(--line); border-radius: 18px; background: var(--panel);
  padding: clamp(18px, 3vw, 36px); margin-block-end: 18px; overflow-wrap: anywhere;
}
header { grid-column: 1 / -1; margin: 0; border-block-start: 4px solid var(--accent) }
header p { color: var(--muted) }
h1, h2, h3 { line-height: 1.55; margin: 0 0 .65em; color: var(--text) }
h1 { font-size: clamp(1.6rem, 3.2vw, 2.45rem) }
h2 { font-size: clamp(1.24rem, 2.6vw, 1.65rem) }
h3 { margin-block-start: 1.65em; font-size: 1.12rem }
section { scroll-margin-block-start: 16px }
p, ul, ol, pre, .table-scroll { margin: 0 0 1.1rem }
section > :last-child, header > :last-child { margin-bottom: 0 }
ol, ul { padding-inline-start: 1.3rem }
li + li { margin-block-start: .45rem }
.table-scroll { overflow: auto; border: 1px solid var(--line); border-radius: 10px }
table { border-collapse: collapse; width: 100%; min-width: 480px; font-size: .92rem }
table:has(th:nth-child(2):last-child) { min-width: 0 }
td, th { text-align: start; padding: 9px 13px; vertical-align: top }
th { background: var(--subtle) }
tr + tr td, tbody tr:first-child td { border-top: 1px solid var(--line) }
pre { direction: ltr; text-align: left; overflow: auto; padding: 14px; border-radius: 8px; background: var(--subtle) }
code { direction: ltr; unicode-bidi: isolate; font-size: .85em }
@media (max-width: 760px) {
  .layout { grid-template-columns: minmax(0, 1fr); gap: 16px; padding: 16px 12px }
  nav { position: static }
  nav a { display: inline-block }
}
@media print {
  :root { color-scheme: light; --bg: #fff; --panel: #fff; --text: #111; --line: #999; --accent: #6d1730 }
  .layout { display: block; padding: 0 }
  nav { display: none }
  header, section { border: 0; padding: 0 }
  h2, h3 { break-after: avoid }
  tr { break-inside: avoid }
  table { min-width: 0 }
}
"""


def render():
    parser = MarkdownIt("commonmark").enable("table")
    tokens = parser.parse(SOURCE.read_text(encoding="utf-8"))
    sections = []
    start = 0
    nav = []

    for index, token in enumerate(tokens):
        if token.type != "heading_open" or token.tag != "h2":
            continue
        fragment = parser.renderer.render(tokens[start:index], parser.options, {})
        sections.append(fragment)
        label = tokens[index + 1].content
        nav.append((f"section-{len(nav) + 1}", label))
        start = index
    sections.append(parser.renderer.render(tokens[start:], parser.options, {}))

    links = "".join(f'<a href="#{anchor}">{escape(label)}</a>' for anchor, label in nav)
    cards = []
    for (anchor, _), segment in zip(nav, sections[1:], strict=True):
        segment = re.sub(
            r"<table>(.*?)</table>",
            r'<div class="table-scroll" tabindex="0" role="region" aria-label="جدول راهنما"><table>\1</table></div>',
            segment, flags=re.DOTALL,
        )
        cards.append(f'<section id="{anchor}">{segment}</section>')
    page = f"""<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>راهنمای فنی ترب بیوتی و میکسین نوبت‌دهی</title>
  <style>{STYLES}</style>
</head>
<body>
  <div class="layout">
    <header>{sections[0]}</header>
    <nav aria-label="فهرست راهنما"><strong>فهرست راهنما</strong>{links}</nav>
    <main>{''.join(cards)}</main>
  </div>
</body>
</html>
"""
    output = DOCS.parent.parent / "work" / "personal-learning" / "TECHNICAL-GUIDE.html"
    output.parent.mkdir(parents=True, exist_ok=True)
    def relocate(match):
        prefix, link = match.groups()
        if link.startswith(("#", "/")) or urlsplit(link).scheme:
            return match.group()
        return prefix + relpath(DOCS, output.parent) + "/" + link
    page = re.sub(r'(href="|url\(")([^"]+)', relocate, page)
    output.write_text(page, encoding="utf-8")


if __name__ == "__main__":
    render()
