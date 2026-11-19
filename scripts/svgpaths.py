"""Flatten SVG drawings to path data: the geometry of scripts/panel-art.py (standard library only).

Reads an SVG (Inkscape's, as Rebel Technology's panel drawings are), applies every transform down to the elements,
and gives each shape (path, rect, circle, ellipse, line, polyline, polygon) as absolute path data in the caller's
coordinates: lines and cubic Beziers only (arcs and quadratics are converted), so any affine map keeps them exact.
`fmt` writes the data compactly (relative commands, rounded).

GPLv3, owl-gen-patches (see ../LICENSE, ../ATTRIBUTIONS.md).
"""
import math
import re
import xml.etree.ElementTree as ET

SVG = "{http://www.w3.org/2000/svg}"
INK = "{http://www.inkscape.org/namespaces/inkscape}"
NUM = re.compile(r"[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?")


# ------------------------------------------------------------------ affine maps (a, b, c, d, e, f) as in SVG

def mul(m, n):
    """m after n: the map x -> m(n(x))."""
    a, b, c, d, e, f = m
    A, B, C, D, E, F = n
    return (a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f)


def inv(m):
    a, b, c, d, e, f = m
    det = a * d - b * c
    return (d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det)


def apply(m, p):
    a, b, c, d, e, f = m
    return (a * p[0] + c * p[1] + e, b * p[0] + d * p[1] + f)


ID = (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)


def scale(s, t=None):
    return (s, 0.0, 0.0, s if t is None else t, 0.0, 0.0)


def translate(x, y):
    return (1.0, 0.0, 0.0, 1.0, x, y)


def parse_transform(s):
    m = ID
    for name, args in re.findall(r"(\w+)\s*\(([^)]*)\)", s or ""):
        v = [float(x) for x in NUM.findall(args)]
        if name == "matrix":
            t = tuple(v)
        elif name == "translate":
            t = translate(v[0], v[1] if len(v) > 1 else 0.0)
        elif name == "scale":
            t = scale(v[0], v[1] if len(v) > 1 else None)
        elif name == "rotate":
            r = math.radians(v[0])
            t = (math.cos(r), math.sin(r), -math.sin(r), math.cos(r), 0.0, 0.0)
            if len(v) == 3:
                t = mul(translate(v[1], v[2]), mul(t, translate(-v[1], -v[2])))
        elif name == "skewX":
            t = (1.0, 0.0, math.tan(math.radians(v[0])), 1.0, 0.0, 0.0)
        elif name == "skewY":
            t = (1.0, math.tan(math.radians(v[0])), 0.0, 1.0, 0.0, 0.0)
        else:
            raise ValueError(f"transform {name}")
        m = mul(m, t)
    return m


# ------------------------------------------------------------------ path data -> subpaths of absolute segments
# A subpath: [start, [("L", p) | ("C", p1, p2, p), ...], closed]

def _arc(p0, rx, ry, phi, large, sweep, p):
    """An SVG elliptical arc as cubic segments (the endpoint parametrisation of SVG 1.1, appendix F.6)."""
    if p0 == p:
        return []
    if rx == 0 or ry == 0:
        return [("L", p)]
    rx, ry = abs(rx), abs(ry)
    cp, sp = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    dx, dy = (p0[0] - p[0]) / 2, (p0[1] - p[1]) / 2
    x1, y1 = cp * dx + sp * dy, -sp * dx + cp * dy
    lam = (x1 / rx) ** 2 + (y1 / ry) ** 2
    if lam > 1:
        rx, ry = rx * math.sqrt(lam), ry * math.sqrt(lam)
    num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1
    den = rx * rx * y1 * y1 + ry * ry * x1 * x1
    k = math.sqrt(max(0.0, num / den)) * (-1 if large == sweep else 1)
    cx1, cy1 = k * rx * y1 / ry, -k * ry * x1 / rx
    cx, cy = cp * cx1 - sp * cy1 + (p0[0] + p[0]) / 2, sp * cx1 + cp * cy1 + (p0[1] + p[1]) / 2

    def ang(u, v):
        a = math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])
        return a
    t1 = ang((1, 0), ((x1 - cx1) / rx, (y1 - cy1) / ry))
    dt = ang(((x1 - cx1) / rx, (y1 - cy1) / ry), ((-x1 - cx1) / rx, (-y1 - cy1) / ry))
    if not sweep and dt > 0:
        dt -= 2 * math.pi
    elif sweep and dt < 0:
        dt += 2 * math.pi
    n = max(1, int(math.ceil(abs(dt) / (math.pi / 2) - 1e-9)))
    h = dt / n
    al = 4 / 3 * math.tan(h / 4)
    out = []

    def pt(t):
        return (cx + rx * math.cos(t) * cp - ry * math.sin(t) * sp, cy + rx * math.cos(t) * sp + ry * math.sin(t) * cp)

    def dv(t):
        return (-rx * math.sin(t) * cp - ry * math.cos(t) * sp, -rx * math.sin(t) * sp + ry * math.cos(t) * cp)
    t = t1
    for i in range(n):
        a, b = pt(t), pt(t + h)
        da, db = dv(t), dv(t + h)
        out.append(("C", (a[0] + al * da[0], a[1] + al * da[1]), (b[0] - al * db[0], b[1] - al * db[1]),
                    p if i == n - 1 else b))
        t += h
    return out


