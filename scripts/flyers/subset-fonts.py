# Builds the Flyer Studio's font files in src/assets/flyer-fonts from the static Google Fonts TTFs of @expo-google-fonts/*.
# All families are licensed under the SIL Open Font License 1.1 (see src/assets/flyer-fonts/LICENSE.txt).
#
#   mkdir -p /tmp/fonts && cd /tmp/fonts && npm pack @expo-google-fonts/inter … (one package per family below)
#   for t in *.tgz; do mkdir -p "${t%.tgz}" && tar xzf "$t" -C "${t%.tgz}"; done
#   python3 -I scripts/flyers/subset-fonts.py /tmp/fonts src/assets/flyer-fonts [family …]
#
# A folder of earlier subsets named <id>-<weight>-<normal|italic>.ttf works as a source, too (subsetting again only
# drops characters): python3 -I scripts/flyers/subset-fonts.py --ttf <folder> src/assets/flyer-fonts [family …]
#
# Each face becomes <id>-<weight>-<normal|italic>.ttf: Basic Latin, Latin-1, Latin Extended-A, Romanian comma letters
# and typographic punctuation, no hinting, only the layout features the editor and the PDF use (kerning, marks).
# preview/<id>.woff2 holds only the letters of the font's name for the font picker. Needs fontTools with brotli
# (pip install fonttools brotli, e.g. in a virtualenv: run the script with that environment's python). Families and
# weights must match FLYER_FONTS in src/lib/flyers/fonts.ts.
import glob, os, subprocess, sys

