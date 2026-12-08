#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["fonttools>=4.55", "uharfbuzz>=0.45"]
# ///
# cspell:ignore uharfbuzz instancer wght wdth opsz upem liga calt ntos
"""Draw the images the repository README embeds, into .github/readme/.

GitHub shows README images through <img>, where only the reader's installed
fonts exist. To keep Entro Auth's typefaces, every piece of text is converted to
outlines here: Bricolage Grotesque for display, Martian Mono for the technical
voice and Inter for body text (all SIL OFL). The fonts are downloaded once into
.nope/readme-fonts and are not committed.

Animation is CSS @keyframes inside the SVGs, which browsers run for <img> too;
the first frame is the finished picture, and prefers-reduced-motion stops it.

Run from the repository root:  uv run scripts/readme-art.py
"""

from __future__ import annotations

import html
import urllib.request
from dataclasses import dataclass
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / ".github" / "readme"
FONT_CACHE = ROOT / ".nope" / "readme-fonts"

FONT_SOURCES = {
    "Bricolage.ttf": "https://github.com/google/fonts/raw/main/ofl/bricolagegrotesque/BricolageGrotesque%5Bopsz,wdth,wght%5D.ttf",
    "MartianMono.ttf": "https://github.com/google/fonts/raw/main/ofl/martianmono/MartianMono%5Bwdth,wght%5D.ttf",
    "Inter.ttf": "https://github.com/google/fonts/raw/main/ofl/inter/Inter%5Bopsz,wght%5D.ttf",
}

# --------------------------------------------------------------------- brand

# From the padlock mark (docs/public/favicon/icon.svg) and the docs revamp
# direction: mark blue is the one accent, amber is the record colour (index
# numbers and log markers, never actions).
PAPER, INK = "#F7F4EC", "#0E1116"
BLUE, BLUE_DARK_MODE, DEEP, AMBER = "#0E5E8C", "#3B93CC", "#0A3F5E", "#E09A2C"


@dataclass(frozen=True)
class Theme:
    name: str
    bg: str
    bg2: str
    text: str
    dim: str
    rule: str
    rule_op: float
    accent: str
    tile: str
    record: str


DARK = Theme("dark", "#0E1116", "#0A0D12", PAPER, "#8A919C", PAPER, 0.12, BLUE_DARK_MODE, "#12161D", AMBER)
# On paper the mark's amber is too light for small text; numbers use a deeper one.
LIGHT = Theme("light", "#FFFFFF", "#FBFAF6", INK, "#5B616B", INK, 0.12, BLUE, "#F7F4EC", "#A8660F")

# --------------------------------------------------------------------- fonts

STYLES = {
    "display": ("Bricolage.ttf", {"wght": 640, "wdth": 92, "opsz": 96}),
    "title": ("Bricolage.ttf", {"wght": 620, "wdth": 92, "opsz": 32}),
    "mono": ("MartianMono.ttf", {"wght": 450, "wdth": 87.5}),
    "mono-strong": ("MartianMono.ttf", {"wght": 600, "wdth": 87.5}),
    "body": ("Inter.ttf", {"wght": 420, "opsz": 18}),
    "body-strong": ("Inter.ttf", {"wght": 560, "opsz": 18}),
}


def fetch_fonts() -> None:
    FONT_CACHE.mkdir(parents=True, exist_ok=True)
    for name, url in FONT_SOURCES.items():
        target = FONT_CACHE / name
        if not target.exists():
            urllib.request.urlretrieve(url, target)


class Face:
    def __init__(self, file: str, axes: dict[str, float]):
        path = FONT_CACHE / file
        self.blob = hb.Blob.from_file_path(str(path))
        self.hb_face = hb.Face(self.blob)
        self.hb_font = hb.Font(self.hb_face)
        self.hb_font.set_variations(axes)
        self.upem = self.hb_face.upem
        instance = instantiateVariableFont(TTFont(path), axes, inplace=False)
        self.glyphs = instance.getGlyphSet()
        self.order = instance.getGlyphOrder()

    def shape(self, s: str):
        buf = hb.Buffer()
        buf.add_str(s)
        buf.guess_segment_properties()
        hb.shape(self.hb_font, buf, {"kern": True, "liga": True, "calt": True})
        return buf.glyph_infos, buf.glyph_positions


