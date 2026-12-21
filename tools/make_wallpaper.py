#!/usr/bin/env python3
"""Genera el wallpaper de estadísticas del canal (PNG 1290x2796, iPhone 15 Pro Max).

Muestra solo números, sin etiquetas, en este orden:
  1) suscriptores   2) vistas totales   3) vistas del último video   4) subs que faltan para la meta

Uso:
  python3 tools/make_wallpaper.py OUT.png            # datos reales (YouTube Data API v3)
  python3 tools/make_wallpaper.py OUT.png --demo     # datos de ejemplo, sin red

Variables de entorno (todas opcionales):
  YT_API_KEY   clave de la API. Si no existe, se lee de assets/js/config.js.
  YT_HANDLE    por defecto @Minecrifty
  GOAL         meta de suscriptores (por defecto 100000)
  LAST_KIND    any | videos | shorts   -> qué cuenta como "último video" (por defecto any)
  Y_OFFSET     posición vertical de la fila de números en px (por defecto 700)
"""
import json, os, re, sys, urllib.parse, urllib.request
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
W, H = 1290, 2796

# ---- Diseño (ajustable) ----
BG = (11, 11, 13)          # fondo casi negro
FG = (96, 96, 104)         # gris tenue: se nota solo si lo buscas
FONT_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts", "Inter-Light.otf")
FONT_SIZE = 34
GAP = 64                   # espacio entre números
TRACKING = 2               # separación extra entre letras (px)

HANDLE = os.environ.get("YT_HANDLE", "@Minecrifty")
GOAL = int(os.environ.get("GOAL", "100000"))
LAST_KIND = os.environ.get("LAST_KIND", "any")
Y_OFFSET = int(os.environ.get("Y_OFFSET", "700"))
REFERER = "https://minecrifty.github.io/"   # la clave del sitio está restringida a este referente


def api_key():
    key = os.environ.get("YT_API_KEY", "").strip()
    if key:
        return key
    with open(os.path.join(ROOT, "assets", "js", "config.js"), encoding="utf-8") as f:
        m = re.search(r'apiKey:\s*"(AIza[\w-]+)"', f.read())
    if not m:
        sys.exit("No hay clave de API: define YT_API_KEY o pon apiKey en assets/js/config.js")
    return m.group(1)


def call(endpoint, **params):
    params["key"] = api_key()
    url = "https://www.googleapis.com/youtube/v3/%s?%s" % (endpoint, urllib.parse.urlencode(params))
    req = urllib.request.Request(url, headers={"Referer": REFERER, "User-Agent": "MinecriftyWallpaper/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def fetch_stats():
    ch = call("channels", part="statistics,contentDetails", forHandle=HANDLE)
    items = ch.get("items") or []
    if not items:
        sys.exit("No se encontró el canal %s" % HANDLE)
    item = items[0]
    st = item["statistics"]
    subs = int(st.get("subscriberCount", 0))
    views = int(st.get("viewCount", 0))

    # Listas automáticas de YouTube: UU = todo, UULF = solo videos largos, UUSH = solo Shorts
    prefix = {"any": "UU", "videos": "UULF", "shorts": "UUSH"}.get(LAST_KIND, "UU")
    playlist = prefix + item["id"][2:]
    last_views = 0
    try:
        pl = call("playlistItems", part="contentDetails", playlistId=playlist, maxResults=1)
        if pl.get("items"):
            vid = pl["items"][0]["contentDetails"]["videoId"]
            v = call("videos", part="statistics", id=vid)
            if v.get("items"):
                last_views = int(v["items"][0]["statistics"].get("viewCount", 0))
    except Exception as ex:  # no tumbar todo por el último video
        print("Aviso: no se pudo leer el último video:", ex, file=sys.stderr)
    return subs, views, last_views


def fmt(n):
    return "{:,}".format(n)


def draw_text_tracked(d, xy, text, font, fill, tracking):
    x, y = xy
    for ch in text:
        d.text((x, y), ch, font=font, fill=fill)
        x += d.textlength(ch, font=font) + tracking


def tracked_width(d, text, font, tracking):
    return sum(d.textlength(c, font=font) + tracking for c in text) - tracking


def render(numbers, out):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(FONT_PATH, FONT_SIZE)
    texts = [fmt(n) for n in numbers]
    widths = [tracked_width(d, t, font, TRACKING) for t in texts]
    total = sum(widths) + GAP * (len(texts) - 1)
    x = (W - total) / 2
    for t, w in zip(texts, widths):
        draw_text_tracked(d, (x, Y_OFFSET), t, font, FG, TRACKING)
        x += w + GAP
    img.save(out, "PNG", optimize=True)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit(__doc__)
    out = args[0]
    if "--demo" in sys.argv:
        subs, views, last = 84230, 1953417, 12846
    else:
        subs, views, last = fetch_stats()
    missing = max(GOAL - subs, 0)
    render([subs, views, last, missing], out)
    print("OK", subs, views, last, missing)


if __name__ == "__main__":
    main()