UNICODES = "U+0020-007E,U+00A0-017F,U+0218-021B,U+0259,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0300-0308,U+1E9E,U+2010-2027,U+2030-203A,U+2044,U+20AC,U+2116,U+2122,U+2190-2193,U+2212,U+2215,U+2713"
FEATURES = "kern,locl,ccmp,mark,mkmk"
NAMES = {100: "100Thin", 200: "200ExtraLight", 300: "300Light", 400: "400Regular", 500: "500Medium", 600: "600SemiBold", 700: "700Bold", 800: "800ExtraBold", 900: "900Black"}
# id: (label, expo package id, weights, italic)
FAMILIES = {
  "inter": ("Inter", "inter", [400, 600, 800], True),
  "manrope": ("Manrope", "manrope", [400, 600, 800], False),
  "dm-sans": ("DM Sans", "dm-sans", [400, 500, 700], True),
  "outfit": ("Outfit", "outfit", [400, 600, 800], False),
  "archivo": ("Archivo", "archivo", [400, 600, 800], True),
  "space-grotesk": ("Space Grotesk", "space-grotesk", [400, 700], False),
  "poppins": ("Poppins", "poppins", [400, 600], True),
  "montserrat": ("Montserrat", "montserrat", [400, 600, 800], True),
  "open-sans": ("Open Sans", "open-sans", [400, 700], True),
  "lato": ("Lato", "lato", [400, 700, 900], True),
  "raleway": ("Raleway", "raleway", [400, 700], True),
  "work-sans": ("Work Sans", "work-sans", [400, 600], True),
  "nunito": ("Nunito", "nunito", [400, 800], True),
  "ibm-plex-sans": ("IBM Plex Sans", "ibm-plex-sans", [400, 600], True),
  "atkinson": ("Atkinson Hyperlegible", "atkinson-hyperlegible", [400, 700], True),
  "fraunces": ("Fraunces", "fraunces", [400, 700, 900], True),
  "playfair-display": ("Playfair Display", "playfair-display", [400, 700, 900], True),
  "cormorant-garamond": ("Cormorant Garamond", "cormorant-garamond", [500, 700], True),
  "bodoni-moda": ("Bodoni Moda", "bodoni-moda", [400, 700], True),
  "source-serif": ("Source Serif", "source-serif-4", [400, 700], True),
  "lora": ("Lora", "lora", [400, 700], True),
  "libre-baskerville": ("Libre Baskerville", "libre-baskerville", [400, 700], True),
  "eb-garamond": ("EB Garamond", "eb-garamond", [400, 600], True),
  "ibm-plex-serif": ("IBM Plex Serif", "ibm-plex-serif", [400, 600], True),
  "cinzel": ("Cinzel", "cinzel", [400, 700], False),
  "abril-fatface": ("Abril Fatface", "abril-fatface", [400], False),
  "dm-serif-display": ("DM Serif Display", "dm-serif-display", [400], True),
  "bebas-neue": ("Bebas Neue", "bebas-neue", [400], False),
  "anton": ("Anton", "anton", [400], False),
  "oswald": ("Oswald", "oswald", [400, 600], False),
  "barlow-condensed": ("Barlow Condensed", "barlow-condensed", [500, 700], True),
  "archivo-narrow": ("Archivo Narrow", "archivo-narrow", [400, 700], True),
  "caveat": ("Caveat", "caveat", [400, 700], False),
  "dancing-script": ("Dancing Script", "dancing-script", [400, 700], False),
  "kalam": ("Kalam", "kalam", [400, 700], False),
  "great-vibes": ("Great Vibes", "great-vibes", [400], False),
  "fira-code": ("Fira Code", "fira-code", [400, 600], False),
  "roboto": ("Roboto", "roboto", [400, 700], True),
  "inter-tight": ("Inter Tight", "inter-tight", [400, 700], True),
  "rubik": ("Rubik", "rubik", [400, 700], True),
  "mulish": ("Mulish", "mulish", [400, 700], True),
  "karla": ("Karla", "karla", [400, 700], True),
  "figtree": ("Figtree", "figtree", [400, 700], True),
  "plus-jakarta-sans": ("Plus Jakarta Sans", "plus-jakarta-sans", [400, 700], True),
  "sora": ("Sora", "sora", [400, 700], False),
  "lexend": ("Lexend", "lexend", [400, 700], False),
  "urbanist": ("Urbanist", "urbanist", [400, 700], True),
  "josefin-sans": ("Josefin Sans", "josefin-sans", [400, 700], True),
  "quicksand": ("Quicksand", "quicksand", [400, 700], False),
  "comfortaa": ("Comfortaa", "comfortaa", [400, 700], False),
  "varela-round": ("Varela Round", "varela-round", [400], False),
  "nunito-sans": ("Nunito Sans", "nunito-sans", [400, 700], True),
  "kanit": ("Kanit", "kanit", [400, 700], True),
  "barlow": ("Barlow", "barlow", [400, 700], True),
  "fira-sans": ("Fira Sans", "fira-sans", [400, 700], True),
  "source-sans-3": ("Source Sans 3", "source-sans-3", [400, 700], True),
  "pt-sans": ("PT Sans", "pt-sans", [400, 700], True),
  "red-hat-display": ("Red Hat Display", "red-hat-display", [400, 700], True),
  "league-spartan": ("League Spartan", "league-spartan", [400, 700], False),
  "jost": ("Jost", "jost", [400, 700], True),
  "cabin": ("Cabin", "cabin", [400, 700], True),
  "heebo": ("Heebo", "heebo", [400, 700], False),
  "hind": ("Hind", "hind", [400, 700], False),
  "exo-2": ("Exo 2", "exo-2", [400, 700], True),
  "titillium-web": ("Titillium Web", "titillium-web", [400, 700], True),
  "syne": ("Syne", "syne", [400, 700], False),
  "unbounded": ("Unbounded", "unbounded", [400, 700], False),
  "merriweather": ("Merriweather", "merriweather", [400, 700], True),
  "playfair": ("Playfair", "playfair", [400, 700], True),
  "crimson-text": ("Crimson Text", "crimson-text", [400, 700], True),
  "spectral": ("Spectral", "spectral", [400, 700], True),
  "noto-serif": ("Noto Serif", "noto-serif", [400, 700], True),
  "alegreya": ("Alegreya", "alegreya", [400, 700], True),
  "cormorant": ("Cormorant", "cormorant", [500, 700], True),
  "libre-caslon-text": ("Libre Caslon Text", "libre-caslon-text", [400, 700], False),
  "old-standard-tt": ("Old Standard TT", "old-standard-tt", [400, 700], False),
  "cardo": ("Cardo", "cardo", [400, 700], False),
  "bitter": ("Bitter", "bitter", [400, 700], True),
  "zilla-slab": ("Zilla Slab", "zilla-slab", [400, 700], True),
  "young-serif": ("Young Serif", "young-serif", [400], False),
  "gloock": ("Gloock", "gloock", [400], False),
  "yeseva-one": ("Yeseva One", "yeseva-one", [400], False),
  "righteous": ("Righteous", "righteous", [400], False),
  "lobster": ("Lobster", "lobster", [400], False),
  "alfa-slab-one": ("Alfa Slab One", "alfa-slab-one", [400], False),
  "archivo-black": ("Archivo Black", "archivo-black", [400], False),
  "bowlby-one": ("Bowlby One", "bowlby-one", [400], False),
  "staatliches": ("Staatliches", "staatliches", [400], False),
  "big-shoulders-display": ("Big Shoulders Display", "big-shoulders-display", [400, 700], False),
  "teko": ("Teko", "teko", [400, 600], False),
  "bungee": ("Bungee", "bungee", [400], False),
  "passion-one": ("Passion One", "passion-one", [400, 700], False),
  "paytone-one": ("Paytone One", "paytone-one", [400], False),
  "fredoka": ("Fredoka", "fredoka", [400, 700], False),
  "baloo-2": ("Baloo 2", "baloo-2", [400, 700], False),
  "titan-one": ("Titan One", "titan-one", [400], False),
  "chango": ("Chango", "chango", [400], False),
  "shrikhand": ("Shrikhand", "shrikhand", [400], False),
  "monoton": ("Monoton", "monoton", [400], False),
  "black-ops-one": ("Black Ops One", "black-ops-one", [400], False),
  "roboto-condensed": ("Roboto Condensed", "roboto-condensed", [400, 700], True),
  "fjalla-one": ("Fjalla One", "fjalla-one", [400], False),
  "antonio": ("Antonio", "antonio", [400, 700], False),
  "saira-condensed": ("Saira Condensed", "saira-condensed", [400, 700], False),
  "pathway-gothic-one": ("Pathway Gothic One", "pathway-gothic-one", [400], False),
  "pacifico": ("Pacifico", "pacifico", [400], False),
  "kaushan-script": ("Kaushan Script", "kaushan-script", [400], False),
  "courgette": ("Courgette", "courgette", [400], False),
  "cookie": ("Cookie", "cookie", [400], False),
  "sacramento": ("Sacramento", "sacramento", [400], False),
  "allura": ("Allura", "allura", [400], False),
  "parisienne": ("Parisienne", "parisienne", [400], False),
  "alex-brush": ("Alex Brush", "alex-brush", [400], False),
  "pinyon-script": ("Pinyon Script", "pinyon-script", [400], False),
  "tangerine": ("Tangerine", "tangerine", [400, 700], False),
  "mr-dafoe": ("Mr Dafoe", "mr-dafoe", [400], False),
  "nothing-you-could-do": ("Nothing You Could Do", "nothing-you-could-do", [400], False),
  "shadows-into-light": ("Shadows Into Light", "shadows-into-light", [400], False),
  "indie-flower": ("Indie Flower", "indie-flower", [400], False),
  "patrick-hand": ("Patrick Hand", "patrick-hand", [400], False),
  "gochi-hand": ("Gochi Hand", "gochi-hand", [400], False),
  "amatic-sc": ("Amatic SC", "amatic-sc", [400, 700], False),
  "jetbrains-mono": ("JetBrains Mono", "jetbrains-mono", [400, 700], True),
  "ibm-plex-mono": ("IBM Plex Mono", "ibm-plex-mono", [400, 600], True),
  "space-mono": ("Space Mono", "space-mono", [400, 700], True),
  "courier-prime": ("Courier Prime", "courier-prime", [400, 700], True),
}

