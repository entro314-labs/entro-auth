#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["fonttools>=4.55", "uharfbuzz>=0.45"]
# ///
# cspell:ignore uharfbuzz instancer wght wdth opsz upem liga calt ntos favicons rsvg librsvg
"""Draw Entro Auth's brand assets from one source: the mark, the README art,
the post-quantum badges, the favicons, the brand kit and the share-image font.

Outputs:
- .github/readme/          the images the repository README embeds
- docs/public/badges/      the post-quantum badges sites can embed
- docs/public/favicon/     icon.svg and the PNG icons the site's manifest lists
- docs/public/brand/       the mark, the lockups, an avatar and the GitHub social preview
- docs/app/api/og/Unbounded.ttf               a static Unbounded SemiBold for the share images

GitHub shows README images through <img>, where only the reader's installed
fonts exist. To keep Entro Auth's typefaces, every piece of text is converted to
outlines here: Unbounded for the wordmark and display, Martian Mono for the
technical voice and Inter for body text (all SIL OFL). The fonts are downloaded
once into .nope/readme-fonts and are not committed. PNGs are rendered with
rsvg-convert (librsvg), which must be on PATH.

Animation is CSS @keyframes inside the SVGs, which browsers run for <img> too;
the first frame is the finished picture, and prefers-reduced-motion stops it.

Run from the repository root:  uv run scripts/readme-art.py
"""

from __future__ import annotations

import html
import math
import shutil
import subprocess
import urllib.request
from dataclasses import dataclass
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.subset import Options as SubsetOptions
from fontTools.subset import Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / ".github" / "readme"
BADGES = ROOT / "docs" / "public" / "badges"
FAVICON = ROOT / "docs" / "public" / "favicon"
BRAND = ROOT / "docs" / "public" / "brand"
OG_FONT = ROOT / "docs" / "app" / "api" / "og" / "Unbounded.ttf"
FONT_CACHE = ROOT / ".nope" / "readme-fonts"

FONT_SOURCES = {
    "Unbounded.ttf": "https://github.com/google/fonts/raw/main/ofl/unbounded/Unbounded%5Bwght%5D.ttf",
    "MartianMono.ttf": "https://github.com/google/fonts/raw/main/ofl/martianmono/MartianMono%5Bwdth,wght%5D.ttf",
    "Inter.ttf": "https://github.com/google/fonts/raw/main/ofl/inter/Inter%5Bopsz,wght%5D.ttf",
}

# --------------------------------------------------------------------- brand

# Mark blue is the one accent; amber is the record colour (index numbers and
# log markers, never actions).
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
    "display": ("Unbounded.ttf", {"wght": 600}),
    "title": ("Unbounded.ttf", {"wght": 560}),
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


def fit(strings: list[str], style: str, width: float, largest: float, tracking: float = 0.0) -> float:
    """The largest size, up to `largest`, at which every string fits `width`."""
    return min(largest, width / max(measure(t, style, 1, tracking) for t in strings))


# ---------------------------------------------------------------------- mark
#
# The mark is a padlock: a one-stroke shackle over four rounded tiles, the
# Entro314 quadrants (ink, amber, ink, blue). It is drawn in a 120-unit box and
# reads the same from 16 px up. docs/components/brand/entro-mark.tsx and the
# share image (docs/app/api/og/route.tsx) draw the same shapes: keep them in step.

MARK_VIEWBOX = (21, 13.5, 78, 95.5)  # the shapes' bounds in the 120-unit box, with a little room


