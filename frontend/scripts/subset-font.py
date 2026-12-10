"""Builds the app's two small font files from @fontsource-variable/anek-gujarati.

The app shows English only for now, so it ships just the Latin letters plus the rupee sign (which Fontsource keeps
in the 450 KB Gujarati file), limited to the weights and widths the design uses. Regenerate after changing either:

    python3 -m venv .venv && .venv/bin/pip install fonttools brotli
    .venv/bin/python scripts/subset-font.py

When Gujarati is added, serve the Gujarati subset as a third @font-face with its own unicode-range (src/index.css).
"""

from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "node_modules/@fontsource-variable/anek-gujarati/files"
OUT = ROOT / "src/assets/fonts"
AXES = {"wght": (400, 800), "wdth": (100, 125)}

LATIN = (
    list(range(0x20, 0x7F))  # ASCII
    + list(range(0xA0, 0x100))  # Latin-1 (accents, ×, ·)
    + [0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x2212]  # dashes, quotes, bullet, ellipsis
)
RUPEE = [0x20B9]


def build(source: str, unicodes: list[int], target: str) -> None:
    font = TTFont(SOURCE / source)
    font = instantiateVariableFont(font, AXES)
    options = Options()
    options.flavor = "woff2"
    options.layout_features = ["kern", "liga", "calt", "tnum", "lnum"]
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)
    font.flavor = "woff2"
    font.save(OUT / target)
    print(f"{target}: {(OUT / target).stat().st_size / 1024:.1f} KB")


build("anek-gujarati-latin-standard-normal.woff2", LATIN, "anek-latin.woff2")
build("anek-gujarati-gujarati-standard-normal.woff2", RUPEE, "anek-rupee.woff2")