FACES: dict[str, Face] = {}


# Glyph outlines used by the document being drawn: each is defined once in
# <defs> and placed with <use>, which keeps text-heavy images small.
GLYPHS: dict[str, str] = {}


def _num(n: float) -> str:
    """Two decimals are finer than a pixel at every size used here."""
    s = f"{n:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("", "-0") else s


def face(style: str) -> Face:
    if style not in FACES:
        file, axes = STYLES[style]
        FACES[style] = Face(file, axes)
    return FACES[style]


def measure(s: str, style: str, size: float, tracking: float = 0.0) -> float:
    f = face(style)
    _, positions = f.shape(s)
    scale = size / f.upem
    return sum(p.x_advance for p in positions) * scale + tracking * size * max(len(positions) - 1, 0)


def text(s: str, style: str, size: float, x: float, y: float, fill: str,
         anchor: str = "start", tracking: float = 0.0, opacity: float | None = None,
         cls: str | None = None) -> str:
    """Outline a run of text; y is the baseline."""
    f = face(style)
    infos, positions = f.shape(s)
    scale = size / f.upem
    width = measure(s, style, size, tracking)
    if anchor == "middle":
        x -= width / 2
    elif anchor == "end":
        x -= width
    uses = []
    cursor = 0.0
    for info, pos in zip(infos, positions):
        name = f.order[info.codepoint]
        gid = f"{style}-{info.codepoint}"
        if gid not in GLYPHS:
            pen = SVGPathPen(f.glyphs, ntos=lambda n: str(round(n)))
            f.glyphs[name].draw(pen)
            GLYPHS[gid] = pen.getCommands()
        gx = x + (cursor + pos.x_offset) * scale
        gy = y - pos.y_offset * scale
        if GLYPHS[gid]:
            uses.append(f'<use href="#{gid}" transform="matrix({scale:.6g} 0 0 {-scale:.6g} {_num(gx)} {_num(gy)})"/>')
        cursor += pos.x_advance + tracking * f.upem
    attrs = f' fill="{fill}"'
    if opacity is not None:
        attrs += f' opacity="{opacity}"'
    if cls:
        attrs += f' class="{cls}"'
    return f'<g{attrs}>{"".join(uses)}</g>'


def wrap(s: str, style: str, size: float, width: float) -> list[str]:
    lines: list[str] = []
    current = ""
    for word in s.split():
        candidate = f"{current} {word}".strip()
        if current and measure(candidate, style, size) > width:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    return lines


def paragraph(s: str, style: str, size: float, x: float, y: float, width: float,
              leading: float, fill: str) -> tuple[str, float]:
    out = []
    lines = wrap(s, style, size, width)
    for i, line in enumerate(lines):
        out.append(text(line, style, size, x, y + i * leading, fill))
    return "".join(out), y + (len(lines) - 1) * leading


# --------------------------------------------------------------------- shapes

def rounded(x: float, y: float, w: float, h: float, tl: float, tr: float, br: float, bl: float) -> str:
    """A rectangle path with its own radius per corner."""
    return (f"M{x + tl} {y}H{x + w - tr}A{tr} {tr} 0 0 1 {x + w} {y + tr}"
            f"V{y + h - br}A{br} {br} 0 0 1 {x + w - br} {y + h}"
            f"H{x + bl}A{bl} {bl} 0 0 1 {x} {y + h - bl}"
            f"V{y + tl}A{tl} {tl} 0 0 1 {x + tl} {y}Z")