def mark(x: float, y: float, size: float, t: Theme, glow: bool = False) -> str:
    """The padlock in a size×size box at (x, y). `glow` gives the amber tile the hero's slow pulse."""
    amber_cls = ' class="amber"' if glow else ""
    return (f'<g transform="translate({_num(x)} {_num(y)}) scale({size / 120:.5g})">'
            f'<path d="M42 54V40a18 18 0 0 1 36 0v14" fill="none" stroke="{t.text}" stroke-width="11" stroke-linecap="round"/>'
            f'<rect x="24" y="56" width="34" height="23" rx="5" fill="{t.text}"/>'
            f'<rect x="62" y="56" width="34" height="23" rx="5" fill="{AMBER}"{amber_cls}/>'
            f'<rect x="24" y="83" width="34" height="23" rx="5" fill="{t.text}"/>'
            f'<rect x="62" y="83" width="34" height="23" rx="5" fill="{t.accent}"/>'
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

HERO_ALT = ("Entro Auth. Auth for people and agents. Hardened authentication for TypeScript with post-quantum "
            "signatures and EU eID, running in your app on your database. Node.js 24.7 or later, Bun, Deno and "
            "Cloudflare Workers.")


def hero() -> str:
    W, H = 1280, 520
    t = DARK
    css = (".amber{animation:glow 3.8s ease-in-out infinite alternate}"
           "@keyframes glow{from{opacity:1}to{opacity:.62}}"
           ".halo{animation:breathe 6s ease-in-out infinite alternate;transform-origin:1010px 190px}"
           "@keyframes breathe{from{transform:scale(1)}to{transform:scale(1.12)}}"
           ".row{animation:cycle 8s steps(1,end) infinite;opacity:0}"
           "@keyframes cycle{0%{opacity:1}25%{opacity:0}100%{opacity:0}}"
           ".scan{animation:scan 9s linear infinite}"
           "@keyframes scan{from{transform:translateX(0)}to{transform:translateX(1880px)}}")
    out = [
        "<defs>",
        f'<clipPath id="frame"><rect width="{W}" height="{H}" rx="22"/></clipPath>',
        f'<linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#121821"/><stop offset="1" stop-color="{t.bg2}"/></linearGradient>',
        f'<radialGradient id="glow"><stop offset="0" stop-color="{BLUE_DARK_MODE}" stop-opacity=".30"/><stop offset=".55" stop-color="{BLUE}" stop-opacity=".09"/><stop offset="1" stop-color="{BLUE}" stop-opacity="0"/></radialGradient>',
        f'<linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{BLUE_DARK_MODE}" stop-opacity="0"/><stop offset=".5" stop-color="{BLUE_DARK_MODE}" stop-opacity=".16"/><stop offset="1" stop-color="{BLUE_DARK_MODE}" stop-opacity="0"/></linearGradient>',
        f'<linearGradient id="fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".55" stop-color="#fff" stop-opacity="1"/></linearGradient>',
        f'<mask id="gridmask"><rect width="{W}" height="{H}" fill="url(#fade)"/></mask>',
        grid_pattern("grid", PAPER, 0.07),
        "</defs>",
        '<g clip-path="url(#frame)">',
        f'<rect width="{W}" height="{H}" fill="url(#sky)"/>',
        f'<rect width="{W}" height="{H}" fill="url(#grid)" mask="url(#gridmask)"/>',
        '<rect class="scan" x="-300" y="0" width="300" height="520" fill="url(#beam)"/>',
        '<g class="halo"><circle cx="1010" cy="190" r="320" fill="url(#glow)"/></g>',
        mark(860, 18, 300, t, glow=True),
    ]

    x = 88
    out.append(text("AUTHENTICATION FOR TYPESCRIPT", "mono-strong", 14, x, 120, BLUE_DARK_MODE, tracking=0.14))
    out.append(text("Entro Auth", "display", fit(["Entro Auth"], "display", 640, 92, -0.02), x - 4, 212, PAPER, tracking=-0.02))
    out.append(text(TAGLINE, "title", fit([TAGLINE], "title", 640, 30), x, 266, PAPER))
    sub, _ = paragraph("Hardened auth with post-quantum signatures and EU eID, "
                       "running in your app, on your database.", "body", 21, x, 312, 640, 30, t.dim)
    out.append(sub)
    out.append(text("NODE 24.7+  ·  BUN  ·  DENO  ·  CLOUDFLARE WORKERS", "mono", 13, x, 412, t.dim, tracking=0.1))
    out.append(f'<rect x="{x}" y="434" width="44" height="3" rx="1.5" fill="{AMBER}"/>')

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
    title_size = fit([c[1] for c in CAPABILITIES], "title", tw - 56, 26, -0.01)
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
        out.append(text(title, "title", title_size, px, y + 100, t.text, tracking=-0.01))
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
    title_size = fit([layer[2] for layer in LAYERS], "title", 360, 24, -0.01)
    for i, (num, name, title, chips) in enumerate(LAYERS):
        y = i * (band + gap)
        top, bottom = i == 0, i == len(LAYERS) - 1
        shape = rounded(0, y, W, band, 36 if top else 10, 36 if top else 10, 36 if bottom else 10, 36 if bottom else 10)
        out.append(f'<path d="{shape}" fill="{t.tile}" stroke="{t.rule}" stroke-opacity="{t.rule_op}"/>')
        out.append(text(num, "mono-strong", 14, 36, y + 50, t.record, tracking=0.08))
        out.append(text(name, "mono-strong", 13, 76, y + 50, t.dim, tracking=0.14))
        out.append(text(title, "title", title_size, 36, y + 100, t.text, tracking=-0.01))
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

# Measured on 2026-12-30. How each is counted (the numbers of 8 December
# came without a note of how, so these may not be counted quite as those were):
# - lines: `git grep -c '' -- 'packages/**/*.ts' 'packages/**/*.tsx'` without
#   test files (`*.test.ts`, `*.test.tsx`, `*.spec.ts`), summed;
# - tests: the tests that pass in one run of every package's suite and of
#   `test/unit`, summed;
# - advisories: the distinct GHSA ids that test files name;
# - packages: the directories under `packages/`.
STATS_MEASURED = "MEASURED DECEMBER 2026"
STATS = [
    ("286,729", "lines of TypeScript"),
    ("16,583", "passing tests"),
    ("20", "regression-tested advisories"),
    ("31", "packages, one version"),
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
    value_size = fit([v for v, _ in STATS], "display", cell - 80, 52, -0.02)
    for i, (value, label) in enumerate(STATS):
        x = i * cell + 40
        if i:
            out.append(f'<path d="M{i * cell} 70V164" stroke="{t.rule}" stroke-opacity="{t.rule_op}"/>')
        out.append(text(value, "display", value_size, x, 128, t.text, tracking=-0.02))
        out.append(text(label, "mono", 13, x, 160, t.dim, tracking=0.04))
    return svg(W, H, STATS_ALT, "".join(out))


# --------------------------------------------------------------------- badges
#
# Badges a site can put next to its sign-in form or on its security page when
# its Entro Auth deployment signs with ML-DSA.

BADGE_COPY = {
    # name: (headline, alt text)
    "pq-signatures": ("Post-quantum signatures",
                      "Secured by Entro Auth: post-quantum signatures with ML-DSA (FIPS 204)."),
    "pq-ready": ("Post-quantum ready",
                 "Secured by Entro Auth: post-quantum ready, signing with ML-DSA (FIPS 204)."),
}
BADGE_EYEBROW = "SECURED BY ENTRO AUTH"


def plate(t: Theme) -> str:
    return INK if t is DARK else PAPER


def badge(key: str, t: Theme) -> str:
    """The small badge: the mark, who secures the site, and the headline."""
    headline, alt = BADGE_COPY[key]
    H, tx, size = 44, 38, 11.5
    W = math.ceil(tx + max(measure(headline, "title", size), measure(BADGE_EYEBROW, "mono-strong", 9, 0.1)) + 14)
    out = [
        f'<rect x=".5" y=".5" width="{W - 1}" height="{H - 1}" rx="9" fill="{plate(t)}" stroke="{t.rule}" stroke-opacity=".22"/>',
        mark(4, 6, 32, t),
        text(BADGE_EYEBROW, "mono-strong", 9, tx, 18, t.dim, tracking=0.1),
        text(headline, "title", size, tx, 33, t.text),
    ]
    return svg(W, H, alt, "".join(out))


def banner(key: str, t: Theme) -> str:
    """The banner: the mark at full detail, the headline and the standard."""
    headline, alt = BADGE_COPY[key]
    H, tx, size = 96, 86, 18
    detail = "ML-DSA · FIPS 204"
    W = math.ceil(tx + max(measure(BADGE_EYEBROW, "mono-strong", 9, 0.12), measure(headline, "title", size),
                          measure(detail, "mono", 10, 0.04) + 26) + 22)
    out = [
        f'<rect x=".5" y=".5" width="{W - 1}" height="{H - 1}" rx="12" fill="{plate(t)}" stroke="{t.rule}" stroke-opacity=".22"/>',
        mark(4, 8, 84, t),
        text(BADGE_EYEBROW, "mono-strong", 9, tx, 34, t.dim, tracking=0.12),
        text(headline, "title", size, tx, 58, t.text),
        f'<rect x="{tx}" y="67" width="18" height="2.5" rx="1.25" fill="{AMBER}"/>',
        text(detail, "mono", 10, tx + 26, 71.5, t.record, tracking=0.04),
    ]
    return svg(W, H, alt, "".join(out))


# ------------------------------------------------------------------ brand kit

TAGLINE = "Auth for people and agents."


def mark_file(t: Theme) -> str:
    """The mark alone on a transparent ground, cropped to its shapes."""
    x0, y0, w, h = MARK_VIEWBOX
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{_num(x0)} {_num(y0)} {_num(w)} {_num(h)}" '
            f'width="{round(w * 4)}" height="{round(h * 4)}" role="img" aria-label="Entro Auth"><title>Entro Auth</title>'
            f'{mark(0, 0, 120, t)}</svg>\n')


def lockup(t: Theme) -> str:
    """The mark beside the wordmark."""
    H, size = 120, 54
    W = math.ceil(90 + measure("Entro Auth", "display", size, -0.02) + 12)
    body = mark(-14, 10, 100, t) + text("Entro Auth", "display", size, 90, 80, t.text, tracking=-0.02)
    return svg(W, H, "Entro Auth", body)


def app_icon(rounded: bool) -> str:
    """The mark on an ink tile, for the PNG icons and the avatar."""
    rx = ' rx="26"' if rounded else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">'
            f'<rect width="120" height="120"{rx} fill="{INK}"/>{mark(14, 13, 92, DARK)}</svg>')