def parse_path(d):
    toks = re.findall(r"[MmLlHhVvCcSsQqTtAaZz]|" + NUM.pattern, d)
    subs, cur, start = [], (0.0, 0.0), (0.0, 0.0)
    sub = None
    i, cmd, last_c, last_q = 0, None, None, None

    def nums(k):
        nonlocal i
        v = [float(x) for x in toks[i:i + k]]
        i += k
        return v
    while i < len(toks):
        if re.match(r"[A-Za-z]", toks[i]):
            cmd = toks[i]
            i += 1
            if cmd in "Zz":
                if sub:
                    sub[2] = True
                cur = start
                sub = None
                last_c = last_q = None
                continue
        elif cmd is None:
            raise ValueError("path data without a command")
        rel = cmd.islower()
        C = cmd.upper()
        ox, oy = cur if rel else (0.0, 0.0)
        if C == "M":
            x, y = nums(2)
            cur = start = (ox + x, oy + y)
            sub = [cur, [], False]
            subs.append(sub)
            cmd = "l" if rel else "L"
            last_c = last_q = None
            continue
        if sub is None:  # a drawing command after Z starts at the last point
            sub = [cur, [], False]
            subs.append(sub)
            start = cur
        segs = sub[1]
        if C == "L":
            x, y = nums(2)
            cur = (ox + x, oy + y)
            segs.append(("L", cur))
            last_c = last_q = None
        elif C == "H":
            (x,) = nums(1)
            cur = ((ox if rel else 0.0) + x, cur[1])
            segs.append(("L", cur))
            last_c = last_q = None
        elif C == "V":
            (y,) = nums(1)
            cur = (cur[0], (oy if rel else 0.0) + y)
            segs.append(("L", cur))
            last_c = last_q = None
        elif C in "CS":
            if C == "C":
                x1, y1, x2, y2, x, y = nums(6)
                p1 = (ox + x1, oy + y1)
            else:
                x2, y2, x, y = nums(4)
                p1 = (2 * cur[0] - last_c[0], 2 * cur[1] - last_c[1]) if last_c else cur
            p2, p = (ox + x2, oy + y2), (ox + x, oy + y)
            segs.append(("C", p1, p2, p))
            last_c, last_q, cur = p2, None, p
        elif C in "QT":
            if C == "Q":
                x1, y1, x, y = nums(4)
                q = (ox + x1, oy + y1)
            else:
                x, y = nums(2)
                q = (2 * cur[0] - last_q[0], 2 * cur[1] - last_q[1]) if last_q else cur
            p = (ox + x, oy + y)
            segs.append(("C", (cur[0] + 2 / 3 * (q[0] - cur[0]), cur[1] + 2 / 3 * (q[1] - cur[1])),
                         (p[0] + 2 / 3 * (q[0] - p[0]), p[1] + 2 / 3 * (q[1] - p[1])), p))
            last_q, last_c, cur = q, None, p
        elif C == "A":
            rx, ry, phi, large, sweep, x, y = nums(7)
            p = (ox + x, oy + y)
            segs.extend(_arc(cur, rx, ry, phi, int(large), int(sweep), p))
            cur = p
            last_c = last_q = None
    return subs


def _ellipse(cx, cy, rx, ry):
    k = 0.5522847498
    return [[(cx + rx, cy), [
        ("C", (cx + rx, cy + k * ry), (cx + k * rx, cy + ry), (cx, cy + ry)),
        ("C", (cx - k * rx, cy + ry), (cx - rx, cy + k * ry), (cx - rx, cy)),
        ("C", (cx - rx, cy - k * ry), (cx - k * rx, cy - ry), (cx, cy - ry)),
        ("C", (cx + k * rx, cy - ry), (cx + rx, cy - k * ry), (cx + rx, cy))], True]]


def shape(e):
    """An element's geometry in its own coordinates (no transform), or None if it draws nothing."""
    tag = e.tag.replace(SVG, "")
    g = lambda k, dflt=0.0: float(NUM.match(e.get(k)).group()) if e.get(k) else dflt  # noqa: E731
    if tag == "path":
        return parse_path(e.get("d", ""))
    if tag == "rect":
        x, y, w, h = g("x"), g("y"), g("width"), g("height")
        rx = g("rx", None) if e.get("rx") else (g("ry", None) if e.get("ry") else 0.0)
        ry = g("ry", None) if e.get("ry") else rx
        if not rx:
            return [[(x, y), [("L", (x + w, y)), ("L", (x + w, y + h)), ("L", (x, y + h))], True]]
        rx, ry = min(rx, w / 2), min(ry, h / 2)
        d = (f"M{x + rx},{y} H{x + w - rx} A{rx},{ry} 0 0 1 {x + w},{y + ry} V{y + h - ry} A{rx},{ry} 0 0 1 "
             f"{x + w - rx},{y + h} H{x + rx} A{rx},{ry} 0 0 1 {x},{y + h - ry} V{y + ry} A{rx},{ry} 0 0 1 {x + rx},{y} Z")
        return parse_path(d)
    if tag == "circle":
        return _ellipse(g("cx"), g("cy"), g("r"), g("r"))
    if tag == "ellipse":
        return _ellipse(g("cx"), g("cy"), g("rx"), g("ry"))
    if tag == "line":
        return [[(g("x1"), g("y1")), [("L", (g("x2"), g("y2")))], False]]
    if tag in ("polyline", "polygon"):
        v = [float(x) for x in NUM.findall(e.get("points", ""))]
        pts = list(zip(v[0::2], v[1::2]))
        if not pts:
            return None
        return [[pts[0], [("L", p) for p in pts[1:]], tag == "polygon"]]
    return None