def padlock(x: float, y: float, size: float, amber_cls: str = "") -> str:
    """The Entro Auth mark, drawn from the favicon's 512-unit paths."""
    s = size / 512
    cls = f' class="{amber_cls}"' if amber_cls else ""
    return (f'<g transform="translate({x} {y}) scale({s})">'
            f'<path fill="{PAPER}" d="M160 248V200a96 96 0 0 1 192 0v48h-52v-48a44 44 0 0 0-88 0v48z"/>'
            f'<path fill="{PAPER}" d="M112 272A40 40 0 0 1 152 232H240V312H112Z"/>'
            f'<path fill="{AMBER}"{cls} d="M400 272A40 40 0 0 0 360 232H272V312H400Z"/>'
            f'<path fill="{DEEP}" d="M112 384A40 40 0 0 0 152 424H240V344H112Z"/>'
            f'<path fill="{BLUE}" d="M400 384A40 40 0 0 1 360 424H272V344H400Z"/>'
            f"</g>")


def grid_pattern(pid: str, color: str, opacity: float, step: int = 32) -> str:
    return (f'<pattern id="{pid}" width="{step}" height="{step}" patternUnits="userSpaceOnUse">'
            f'<path d="M{step} 0H0V{step}" fill="none" stroke="{color}" stroke-opacity="{opacity}" stroke-width="1"/>'
            f"</pattern>")


def svg(width: int, height: int, label: str, body: str, style: str = "") -> str:
    a = html.escape(label, quote=True)
    css = f"<style>{style}@media (prefers-reduced-motion: reduce){{*{{animation:none!important}}}}</style>" if style else ""
    glyphs = "".join(f'<path id="{gid}" d="{d}"/>' for gid, d in GLYPHS.items())
    GLYPHS.clear()
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{width}" '
            f'height="{height}" role="img" aria-label="{a}"><title>{a}</title>{css}'
            f'<defs>{glyphs}</defs>{body}</svg>\n')


# ---------------------------------------------------------------------- hero

LEDGER = [
    ("001", "session.fresh", "re-authenticated · 2FA"),
    ("002", "opsisid.verified", "EU eID · aml_cdd"),
    ("003", "token.signed", "ML-DSA-65"),
    ("004", "refresh.replayed", "grant revoked"),
]

HERO_ALT = ("Entro Auth. Authentication for TypeScript: hardened auth with post-quantum signatures "
            "and EU eID, running in your app on your database. Node.js 24.7 or later, Bun, Deno and "
            "Cloudflare Workers.")


