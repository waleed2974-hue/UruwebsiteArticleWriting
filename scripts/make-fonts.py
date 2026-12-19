"""Makes the small font files in assets/web-fonts. Run once, by hand, when a font package is updated:
    pip install fonttools brotli && python scripts/make-fonts.py
Every Arabic-script letter in the basic block is kept (Urdu, Arabic, Persian and Quranic marks). Extended blocks used only by other
languages are dropped, and weights are cut to what the site uses. All three fonts are under the SIL Open Font License."""
import os, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUT = sys.argv[1] if len(sys.argv) > 1 else "assets/web-fonts"
M = "node_modules/@fontsource-variable/"
ARABIC = [*range(0x600, 0x700), *range(0x200C, 0x2010), 0x2010, 0x2011, *range(0xFDF0, 0xFDFE), 0x20, 0xA0]
JOBS = [
    ("NotoNastaliqUrdu", "noto-nastaliq-urdu/files/noto-nastaliq-urdu-arabic-wght-normal", 400, ARABIC),
    ("NotoNastaliqUrdu-Bold", "noto-nastaliq-urdu/files/noto-nastaliq-urdu-arabic-wght-normal", 700, ARABIC),
    ("Inter", "inter/files/inter-latin-wght-normal", (400, 700), None),
    ("Literata", "literata/files/literata-latin-wght-normal", (400, 700), None),
]
os.makedirs(OUT, exist_ok=True)
for name, src, weight, codes in JOBS:
    font = TTFont(f"{M}{src}.woff2")
    o = subset.Options()
    o.layout_features = ["*"] if codes else ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "tnum", "lnum"]
    o.flavor = "woff2"
    o.hinting = False
    s = subset.Subsetter(o)
    s.populate(unicodes=codes or [c for c in font.getBestCmap() if c not in (0x200C, 0x200D)])
    s.subset(font)
    font = instancer.instantiateVariableFont(font, {"wght": weight})
    font.flavor = "woff2"
    font.save(f"{OUT}/{name}.woff2")
    print(f"{name}: {os.path.getsize(f'{M}{src}.woff2')} -> {os.path.getsize(f'{OUT}/{name}.woff2')}")
