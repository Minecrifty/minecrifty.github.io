#!/usr/bin/env python3
"""Genera los wallpapers de estadísticas del canal:
  OUT.png       1290x2796  (iPhone 15 Pro Max)
  OUT-mac.png   2560x1664  (MacBook Air 13" M5)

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
  WINDOW_DAYS  días que cubren las gráficas (por defecto 28)
  CHART_TOP    posición vertical de la primera gráfica en px (por defecto 920)
  YT_CLIENT_ID / YT_CLIENT_SECRET / YT_REFRESH_TOKEN   (opcionales) OAuth de YouTube Analytics.
               Si están los tres, las gráficas salen completas desde el primer día
               (historial real). Si faltan o fallan, se usa la foto diaria.

Historial: junto al PNG se guarda history.json (una foto por día de subs y vistas totales).
Las gráficas muestran los últimos WINDOW_DAYS días (28 por defecto) de esos datos; la API de YouTube no da historial,
así que empiezan casi vacías y se llenan con el tiempo.
"""
import datetime, json, os, re, sys, urllib.parse, urllib.request
from zoneinfo import ZoneInfo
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
LABEL_FG = (66, 66, 73)    # etiquetas de recordatorio: aún más tenues que los números
LABEL_SIZE = 21
LABELS = ["SB", "VT", "VU", "FLT"]          # bajo cada número (subs, vistas totales, último, faltantes)
CHART_LABELS = ["SB", "VT"]                 # sobre cada gráfica (subs, vistas totales)

# Gráficas (sin texto ni ejes): línea azul con relleno suave
BLUE = (59, 130, 246)
BASELINE = (28, 28, 33)    # línea base tenue que marca la ventana de 28 días
CHART_W, CHART_H = 780, 380
CHART_TOP = int(os.environ.get("CHART_TOP", "920"))   # y de la primera gráfica
CHART_GAP = 130
WINDOW_DAYS = int(os.environ.get("WINDOW_DAYS", "28"))   # días que cubren las gráficas
TZ = ZoneInfo("America/Mexico_City")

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


def analytics_rows():
    """Reporte diario de YouTube Analytics (OAuth). Devuelve filas [fecha, views, gained, lost]."""
    cid = os.environ.get("YT_CLIENT_ID", "").strip()
    csec = os.environ.get("YT_CLIENT_SECRET", "").strip()
    rtok = os.environ.get("YT_REFRESH_TOKEN", "").strip()
    if not (cid and csec and rtok):
        return None
    body = urllib.parse.urlencode({
        "client_id": cid, "client_secret": csec, "refresh_token": rtok, "grant_type": "refresh_token",
    }).encode()
    with urllib.request.urlopen(urllib.request.Request("https://oauth2.googleapis.com/token", data=body), timeout=30) as r:
        access = json.load(r)["access_token"]
    today = datetime.datetime.now(TZ).date()
    q = urllib.parse.urlencode({
        "ids": "channel==MINE",
        "startDate": (today - datetime.timedelta(days=WINDOW_DAYS)).isoformat(),
        "endDate": today.isoformat(),
        "metrics": "views,subscribersGained,subscribersLost",
        "dimensions": "day",
        "sort": "day",
    })
    req = urllib.request.Request("https://youtubeanalytics.googleapis.com/v2/reports?" + q,
                                 headers={"Authorization": "Bearer " + access})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r).get("rows") or []


def history_from_rows(rows, subs_now, views_now, today=None):
    """Reconstruye el total al final de cada día restando hacia atrás las ganancias diarias."""
    today = today or datetime.datetime.now(TZ).date()
    per_day = {r[0]: (int(r[1]), int(r[2]) - int(r[3])) for r in rows}
    cs, cv = subs_now, views_now
    out = {}
    first = min(per_day) if per_day else None   # no inventar días anteriores al primer dato
    for i in range(WINDOW_DAYS):
        d = (today - datetime.timedelta(days=i)).isoformat()
        if first and d < first:
            break
        out[d] = {"subs": cs, "views": cv}
        v, net = per_day.get(d, (0, 0))
        cs -= net
        cv -= v
    return out


def load_history(path):
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def update_history(hist, subs, views):
    """Una foto por día (la última del día, hora de Ciudad de México). Conserva el historial de la ventana."""
    today = datetime.datetime.now(TZ).date()
    hist[today.isoformat()] = {"subs": subs, "views": views}
    keep = sorted(hist)[-(WINDOW_DAYS + 40):]
    return {k: hist[k] for k in keep}


def demo_history():
    today = datetime.datetime.now(TZ).date()
    h, subs, views = {}, 83100, 1925000
    for i in range(WINDOW_DAYS - 1, -1, -1):
        d = today - datetime.timedelta(days=i)
        subs += (i * 7) % 23 + 18
        views += (i * 131) % 700 + 900
        h[d.isoformat()] = {"subs": subs, "views": views}
    return h


