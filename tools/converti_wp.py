#!/usr/bin/env python3
"""Converte le pagine esportate dal WordPress locale (Simply Static) in template Jinja.
Usato una volta per la migrazione: da qui in poi si modificano i template.
Uso: python tools/converti_wp.py CARTELLA_EXPORT
"""
import json, re, sys
from pathlib import Path
from bs4 import BeautifulSoup, NavigableString, Comment

SRC = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "templates" / "pages"
DOM = "https://www.accademianauticapantarei.it"
FAKE = "https://anpr-static.invalid"
IMMAGINI = set()

KEEP_PREFIX = ("anpr-", "fc-", "form-contatti")
KEEP = {"is-style-outline"}

def img_name(src):
    name = src.split("?")[0].rsplit("/", 1)[-1]
    name = re.sub(r"-\d+x\d+(\.[a-z]+)$", r"\1", name)  # versione originale, non le miniature
    name = re.sub(r"-scaled(\.[a-z]+)$", r"\1", name)
    IMMAGINI.add(src.split("?")[0])
    return name

def link(href):
    if href.startswith(FAKE + "/wp-content/uploads/"):
        return "{{ url('static/img/%s') }}" % img_name(href)
    if href.startswith(FAKE):
        p = href[len(FAKE):].lstrip("/")
        p, _, frag = p.partition("#")
        return "{{ url('%s%s') }}" % (p, ("#" + frag) if frag else "")
    return href

def clean_classes(el):
    cls = [c for c in el.get("class", []) if c.startswith(KEEP_PREFIX) or c in KEEP]
    if cls: el["class"] = cls
    elif "class" in el.attrs: del el["class"]

def convert(el):
    for c in el.find_all(string=lambda t: isinstance(t, Comment)):
        c.extract()
    for x in el.select("style, script, noscript"):
        x.decompose()
    for x in el.select(".wp-block-spacer"):
        x.decompose()
    # contenitori interni di Gutenberg: tolti
    for x in el.select(".wp-block-group__inner-container"):
        x.unwrap()
    for x in el.find_all(True):
        cl = x.get("class", [])
        if "wp-block-columns" in cl:
            x["class"] = ["cols"] + [c for c in cl if c.startswith("anpr-")]
            continue
        if "wp-block-column" in cl:
            x["class"] = ["col"] + [c for c in cl if c.startswith("anpr-")]
            continue
        if "wp-block-buttons" in cl:
            x["class"] = ["btns"]; continue
        if "wp-block-button" in cl:
            a = x.find("a")
            if a:
                a["class"] = ["btn"] + (["btn-ghost"] if "is-style-outline" in cl else [])
            x.unwrap(); continue
        if "wp-block-gallery" in cl:
            x["class"] = ["gallery"]; continue
        if "wp-block-table" in cl:
            x.name = "div"; x["class"] = ["table"]; continue
        if x.name == "a" and "btn" in x.get("class", []):
            continue
        clean_classes(x)
        for k in list(x.attrs):
            if k in ("id", "class", "href", "src", "alt", "target", "rel", "colspan", "rowspan", "open", "data-anpr-rec", "data-max", "data-mode", "data-lazy", "data-sede", "aria-label", "aria-hidden", "width", "height", "name", "type", "value", "for", "required", "placeholder", "rows", "autocomplete", "checked", "selected", "maxlength", "inputmode", "pattern", "tabindex", "loading", "method", "action", "novalidate", "title", "datetime", "scope", "role", "aria-live", "aria-current", "hidden"):
                continue
            del x[k]
        if x.name == "img":
            x["src"] = link(x["src"])
            x["loading"] = "lazy"
            x["decoding"] = "async"
        if x.name == "a" and x.get("href"):
            x["href"] = link(x["href"])
    for a in el.find_all("a", class_="btn"):
        if a.get("href"): a["href"] = link(a["href"])
    # sezioni di primo livello
    for g in el.find_all("div", recursive=False):
        cl = g.get("class", [])
        g.name = "section"
    for x in el.select("div.wp-block-group, figure.wp-block-image"):
        pass
    for x in el.find_all(["div", "section", "figure", "span"]):
        if not x.attrs and x.name in ("div", "span"):
            x.unwrap()

def pretty(el):
    html = "".join(str(c) for c in el.contents)
    html = re.sub(r"\n\s*\n+", "\n", html)
    html = re.sub(r">\s+<", ">\n<", html)
    html = html.replace("&amp;#", "&#")
    # note di revisione tra parentesi quadre: evidenziate in anteprima, tolte dal sito pubblicato
    html = re.sub(r"\s?\[((?:Da |DA |Verificare|Confermare|Giordano:|Dato non|Elenco ripreso|Indicare|Numero|Prezz|Se in futuro|Tempi di)[^\]]{3,300})\]", r' <span class="todo">[\1]</span>', html)
    html = re.sub(r"http://localhost:8888/(?:anpr/)?([a-z0-9/-]*)", lambda m: "{{ url('%s') }}" % m.group(1), html)
    return html.strip()

def main():
    pagine = []
    for f in sorted(SRC.glob("**/index.html")):
        rel = f.parent.relative_to(SRC).as_posix()
        slug = "index" if rel == "." else rel
        s = BeautifulSoup(f.read_text(encoding="utf-8"), "lxml")
        title = s.title.get_text(strip=True)
        desc = (s.select_one('meta[name="description"]') or {}).get("content", "")
        og = (s.select_one('meta[property="og:image"]') or {}).get("content", "")
        ld = s.select_one('script.yoast-schema-graph')
        schema = ""
        if ld:
            data = json.loads(ld.string)
            for n in data.get("@graph", []):
                if n.get("@type") == "WebSite":
                    n.pop("potentialAction", None)  # niente ricerca interna nel sito statico
            schema = json.dumps(data, ensure_ascii=False, indent=1).replace(FAKE, DOM)
            schema = re.sub(DOM + r"/wp-content/uploads/\d{4}/\d{2}/([^\"]+)", lambda m: DOM + "/static/img/" + img_name(FAKE + "/wp-content/uploads/x/" + m.group(1)), schema)
        main = s.select_one(".entry-content")
        convert(main)
        body = pretty(main)
        og_rel = ("static/img/" + img_name(og)) if og else ""
        tpl = ['{% extends "base.html" %}',
               "{% block title %}" + title + "{% endblock %}",
               "{% block description %}" + desc + "{% endblock %}"]
        if og_rel:
            tpl.append("{% block og_image %}" + og_rel + "{% endblock %}")
        if schema:
            tpl.append("{% block schema %}\n" + schema + "\n{% endblock %}")
        tpl.append("{% block main %}\n" + body + "\n{% endblock %}\n")
        dest = OUT / (slug + ".html")
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text("\n".join(tpl), encoding="utf-8")
        pagine.append(slug)
    (ROOT / "tools" / "immagini_wp.txt").write_text("\n".join(sorted(IMMAGINI)) + "\n")
    print(len(pagine), "pagine,", len(IMMAGINI), "immagini")

main()
