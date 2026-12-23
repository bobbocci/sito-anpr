#!/usr/bin/env python3
"""Genera il sito statico dell'Accademia Nautica Panta Rei.

Uso:
    python build.py            # build di produzione in dist/ (URL puliti, note tolte)
    python build.py --preview  # anteprima in preview/ (link a index.html, note gialle visibili, modulo spento)

Ogni file in templates/pages/ diventa una pagina. Il nome del file decide l'URL:
    templates/pages/index.html            -> /
    templates/pages/corso-vela-di-base.html -> /corso-vela-di-base/

Note di revisione (solo anteprima, tolte dal sito pubblicato):
    <div class="nota">...</div>        nota a blocco, su una riga
    <span class="todo">[...]</span>    dato da confermare dentro il testo
"""
import hashlib
import json
import posixpath
import re
import shutil
import sys
from datetime import date
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, StrictUndefined

ROOT = Path(__file__).parent
PREVIEW = "--preview" in sys.argv
OUT = ROOT / ("preview" if PREVIEW else "dist")
SITE = json.loads((ROOT / "site.json").read_text(encoding="utf-8"))
PAGES_DIR = ROOT / "templates" / "pages"
NOINDEX = {"404/"}  # mai in sitemap
NOTA = re.compile(r'[ \t]*<div class="nota[^"]*">.*?</div>\n?', re.S)
TODO = re.compile(r'\s?<span class="todo">(.*?)</span>', re.S)


def page_path(tpl: Path) -> str:
    rel = tpl.relative_to(PAGES_DIR).with_suffix("").as_posix()
    if rel == "index":
        return ""
    if rel.endswith("/index"):
        rel = rel[: -len("/index")]
    return rel + "/"


def make_url(current: str):
    """url(target): link relativo da 'current' a 'target', valido offline e online."""

    def url(target: str = "") -> str:
        anchor = ""
        if "#" in target:
            target, anchor = target.split("#", 1)
            anchor = "#" + anchor
        is_page = target == "" or target.endswith("/")
        base = current.rstrip("/") if current else ""
        rel = posixpath.relpath(target or ".", base or ".")
        if is_page:
            rel = "" if rel == "." else rel + "/"
            if PREVIEW:
                rel += "index.html"
            elif rel == "":
                rel = "./"
        return rel + anchor

    return url


def ver(rel: str) -> str:
    """Hash del file: cambia a ogni modifica, così il browser non usa file vecchi dalla cache."""
    return hashlib.md5((ROOT / rel).read_bytes()).hexdigest()[:8]


def sezione(path: str) -> str:
    """Pagina di sezione (hub) a cui appartiene la pagina: serve al menu."""
    for hub, figli in SITE["sezioni"].items():
        if path == hub or path in figli:
            return hub
    return path


def main() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()

    env = Environment(
        loader=FileSystemLoader(ROOT / "templates"),
        undefined=StrictUndefined,
        trim_blocks=True,
        lstrip_blocks=True,
        autoescape=False,
    )

    pages, note, da_confermare = [], 0, []
    for tpl in sorted(PAGES_DIR.rglob("*.html")):
        path = page_path(tpl)
        name = tpl.relative_to(ROOT / "templates").as_posix()
        html = env.get_template(name).render(
            site=SITE,
            path=path,
            sezione=sezione(path),
            url=make_url(path),
            canonical=SITE["dominio"] + "/" + path,
            preview=PREVIEW,
            anno=date.today().year,
            ver=ver,
            noindex=path in NOINDEX,
        )
        if not PREVIEW:
            html, n = NOTA.subn("", html)
            note += n
            for m in TODO.finditer(html):
                da_confermare.append(f"/{path}: {m.group(1)}")
            html = TODO.sub("", html)
        dest = OUT / path / "index.html"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(html, encoding="utf-8")
        pages.append(path)

    shutil.copytree(ROOT / "static", OUT / "static")
    if not PREVIEW:
        shutil.copytree(ROOT / "public", OUT, dirs_exist_ok=True)
        (OUT / "config.example.php").unlink(missing_ok=True)
        today = date.today().isoformat()
        urls = "\n".join(
            f"  <url><loc>{SITE['dominio']}/{p}</loc><lastmod>{today}</lastmod></url>"
            for p in pages
            if p not in NOINDEX
        )
        (OUT / "sitemap.xml").write_text(
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            f"{urls}\n</urlset>\n",
            encoding="utf-8",
        )
        robots = (
            f"User-agent: *\nAllow: /\n\nSitemap: {SITE['dominio']}/sitemap.xml\n"
            if SITE.get("online")
            else "User-agent: *\nDisallow: /\n"
        )
        (OUT / "robots.txt").write_text(robots, encoding="utf-8")

    msg = f"{len(pages)} pagine generate in {OUT.name}/"
    if note:
        msg += f" ({note} note tolte)"
    print(msg)
    if da_confermare:
        print(f"{len(da_confermare)} dati da confermare tolti dal sito pubblicato (visibili in anteprima):")
        for riga in da_confermare:
            print("  -", re.sub(r"<[^>]+>", "", riga))


if __name__ == "__main__":
    main()
