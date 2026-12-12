"""Check the built sitemap against the public HTML and inventory the page metadata."""
from collections import Counter, defaultdict
from html.parser import HTMLParser
import json
import re
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree as ET

SITEMAP = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
IMAGE = "{http://www.google.com/schemas/sitemap-image/1.1}"


def _public_path(url, base):
    """Accept local public files and directories only, without aliases or dot segments."""
    if not url.startswith(base + "/"):
        return None
    path = url[len(base):]
    if re.fullmatch(r"/(?:[\w-][\w.-]*/)*(?:[\w-][\w.-]*)?", path):
        return path
    return None


def _typed(data):
    # Check the JSON-LD shape only. A search engine may have additional requirements.
    if isinstance(data, list):
        return bool(data) and all(_typed(node) for node in data)
    if not isinstance(data, dict):
        return False
    if "@graph" in data:
        return _typed(data["@graph"])
    types = data.get("@type")
    if not isinstance(types, list):
        types = [types]
    return bool(types) and all(isinstance(t, str) and t.strip() for t in types)


class Page(HTMLParser):
    """Inspect static HTML, excluding SVG titles, scripts and other body text from metadata."""

    def __init__(self, source):
        super().__init__()
        self.meta = defaultdict(list)
        self.head = False
        self.capture = None
        self.links = set()
        self.headings = 0
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "head":
            self.head = True
        if tag == "a" and a.get("href"):
            self.links.add(a["href"])
        if tag == "h1":
            self.headings += 1
        if tag == "script" and a.get("type") == "application/ld+json":
            self.capture = tag
            self.meta[tag].append("")
        if not self.head:
            return
        if tag == "title":
            self.capture = tag
            self.meta[tag].append("")
        elif tag == "link" and "canonical" in (a.get("rel") or "").lower().split():
            self.meta["canonical"].append(a.get("href") or "")
        elif tag == "meta":
            key = (a.get("name") or a.get("property") or "").lower()
            self.meta[key].append((a.get("content") or "").strip())

    def handle_data(self, data):
        if self.capture:
            self.meta[self.capture][-1] += data

    def handle_endtag(self, tag):
        if tag == self.capture:
            self.capture = None
        if tag == "head":
            self.head = False

    def check(self, url, dist, base):
        if self.meta["canonical"] != [url]:
            raise ValueError(f"{url}: expected one self-referencing canonical link")
        for key in ("title", "description"):
            if len(self.meta[key]) != 1 or not self.meta[key][0].strip():
                raise ValueError(f"{url}: expected one non-empty {key}")
        for value in self.meta["robots"] + self.meta["googlebot"]:
            if re.search(r"\b(noindex|none)\b", value, re.I):
                raise ValueError(f"{url}: sitemap page has a noindex directive")

        issues = []
        if self.headings != 1:
            issues.append(f"Found {self.headings} H1 headings")
        if not self.meta["script"]:
            issues.append("Missing structured data")
        else:
            try:
                for script in self.meta["script"]:
                    if not _typed(json.loads(script)):
                        issues.append("Check structured data types")
                        break
            except ValueError:
                issues.append("Invalid JSON in structured data")
        for key in ("og:title", "og:description", "og:url", "og:image", "og:type"):
            values = self.meta[key]
            if not values or not values[0]:
                issues.append(f"Missing {key}")
            elif key == "og:url" and values != [url]:
                issues.append("Check og:url against the canonical URL")
            elif key == "og:image":
                for value in values:
                    path = _public_path(value, base)
                    if not path or not (dist / path[1:]).is_file():
                        issues.append("Check og:image URL")
                        break
        return issues


def _kind(path):
    if path in {"/", "/articles/", "/packet-trace/", "/press/", "/views/", "/privacy/", "/contact/"}:
        return "other"
    if re.fullmatch(r"/articles/[a-z0-9-]+/", path):
        return "article"
    if re.fullmatch(r"/apps/[a-z0-9-]+/(?:[a-z0-9-]+/)?", path):
        return "app"
    raise ValueError(f"Unexpected sitemap path: {path}")


def _loc(element, namespace, base):
    local = element.findall(namespace + "loc")
    if len(local) != 1 or not local[0].text:
        raise ValueError("Expected one sitemap location per URL or image")
    url = local[0].text.strip()
    path = _public_path(url, base)
    if not path:
        raise ValueError(f"Invalid or off-site sitemap URL: {url}")
    return path


def write(dist, base, games, modes=None):
    """Fail unpublishable entries and expose advisory findings to the local report reader."""
    base = base.rstrip("/")
    catalogue = [{"slug": game["slug"], "name": game["name"],
                  "play": f"/play/{game['slug']}/", "guide": f"/games/{game['slug']}/"}
                 for game in games if game.get("published", True)]
    routes = {game[kind]: (kind, game["slug"]) for game in catalogue for kind in ("play", "guide")}
    for slug, filename in (modes or {}).items():
        play = f"/play/{slug}/"
        if (play not in routes or not re.fullmatch(r"[a-z0-9-]+\.html", filename)
                or filename in {"index.html", "game.html"}):
            raise ValueError(f"Invalid sitemap mode: {play}{filename}")
        routes[play + filename.removesuffix(".html")] = ("mode", slug)
    pages, outbound = {}, {}
    root = ET.parse(dist / "sitemap.xml").getroot()
    if root.tag != SITEMAP + "urlset":
        raise ValueError("Expected a sitemap urlset")
    for item in root.findall(SITEMAP + "url"):
        path = _loc(item, SITEMAP, base)
        if path in pages:
            raise ValueError(f"Duplicate sitemap URL: {path}")
        kind, slug = routes[path] if path in routes else (_kind(path), None)
        source = dist / path[1:]
        source = source.with_suffix(".html") if kind == "mode" else source / "index.html"
        if not source.is_file():
            raise ValueError(f"Missing sitemap page: {path}")
        page = Page(source.read_text(encoding="utf-8"))
        issues = page.check(base + path, dist, base)
        images = [_loc(img, IMAGE, base) for img in item.findall(IMAGE + "image")]
        for image in images:
            if not (dist / image[1:]).is_file():
                raise ValueError(f"{path}: missing sitemap image {image}")
        pages[path] = dict(path=path, title=page.meta["title"][0].strip(),
                           description=page.meta["description"][0], game=slug, kind=kind,
                           modified=item.findtext(SITEMAP + "lastmod"), images=images, issues=issues)
        links = {urlsplit(urljoin(base + path, href)) for href in page.links}
        outbound[path] = {link.path for link in links if link.scheme + "://" + link.netloc == base}
    missing = (set(routes) | {"/"}) - pages.keys()
    if missing:
        raise ValueError("Missing sitemap URLs: " + ", ".join(sorted(missing)))

    inbound = Counter(target for origin, links in outbound.items() for target in links if target != origin)
    reachable, pending = set(), {"/"}
    while pending:
        path = pending.pop()
        reachable.add(path)
        pending.update((outbound[path] & pages.keys()) - reachable)
    for path, entry in pages.items():
        entry["inbound"] = inbound[path]
        if path not in reachable:
            entry["issues"].append("No internal link path from the homepage")
    for key in ("title", "description"):
        counts = Counter(p[key].casefold() for p in pages.values())
        for entry in pages.values():
            if counts[entry[key].casefold()] > 1:
                entry["issues"].append(f"Duplicate {key}")

    output = dist / "admin/seo/inventory.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    inventory = {"pages": list(pages.values()), "games": catalogue}
    output.write_text(json.dumps(inventory, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