def transformed(subs, m):
    out = []
    for s0, segs, closed in subs:
        out.append([apply(m, s0), [(k, *[apply(m, p) for p in pts]) for k, *pts in segs], closed])
    return out


# ------------------------------------------------------------------ the document

class Doc:
    """An SVG file: its elements by id, and each element's map to the document's user units."""

    def __init__(self, path):
        self.root = ET.parse(path).getroot()
        self.parent = {c: p for p in self.root.iter() for c in p}
        self.ids = {e.get("id"): e for e in self.root.iter() if e.get("id")}

    def ctm(self, e):
        """The map from e's own coordinates to the document's user units (its transform and its ancestors')."""
        chain = []
        while e is not None:
            chain.append(e)
            e = self.parent.get(e)
        m = ID
        for x in reversed(chain):
            m = mul(m, parse_transform(x.get("transform")))
        return m

    def shapes(self, e, m=ID):
        """Every shape at or under e: [(element, subpaths in the coordinates `m` maps the user units to)]."""
        out = []
        base = mul(m, self.ctm(self.parent[e]) if e in self.parent else ID)

        def walk(x, t):
            t = mul(t, parse_transform(x.get("transform")))
            tag = x.tag.replace(SVG, "")
            if tag in ("defs", "metadata", "title", "desc") or tag.startswith("{"):
                return
            if "display:none" in (x.get("style") or "").replace(" ", ""):
                return
            s = shape(x)
            if s:
                out.append((x, transformed(s, t)))
            for c in x:
                walk(c, t)
        walk(e, base)
        return out


def bbox(subs):
    xs, ys = [], []
    for s0, segs, _ in subs:
        for p in [s0] + [q for seg in segs for q in seg[1:]]:
            xs.append(p[0])
            ys.append(p[1])
    return (min(xs), min(ys), max(xs), max(ys))


def union(boxes):
    boxes = list(boxes)
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


# ------------------------------------------------------------------ writing

def _num(v, nd):
    s = f"{round(v, nd):.{nd}f}".rstrip("0").rstrip(".")
    if s in ("-0", ""):
        s = "0"
    if s.startswith("0."):
        s = s[1:]
    elif s.startswith("-0."):
        s = "-" + s[2:]
    return s


def _join(vals, prev=""):
    """Numbers with the fewest separators: none before a '-', nor before a '.' after a number with a '.'."""
    out = ""
    for s in vals:
        if prev and not (s.startswith("-") or (s.startswith(".") and "." in prev)):
            out += " "
        out += s
        prev = s
    return out


def fmt(subs, nd=2):
    """Compact path data: relative commands, `nd` decimals (rounding accumulated, so no drift)."""
    out = []
    q = lambda v: round(v * 10 ** nd)  # noqa: E731 integer grid: relative steps add up exactly
    pen = (0, 0)
    first = True
    for s0, segs, closed in subs:
        p0 = (q(s0[0]), q(s0[1]))
        if first:
            out.append("M" + _join([_num(p0[0] / 10 ** nd, nd), _num(p0[1] / 10 ** nd, nd)]))
            first = False
        else:
            out.append("m" + _join([_num((p0[0] - pen[0]) / 10 ** nd, nd), _num((p0[1] - pen[1]) / 10 ** nd, nd)]))
        pen = p0
        last, last_num = None, ""
        for k, *pts in segs:
            qp = [(q(p[0]), q(p[1])) for p in pts]
            rel = [((x - pen[0]) / 10 ** nd, (y - pen[1]) / 10 ** nd) for x, y in qp]
            if k == "L":
                dx, dy = rel[0]
                if dx == 0 and dy == 0:
                    continue
                if dy == 0:
                    c, vals = "h", [_num(dx, nd)]
                elif dx == 0:
                    c, vals = "v", [_num(dy, nd)]
                else:
                    c, vals = "l", [_num(dx, nd), _num(dy, nd)]
            else:
                c, vals = "c", [_num(v, nd) for p in rel for v in p]
            if c == last and c in "lc":
                out.append(_join(vals, last_num))
            else:
                out.append(c + _join(vals))
            last, last_num = c, vals[-1]
            pen = qp[-1]
        if closed:
            out.append("z")
            pen = p0
    return "".join(out)