def series(hist, key):
    """Valores de los últimos 28 días como lista de (índice_día, valor)."""
    today = datetime.datetime.now(TZ).date()
    pts = []
    for iso, v in hist.items():
        try:
            age = (today - datetime.date.fromisoformat(iso)).days
        except ValueError:
            continue
        if 0 <= age < WINDOW_DAYS and key in v:
            pts.append((WINDOW_DAYS - 1 - age, v[key]))
    return sorted(pts)


def chart(pts):
    """Imagen RGBA CHART_W x CHART_H con la línea azul. Sin texto."""
    S = 3  # supermuestreo para suavizar
    w, h = CHART_W * S, CHART_H * S
    pad = 14 * S
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    y_base = h - pad
    d.line([(pad, y_base), (w - pad, y_base)], fill=BASELINE + (255,), width=2 * S)

    def X(i):
        return pad + (w - 2 * pad) * i / (WINDOW_DAYS - 1)

    if pts:
        vals = [v for _, v in pts]
        lo, hi = min(vals), max(vals)
        span = (hi - lo) or 1
        top = pad + 10 * S

        def Y(v):
            if hi == lo:
                return (top + y_base) / 2
            return y_base - 6 * S - (y_base - 6 * S - top) * (v - lo) / span

        xy = [(X(i), Y(v)) for i, v in pts]
        if len(xy) >= 2:
            fill = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            fd = ImageDraw.Draw(fill)
            poly = xy + [(xy[-1][0], y_base), (xy[0][0], y_base)]
            fd.polygon(poly, fill=BLUE + (38,))
            layer = Image.alpha_composite(layer, fill)
            d = ImageDraw.Draw(layer)
            d.line(xy, fill=BLUE + (255,), width=4 * S, joint="curve")
        ex, ey = xy[-1]
        r = 8 * S
        d.ellipse([ex - r, ey - r, ex + r, ey + r], fill=BLUE + (255,))
    return layer.resize((CHART_W, CHART_H), Image.LANCZOS)


# MacBook Air 13": horizontal. Deja libre arriba (reloj y muesca) y abajo (contraseña y Dock)
MAC_W, MAC_H = 2560, 1664
MAC_NUM_Y = 600            # fila de números
MAC_CHART_TOP = 850        # gráficas, una al lado de la otra
MAC_CHART_GAP = 140


def render(numbers, out, hist=None, mac=False):
    W_, H_ = (MAC_W, MAC_H) if mac else (W, H)
    y_num = MAC_NUM_Y if mac else Y_OFFSET
    img = Image.new("RGB", (W_, H_), BG)
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(FONT_PATH, FONT_SIZE)
    texts = [fmt(n) for n in numbers]
    widths = [tracked_width(d, t, font, TRACKING) for t in texts]
    total = sum(widths) + GAP * (len(texts) - 1)
    x = (W_ - total) / 2
    lfont = ImageFont.truetype(FONT_PATH, LABEL_SIZE)
    for t, w, lab in zip(texts, widths, LABELS):
        draw_text_tracked(d, (x, y_num), t, font, FG, TRACKING)
        lw = tracked_width(d, lab, lfont, 3)
        draw_text_tracked(d, (x + (w - lw) / 2, y_num + FONT_SIZE + 22), lab, lfont, LABEL_FG, 3)
        x += w + GAP
    if hist is not None:
        for n, key in enumerate(("subs", "views")):
            c = chart(series(hist, key))
            if mac:
                cx = (W_ - 2 * CHART_W - MAC_CHART_GAP) // 2 + n * (CHART_W + MAC_CHART_GAP)
                cy = MAC_CHART_TOP
            else:
                cx, cy = (W_ - CHART_W) // 2, CHART_TOP + n * (CHART_H + CHART_GAP)
            img.paste(c, (cx, cy), c)
            draw_text_tracked(d, (cx + 14, cy - 40), CHART_LABELS[n] + "  %dD" % WINDOW_DAYS, lfont, LABEL_FG, 3)
    img.save(out, "PNG", optimize=True)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit(__doc__)
    out = args[0]
    hist_path = os.path.join(os.path.dirname(os.path.abspath(out)), "history.json")
    if "--demo" in sys.argv:
        subs, views, last = 84230, 1953417, 12846
        hist = demo_history()
    else:
        subs, views, last = fetch_stats()
        hist = update_history(load_history(hist_path), subs, views)
        try:
            rows = analytics_rows()
            if rows is not None:
                hist.update(history_from_rows(rows, subs, views))
                print("Analytics OK:", len(rows), "días")
        except Exception as ex:  # sin Analytics se sigue con la foto diaria
            print("Aviso: Analytics no disponible:", ex, file=sys.stderr)
        with open(hist_path, "w", encoding="utf-8") as f:
            json.dump(hist, f, indent=0)
    missing = max(GOAL - subs, 0)
    render([subs, views, last, missing], out, hist)
    base, ext = os.path.splitext(out)
    render([subs, views, last, missing], base + "-mac" + ext, hist, mac=True)
    print("OK", subs, views, last, missing)


if __name__ == "__main__":
    main()