def hero() -> str:
    W, H = 1280, 520
    t = DARK
    css = (".amber{animation:glow 3.8s ease-in-out infinite alternate}"
           "@keyframes glow{from{opacity:1}to{opacity:.62}}"
           ".halo{animation:breathe 6s ease-in-out infinite alternate;transform-origin:1000px 200px}"
           "@keyframes breathe{from{transform:scale(1)}to{transform:scale(1.12)}}"
           ".row{animation:cycle 8s steps(1,end) infinite;opacity:0}"
           "@keyframes cycle{0%{opacity:1}25%{opacity:0}100%{opacity:0}}"
           ".scan{animation:scan 9s linear infinite}"
           "@keyframes scan{from{transform:translateX(0)}to{transform:translateX(1880px)}}")
    out = [
        "<defs>",
        f'<clipPath id="frame"><rect width="{W}" height="{H}" rx="22"/></clipPath>',
        f'<linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#121821"/><stop offset="1" stop-color="{t.bg2}"/></linearGradient>',
        f'<radialGradient id="glow"><stop offset="0" stop-color="{BLUE_DARK_MODE}" stop-opacity=".34"/><stop offset=".55" stop-color="{BLUE}" stop-opacity=".10"/><stop offset="1" stop-color="{BLUE}" stop-opacity="0"/></radialGradient>',
        f'<radialGradient id="ember"><stop offset="0" stop-color="{AMBER}" stop-opacity=".22"/><stop offset="1" stop-color="{AMBER}" stop-opacity="0"/></radialGradient>',
        f'<linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{BLUE_DARK_MODE}" stop-opacity="0"/><stop offset=".5" stop-color="{BLUE_DARK_MODE}" stop-opacity=".16"/><stop offset="1" stop-color="{BLUE_DARK_MODE}" stop-opacity="0"/></linearGradient>',
        f'<linearGradient id="fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".55" stop-color="#fff" stop-opacity="1"/></linearGradient>',
        f'<mask id="gridmask"><rect width="{W}" height="{H}" fill="url(#fade)"/></mask>',
        grid_pattern("grid", PAPER, 0.07),
        "</defs>",
        '<g clip-path="url(#frame)">',
        f'<rect width="{W}" height="{H}" fill="url(#sky)"/>',
        f'<rect width="{W}" height="{H}" fill="url(#grid)" mask="url(#gridmask)"/>',
        '<rect class="scan" x="-300" y="0" width="300" height="520" fill="url(#beam)"/>',
        '<g class="halo"><circle cx="1000" cy="200" r="330" fill="url(#glow)"/></g>',
        '<circle cx="1110" cy="150" r="150" fill="url(#ember)"/>',
    ]
    # quadrant guides through the mark's centre: the four-quadrant echo
    out.append(f'<path d="M1000 0V520M760 263H1280" stroke="{PAPER}" stroke-opacity=".10" stroke-dasharray="2 6"/>')
    out.append(padlock(864, 30, 272, "amber"))

    x = 88
    out.append(text("AUTHENTICATION FOR TYPESCRIPT", "mono-strong", 14, x, 148, BLUE_DARK_MODE, tracking=0.14))
    out.append(text("Entro Auth", "display", 132, x - 6, 262, PAPER, tracking=-0.02))
    sub, _ = paragraph("Hardened auth with post-quantum signatures and EU eID, "
                       "running in your app, on your database.", "body", 23, x, 318, 660, 32, t.dim)
    out.append(sub)
    out.append(text("NODE 24.7+  ·  BUN  ·  DENO  ·  CLOUDFLARE WORKERS", "mono", 13, x, 424, t.dim, tracking=0.1))
    out.append(f'<rect x="{x}" y="446" width="44" height="3" rx="1.5" fill="{AMBER}"/>')

    # ledger: every row is always drawn; one highlight at a time cycles
    lx, ly, step = 804, 366, 30
    out.append(f'<path d="{rounded(lx - 22, ly - 34, 446, 140, 10, 10, 10, 10)}" fill="{t.bg2}" fill-opacity=".72" stroke="{PAPER}" stroke-opacity=".10"/>')
    for i, (idx, event, detail) in enumerate(LEDGER):
        yy = ly + i * step
        out.append(f'<rect class="row" style="animation-delay:{i * 2}s" x="{lx - 12}" y="{yy - 18}" width="426" height="26" rx="6" fill="{BLUE_DARK_MODE}" fill-opacity=".14"/>')
        out.append(text(idx, "mono-strong", 13, lx, yy, AMBER))
        out.append(text(event, "mono", 13, lx + 46, yy, PAPER))
        out.append(text(detail, "mono", 12, lx + 412, yy, t.dim, anchor="end"))
    out.append("</g>")
    return svg(W, H, HERO_ALT, "".join(out), css)


# --------------------------------------------------------------------- pills

PILLS = {
    # name: (label, icon path in a 24-unit box)
    "install": ("Install", "M12 4v11M7 10l5 5 5-5M5 19h14"),
    "docs": ("Docs", "M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16H6.5A2.5 2.5 0 0 0 4 21.5zM4 19.5A2.5 2.5 0 0 1 6.5 17H19"),
    "npm": ("npm", "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"),
    "releases": ("Releases", "M4 4h7l9 9-7 7-9-9zM8 8h.01"),
}


def pill(key: str, t: Theme) -> str:
    label, icon = PILLS[key]
    size = 15
    w = int(58 + measure(label.upper(), "mono-strong", size, 0.12) + 26)
    h = 46
    stroke = t.text
    bg = INK if t is DARK else PAPER
    out = [
        f'<rect x=".5" y=".5" width="{w - 1}" height="{h - 1}" rx="{(h - 1) / 2}" fill="{bg}" stroke="{stroke}" stroke-opacity=".22"/>',
        f'<circle cx="25" cy="23" r="13" fill="{t.accent}" fill-opacity=".14"/>',
        f'<g transform="translate(16 14) scale(.75)" fill="none" stroke="{t.accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="{icon}"/></g>',
        text(label.upper(), "mono-strong", size, 50, 28.5, t.text, tracking=0.12),
    ]
    return svg(w, h, label, "".join(out))