# pyftsubset of the fontTools installed for the running interpreter.
PYFTSUBSET = [sys.executable, "-m", "fontTools.subset"]

def subset(source, target):
  subprocess.run([*PYFTSUBSET, source, f"--output-file={target}", f"--unicodes={UNICODES}", f"--layout-features={FEATURES}",
    "--no-hinting", "--desubroutinize", "--name-IDs=*", "--name-legacy", "--name-languages=*", "--notdef-outline"], check=True)

def preview(target, fid, label):
  files = sorted(glob.glob(f"{target}/{fid}-*-normal.ttf"), key=lambda name: abs(int(name.split("-")[-2]) - 400))
  subprocess.run([*PYFTSUBSET, files[0], f"--output-file={target}/preview/{fid}.woff2", f"--text={label}", "--flavor=woff2",
    "--layout-features=kern", "--no-hinting", "--name-IDs=0,1,2,3,4,5,6,13,14", "--notdef-outline"], check=True)

def source_face(source, ttf, package, fid, weight, style):
  if ttf:
    found = f"{source}/{fid}-{weight}-{style}.ttf"
    if not os.path.exists(found): raise SystemExit(f"missing {found}")
    return found
  # The version number keeps "roboto" from matching roboto-condensed or roboto-slab.
  directory = glob.glob(f"{source}/expo-google-fonts-{package}-[0-9]*/package")[0]
  name = NAMES[weight] + ("_Italic" if style == "italic" else "")
  # Packages keep each face in a folder of its own; older ones (big-shoulders-display 0.2.x) put them side by side.
  found = glob.glob(f"{directory}/{name}/*_{name}.ttf") or glob.glob(f"{directory}/*_{name}.ttf")
  if len(found) != 1: raise SystemExit(f"{fid} {weight} {style}: {found}")
  return found[0]

def main():
  args = sys.argv[1:]
  ttf = args[:1] == ["--ttf"]
  if ttf: args = args[1:]
  source, target = args[0], args[1]
  os.makedirs(f"{target}/preview", exist_ok=True)
  for fid in args[2:] or list(FAMILIES):
    label, package, weights, italic = FAMILIES[fid]
    for weight in weights:
      for style in (["normal", "italic"] if italic else ["normal"]):
        subset(source_face(source, ttf, package, fid, weight, style), f"{target}/{fid}-{weight}-{style}.ttf")
    preview(target, fid, label)
    print(fid, "ok")

if __name__ == "__main__":
  main()