def favicon() -> str:
    """The browser-tab icon: the mark on an ink tile, readable at 16 px."""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 120 120">'
            f'<rect width="120" height="120" rx="26" fill="{INK}"/>{mark(11, 10, 98, DARK)}</svg>\n')


def social_preview() -> str:
    """GitHub's social preview (1280×640): upload it in the repository's settings."""
    W, H = 1280, 640
    t = DARK
    out = [
        f'<defs><radialGradient id="glow"><stop offset="0" stop-color="{BLUE_DARK_MODE}" stop-opacity=".28"/>'
        f'<stop offset="1" stop-color="{BLUE}" stop-opacity="0"/></radialGradient>{grid_pattern("grid", PAPER, 0.06)}</defs>',
        f'<rect width="{W}" height="{H}" fill="{INK}"/>',
        f'<rect width="{W}" height="{H}" fill="url(#grid)"/>',
        f'<circle cx="980" cy="320" r="330" fill="url(#glow)"/>',
        mark(790, 90, 400, t),
    ]
    x = 96
    size = fit(["Entro Auth"], "display", 620, 96, -0.02)
    out.append(text("Entro Auth", "display", size, x - 4, 300, PAPER, tracking=-0.02))
    out.append(text(TAGLINE, "title", fit([TAGLINE], "title", 620, 34), x, 364, PAPER))
    out.append(text("Full-stack auth, post-quantum.", "body", 24, x, 412, t.dim))
    out.append(f'<rect x="{x}" y="470" width="44" height="3" rx="1.5" fill="{AMBER}"/>')
    out.append(text("AUTH.ENTRO314.COM", "mono-strong", 15, x + 60, 477, t.dim, tracking=0.14))
    return svg(W, H, f"Entro Auth. {TAGLINE}", "".join(out))