# --------------------------------------------------------------- capabilities

CAPABILITIES = [
    ("01", "Post-quantum", "New JWT keys are ML-DSA-65 by default, the provider accepts ML-DSA client keys, and passkeys offer it first.", "jwt · oauth-provider · passkey"),
    ("02", "Hardened", "A password reset ends sessions and grants, OAuth tokens are encrypted at rest, and sensitive actions need a fresh session.", "entro-auth · oauth-provider"),
    ("03", "EU identity", "Sign in with a national eID and verify a user before a payout, through OpsisID over PKCE and pushed requests.", "opsisid"),
    ("04", "Agents", "The Agent Auth Protocol: agent identity, capability grants, approvals and short-lived signed JWTs.", "agent-auth · agent · agent-cli"),
    ("05", "Identity provider", "OAuth 2.0 and OpenID Connect for your own clients: DPoP, pushed requests, CIBA, token exchange and MCP.", "oauth-provider · ciba · mcp"),
    ("06", "Sign-in", "Passwords, magic links, email and phone codes, one tap, passkeys and 36 social providers.", "entro-auth · passkey"),
    ("07", "Sessions & 2FA", "Cookie and JWT sessions with derived claims, and authenticator apps, codes or a passkey as the second step.", "entro-auth · two-factor"),
    ("08", "Teams and SSO", "Organizations with members, roles, teams and invitations, and SAML or OIDC single sign-on per organization.", "organization · sso"),
]

CAPABILITIES_ALT = "Eight capabilities. " + " ".join(f"{n} {title}: {desc}" for n, title, desc, _ in CAPABILITIES)


def capabilities(t: Theme) -> str:
    cols, rows, gap = 4, 2, 12
    W = 1280
    tw = (W - gap * (cols - 1)) / cols
    th = 300
    H = int(rows * th + gap * (rows - 1))
    out = [f"<defs>{grid_pattern('g', t.rule, 0.05)}</defs>"]
    for i, (num, title, desc, pkgs) in enumerate(CAPABILITIES):
        c, r = i % cols, i // cols
        x, y = c * (tw + gap), r * (th + gap)
        R, r_ = 36, 10
        tl = R if (c == 0 and r == 0) else r_
        tr = R if (c == cols - 1 and r == 0) else r_
        bl = R if (c == 0 and r == rows - 1) else r_
        br = R if (c == cols - 1 and r == rows - 1) else r_
        shape = rounded(x, y, tw, th, tl, tr, br, bl)
        out.append(f'<path d="{shape}" fill="{t.tile}"/>')
        out.append(f'<path d="{shape}" fill="url(#g)"/>')
        out.append(f'<path d="{shape}" fill="none" stroke="{t.rule}" stroke-opacity="{t.rule_op}"/>')
        px = x + 28
        out.append(text(num, "mono-strong", 14, px, y + 46, t.record, tracking=0.08))
        out.append(f'<path d="M{px + 30} {y + 41}H{x + tw - 28}" stroke="{t.rule}" stroke-opacity="{t.rule_op}"/>')
        out.append(text(title, "title", 31, px, y + 100, t.text, tracking=-0.01))
        body, _ = paragraph(desc, "body", 17, px, y + 138, tw - 56, 26, t.dim)
        out.append(body)
        out.append(text(pkgs, "mono", 12, px, y + th - 28, t.accent, tracking=0.04))
    return svg(W, H, CAPABILITIES_ALT, "".join(out))


# --------------------------------------------------------------------- layers

LAYERS = [
    ("03", "YOUR APP", "Clients and UI",
     ["React", "Vue", "Svelte", "Solid", "Lynx", "Expo", "TanStack Start", "Next.js", "Iris UI blocks", "Cloudflare Workers"]),
    ("02", "ENTRO AUTH", "Plugins on one core",
     ["organization", "two-factor", "passkey", "oauth-provider", "sso", "agent-auth", "api-key", "jwt", "admin", "magic-link", "email-otp", "+ 20 more"]),
    ("01", "FOUNDATION", "Router, client, crypto, storage",
     ["entro-auth-call", "entro-auth-fetch", "Web Crypto", "Kysely", "Drizzle v1", "CapyDB", "memory", "Valkey / Redis"]),
]