def png(document: str, out: Path, width: int, height: int | None = None) -> None:
    exe = shutil.which("rsvg-convert")
    if exe is None:
        raise SystemExit("rsvg-convert (librsvg) is needed to render the PNG icons: brew install librsvg")
    subprocess.run([exe, "-w", str(width), "-h", str(height or width), "-o", str(out)],
                   input=document.encode(), check=True)


def main() -> None:
    fetch_fonts()
    for folder in (OUT, BADGES, FAVICON, BRAND):
        folder.mkdir(parents=True, exist_ok=True)

    # The share images only set Latin text, so the font keeps Latin and punctuation (about a quarter of its size).
    og_font = instantiateVariableFont(TTFont(FONT_CACHE / "Unbounded.ttf"), {"wght": 600}, inplace=False)
    subsetter = Subsetter(SubsetOptions())
    subsetter.populate(unicodes=[*range(0x20, 0x250), *range(0x2010, 0x2070), 0x20AC, 0x2122])
    subsetter.subset(og_font)
    og_font.save(OG_FONT)

    (OUT / "hero.svg").write_text(hero())
    for t in (LIGHT, DARK):
        for key in PILLS:
            (OUT / f"pill-{key}-{t.name}.svg").write_text(pill(key, t))
        (OUT / f"capabilities-{t.name}.svg").write_text(capabilities(t))
        (OUT / f"layers-{t.name}.svg").write_text(layers(t))
        (OUT / f"stats-{t.name}.svg").write_text(stats(t))
        for key in BADGE_COPY:
            (BADGES / f"{key}-{t.name}.svg").write_text(badge(key, t))
            (BADGES / f"{key}-banner-{t.name}.svg").write_text(banner(key, t))
        (BRAND / f"entro-mark-{t.name}.svg").write_text(mark_file(t))
        (BRAND / f"entro-auth-{t.name}.svg").write_text(lockup(t))

    (FAVICON / "icon.svg").write_text(favicon())
    png(app_icon(rounded=False), FAVICON / "apple-touch-icon.png", 180)
    png(app_icon(rounded=True), FAVICON / "icon-192.png", 192)
    png(app_icon(rounded=True), FAVICON / "icon-512.png", 512)
    png(app_icon(rounded=False), BRAND / "avatar.png", 512)
    png(social_preview(), BRAND / "social-preview.png", 1280, 640)


if __name__ == "__main__":
    main()