LAYERS_ALT = "Three layers. " + " ".join(
    f"{name.title()}, {title}: {', '.join(chips)}." for _, name, title, chips in LAYERS)


def layers(t: Theme) -> str:
    W, band, gap = 1280, 150, 12
    H = len(LAYERS) * band + (len(LAYERS) - 1) * gap
    out = []
    for i, (num, name, title, chips) in enumerate(LAYERS):
        y = i * (band + gap)
        top, bottom = i == 0, i == len(LAYERS) - 1
        shape = rounded(0, y, W, band, 36 if top else 10, 36 if top else 10, 36 if bottom else 10, 36 if bottom else 10)
        out.append(f'<path d="{shape}" fill="{t.tile}" stroke="{t.rule}" stroke-opacity="{t.rule_op}"/>')
        out.append(text(num, "mono-strong", 14, 36, y + 50, t.record, tracking=0.08))
        out.append(text(name, "mono-strong", 13, 76, y + 50, t.dim, tracking=0.14))
        out.append(text(title, "title", 30, 36, y + 100, t.text, tracking=-0.01))
        cx, cy = 420, y + 34
        for chip in chips:
            cw = measure(chip, "mono", 13) + 30
            if cx + cw > W - 32:
                cx, cy = 420, cy + 44
            accent = chip.startswith("entro-auth") or chip in ("organization", "two-factor", "passkey", "oauth-provider", "sso", "agent-auth")
            out.append(f'<rect x="{cx}" y="{cy}" width="{cw}" height="34" rx="10" fill="{t.accent if accent else t.text}" fill-opacity="{0.12 if accent else 0.04}" stroke="{t.accent if accent else t.rule}" stroke-opacity="{0.45 if accent else t.rule_op}"/>')
            out.append(text(chip, "mono", 13, cx + 15, cy + 22, t.text if not accent else t.accent))
            cx += cw + 10
    return svg(W, H, LAYERS_ALT, "".join(out))


# ---------------------------------------------------------------------- stats

STATS_MEASURED = "MEASURED DECEMBER 2026"
STATS = [
    ("206,268", "lines of TypeScript"),
    ("11,723", "passing tests"),
    ("18", "regression-tested advisories"),
    ("26", "packages, one version"),
]
STATS_ALT = (f"{STATS_MEASURED.capitalize()}: " + ", ".join(f"{v} {label}" for v, label in STATS)
             + ". MIT licensed.")


def stats(t: Theme) -> str:
    W, H = 1280, 196
    cell = W / len(STATS)
    shape = rounded(0, 0, W, H, 36, 36, 36, 36)
    out = [f'<path d="{shape}" fill="{t.tile}" stroke="{t.rule}" stroke-opacity="{t.rule_op}"/>']
    out.append(f'<circle cx="40" cy="38" r="4" fill="{AMBER}"/>')
    out.append(text(STATS_MEASURED, "mono-strong", 12, 54, 42, t.dim, tracking=0.14))
    out.append(text("MIT", "mono-strong", 12, W - 40, 42, t.dim, anchor="end", tracking=0.14))
    for i, (value, label) in enumerate(STATS):
        x = i * cell + 40
        if i:
            out.append(f'<path d="M{i * cell} 70V164" stroke="{t.rule}" stroke-opacity="{t.rule_op}"/>')
        out.append(text(value, "display", 58, x, 128, t.text, tracking=-0.02))
        out.append(text(label, "mono", 13, x, 160, t.dim, tracking=0.04))
    return svg(W, H, STATS_ALT, "".join(out))


def main() -> None:
    fetch_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "hero.svg").write_text(hero())
    for t in (LIGHT, DARK):
        for key in PILLS:
            (OUT / f"pill-{key}-{t.name}.svg").write_text(pill(key, t))
        (OUT / f"capabilities-{t.name}.svg").write_text(capabilities(t))
        (OUT / f"layers-{t.name}.svg").write_text(layers(t))
        (OUT / f"stats-{t.name}.svg").write_text(stats(t))


if __name__ == "__main__":
    main()
