"""Genera tropel/data/routes.js con datos reales de OpenStreetMap.

Para cada marcha:
  1. Ubica el inicio y la plaza (Nominatim) y traza la ruta a pie por
     las calles indicadas (OSRM, perfil peatonal, con puntos de paso).
  2. Descarga los edificios, parques y lugares con nombre a lado y
     lado de la ruta (Overpass).
  3. Convierte todo a coordenadas del juego: la forma de la ruta
     (escalada para que se pueda jugar), un perfil de alturas por
     tramo y lado, y los lugares conocidos que se cruzan.

Uso (desde la raíz del repositorio):
    python3 tools/fetch_osm.py            # usa lo descargado en tools/cache
    python3 tools/fetch_osm.py --refresh  # vuelve a descargar

Datos © OpenStreetMap contributors (ODbL). Solo usa la biblioteca
estándar de Python. Respeta las políticas de uso: una consulta a la vez
y pausas entre consultas.
"""
import json
import math
import os
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "tools", "cache")
OUT = os.path.join(ROOT, "tropel", "data", "routes.js")
AGENT = "articulo37-game-data/0.1 (educational game)"
REFRESH = "--refresh" in sys.argv

OVERPASS = [
    "https://overpass.private.coffee/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass-api.de/api/interpreter",
]

# Las marchas, de la ruta más corta a la más larga. start/end se buscan
# por nombre (o se dan como [lat, lon]); via obliga a pasar por las
# calles que muestra Google Maps en cada ruta.
ROUTES = [
    {
        "id": "distrital",
        "name": "Universidad Distrital",
        "city": "Bogotá",
        "start": [4.59866, -74.06540],     # Sede Vivero (Av. Cra. 5A Este)
        "end": [4.59817, -74.07600],
        "via": [[4.5958, -74.0688], [4.5971, -74.0716]],   # Externado y Cl. 11
        "plaza": "bolivar",
    },
    {
        "id": "udea",
        "name": "Universidad de Antioquia",
        "city": "Medellín",
        "start": [6.26798, -75.56876],     # Portería de la Cl. 67
        "end": [6.24605, -75.57230],
        "via": [[6.2640, -75.5689], [6.2556, -75.5690], [6.2497, -75.5708]],   # Cra. 53 / Av. Cundinamarca
        "plaza": "luces",
    },
    {
        "id": "nacional",
        "name": "Universidad Nacional",
        "city": "Bogotá",
        "start": [4.63380, -74.08380],     # Portería Calle 26
        "end": [4.59817, -74.07600],
        "via": [[4.6140, -74.0705]],      # Calle 26 hasta el centro
        "plaza": "bolivar",
    },
    {
        "id": "pedagogica",
        "name": "Universidad Pedagógica",
        "city": "Bogotá",
        "start": [4.65765, -74.05911],     # Cl. 72 #11-86
        "end": [4.59817, -74.07600],
        "via": [[4.6420, -74.0670], [4.6130, -74.0705]],   # Kr 13 y Cra 7
        "plaza": "bolivar",
    },
    {
        "id": "univalle",
        "name": "Universidad del Valle",
        "city": "Cali",
        "start": [3.3755, -76.5330],      # Ciudad Universitaria Meléndez
        "end": [3.44957, -76.53357],
        "via": [[3.3982, -76.5378], [3.4143, -76.5326], [3.4359, -76.5282],
                [3.4434, -76.5287]],      # Calle 13 y Cl. 10
        "plaza": "sanfrancisco",
    },
]

# Largo en el juego según la distancia real (km): crece menos que la
# distancia para que las rutas largas no se vuelvan eternas.
def game_length(km):
    return 3000 * km ** 0.55

CORRIDOR = 70          # Metros a cada lado de la ruta.
BIN = 20               # Metros por tramo del perfil.
LEVEL_HEIGHT = 3.2     # Metros por piso.


# ---------------------------------------------------------------- red

def fetch(url, data=None, name=None):
    path = os.path.join(CACHE, name) if name else None
    if path and os.path.exists(path) and not REFRESH:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    body = urllib.parse.urlencode(data).encode() if data else None
    request = urllib.request.Request(url, data=body, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(request, timeout=100) as response:
        result = json.load(response)
    time.sleep(1.2)
    if path:
        os.makedirs(CACHE, exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(result, f)
    return result


def overpass(query, name):
    last = None
    for attempt in range(10):
        for url in OVERPASS:
            try:
                return fetch(url, {"data": query}, name)
            except Exception as error:      # Servidor ocupado: otro intento.
                last = error
                time.sleep(min(30, 3 * (attempt + 1)))
    raise last


def geocode(place, name):
    if isinstance(place, list):
        return place
    url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(
        {"format": "json", "limit": 1, "q": place})
    result = fetch(url, name=name)
    return [float(result[0]["lat"]), float(result[0]["lon"])]


def walking_route(points, name):
    coords = ";".join(f"{lon},{lat}" for lat, lon in points)
    url = ("https://routing.openstreetmap.de/routed-foot/route/v1/foot/" + coords +
           "?overview=full&geometries=geojson&continue_straight=true")
    route = fetch(url, name=name)["routes"][0]
    return [[lat, lon] for lon, lat in route["geometry"]["coordinates"]], route["distance"]


# ------------------------------------------------------------ geometría

def projector(lat0, lon0):
    """Metros locales: x hacia el este y z hacia el sur (norte es -z,
    como 'adelante' en el juego)."""
    k = math.cos(math.radians(lat0))
    def to_xy(lat, lon):
        return ((lon - lon0) * 111320 * k, -(lat - lat0) * 110540)
    return to_xy


def simplify(points, tolerance):
    """Douglas-Peucker."""
    if len(points) < 3:
        return points
    (ax, az), (bx, bz) = points[0], points[-1]
    length = math.hypot(bx - ax, bz - az) or 1e-9
    best, index = -1, 0
    for i in range(1, len(points) - 1):
        px, pz = points[i]
        d = abs((bx - ax) * (az - pz) - (ax - px) * (bz - az)) / length
        if d > best:
            best, index = d, i
    if best <= tolerance:
        return [points[0], points[-1]]
    return simplify(points[:index + 1], tolerance)[:-1] + simplify(points[index:], tolerance)


def resample(points, step):
    """Puntos cada 'step' metros, con su distancia acumulada."""
    out = [(points[0][0], points[0][1], 0.0)]
    s = 0.0
    for (ax, az), (bx, bz) in zip(points, points[1:]):
        seg = math.hypot(bx - ax, bz - az)
        t = step - (s % step) if out else 0
        while t <= seg:
            out.append((ax + (bx - ax) * t / seg, az + (bz - az) * t / seg, s + t))
            t += step
        s += seg
    return out, s


def nearest(samples, x, z):
    """(s, lateral) del punto más cercano de la ruta. Lateral positivo a
    la derecha, mirando hacia donde avanza la ruta."""
    best = (float("inf"), 0, 0)
    for (ax, az, sa), (bx, bz, sb) in zip(samples, samples[1:]):
        dx, dz = bx - ax, bz - az
        seg2 = dx * dx + dz * dz or 1e-9
        u = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / seg2))
        px, pz = ax + dx * u, az + dz * u
        d = math.hypot(x - px, z - pz)
        if d < best[0]:
            cross = dx * (z - az) - dz * (x - ax)
            best = (d, sa + (sb - sa) * u, d if cross > 0 else -d)
    return best[1], best[2]


def polyline_filter(samples, step=4):
    coords = []
    for x, z, _ in samples[::step]:
        coords.append((x, z))
    return coords


# ------------------------------------------------------------ datos OSM

def height_of(tags):
    for key in ("height", "building:height"):
        value = tags.get(key, "").replace("m", "").replace(",", ".").strip()
        try:
            return float(value)
        except ValueError:
            pass
    try:
        return float(tags["building:levels"]) * LEVEL_HEIGHT + 1
    except (KeyError, ValueError):
        return None


LANDMARK_KEYS = ("tourism", "historic", "amenity", "leisure", "building", "office")
LANDMARK_KINDS = {
    "museum", "attraction", "monument", "memorial", "theatre", "university",
    "place_of_worship", "library", "park", "college", "cathedral", "church",
    "townhall", "government", "arts_centre", "castle", "building",
}


def landmark_kind(tags):
    for key in LANDMARK_KEYS:
        value = tags.get(key)
        if value in LANDMARK_KINDS:
            return value
    return None


def build(route):
    rid = route["id"]
    start = geocode(route["start"], f"{rid}_start.json")
    end = geocode(route["end"], f"{rid}_end.json")
    latlon, meters = walking_route([start, *route["via"], end], f"{rid}_route.json")

    to_xy = projector(*start)
    real = [to_xy(lat, lon) for lat, lon in latlon]
    samples, length = resample(real, 10)
    print(f"{rid}: {length / 1000:.2f} km (OSRM {meters / 1000:.2f} km)")

    # Edificios, parques y lugares a lado y lado de la ruta. Se pide por
    # tramos (cajas pequeñas) para no saturar el servidor.
    elements = {}
    margin = (CORRIDOR + 40) / 111000
    chunk = max(1, len(latlon) // max(1, int(length // 450)))
    for i in range(0, len(latlon) - 1, chunk):
        part = latlon[i:i + chunk + 1]
        south = min(p[0] for p in part) - margin
        north = max(p[0] for p in part) + margin
        west = min(p[1] for p in part) - margin
        east = max(p[1] for p in part) + margin
        box = f"{south:.5f},{west:.5f},{north:.5f},{east:.5f}"
        query = f"""[out:json][timeout:90];
(
  way["building"]({box});
  way["leisure"~"park|garden|pitch"]({box});
  way["landuse"~"grass|recreation_ground|cemetery"]({box});
  nwr["name"]["tourism"~"museum|attraction"]({box});
  nwr["name"]["historic"]({box});
  nwr["name"]["amenity"~"university|theatre|place_of_worship|library|townhall|arts_centre"]({box});
);
out tags center qt;"""
        for element in overpass(query, f"{rid}_osm_{i}.json")["elements"]:
            elements[(element["type"], element["id"])] = element
    elements = list(elements.values())

    bins = int(length // BIN) + 1
    heights = {1: [[] for _ in range(bins)], -1: [[] for _ in range(bins)]}
    green = {1: [0] * bins, -1: [0] * bins}
    landmarks = []
    seen = set()

    for element in elements:
        tags = element.get("tags", {})
        center = element.get("center") or (
            {"lat": element["lat"], "lon": element["lon"]} if "lat" in element else None)
        if center is None:
            continue
        x, z = to_xy(center["lat"], center["lon"])
        s, lateral = nearest(samples, x, z)
        if s <= 0 or s >= length:
            continue
        side = 1 if lateral > 0 else -1
        b = min(bins - 1, int(s // BIN))

        if "building" in tags and abs(lateral) < CORRIDOR:
            h = height_of(tags)
            heights[side][b].append(h if h is not None else -1)
        elif tags.get("leisure") or tags.get("landuse"):
            for k in range(max(0, b - 2), min(bins, b + 3)):
                green[side][k] = 1

        name = tags.get("name")
        kind = landmark_kind(tags)
        if name and kind and name not in seen and abs(lateral) < CORRIDOR + 40:
            seen.add(name)
            h = height_of(tags)
            landmarks.append({"s": round(s / length, 4), "side": side,
                              "name": name, "kind": kind,
                              "h": round(h) if h else None})

    # Perfil por tramo y lado: altura típica (metros), 0 si no hay
    # edificios y -1 si es zona verde.
    def profile(side):
        known = [max(v) for v in heights[side] if v and max(v) > 0]
        typical = sorted(known)[len(known) // 2] if known else 10
        out = []
        for b in range(bins):
            values = heights[side][b]
            if values:
                real_values = [v for v in values if v > 0]
                out.append(round(max(real_values) if real_values else typical))
            elif green[side][b]:
                out.append(-1)
            else:
                out.append(0)
        return out

    # Forma de la ruta en el juego: escalada y simplificada para que las
    # esquinas queden redondeadas (la calle del juego es ancha).
    km = length / 1000
    scale = game_length(km) / length
    points = simplify([(x, z) for x, z, _ in samples], 14)
    # Puntos muy juntos harían curvas demasiado cerradas.
    spaced = [points[0]]
    for p in points[1:-1]:
        if math.hypot(p[0] - spaced[-1][0], p[1] - spaced[-1][1]) * scale > 420:
            spaced.append(p)
    # Un último tramo muy corto haría una esquina justo antes de la plaza.
    if len(spaced) > 2 and math.hypot(points[-1][0] - spaced[-1][0],
                                      points[-1][1] - spaced[-1][1]) * scale < 300:
        spaced.pop()
    spaced.append(points[-1])
    game_points = [{"x": round(x * scale), "z": round(z * scale)} for x, z in spaced]

    # Lugares: sin los edificios internos de los campus ("Bloque 3",
    # "Ed. A") y sin dos muy seguidos, para que el HUD no parpadee.
    def interesting(l):
        if len(l["name"]) < 6:
            return False
        if l["kind"] in ("university", "college"):
            return l["name"].lower().startswith(("universidad", "facultad de artes",
                                                 "museo"))
        return True
    landmarks.sort(key=lambda l: l["s"])
    spaced = []
    for l in filter(interesting, landmarks):
        if not spaced or l["s"] - spaced[-1]["s"] > 0.03:
            spaced.append(l)
    landmarks = spaced
    return {
        "id": rid,
        "name": route["name"],
        "city": route["city"],
        "plaza": route["plaza"],
        "km": round(km, 2),
        "scale": round(scale, 4),
        "bin": BIN,
        "points": game_points,
        "right": profile(1),
        "left": profile(-1),
        "landmarks": landmarks[:40],
        "osm": len(elements),
    }


def main():
    data = [build(route) for route in ROUTES]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("// Generado por tools/fetch_osm.py. No editar a mano.\n")
        f.write("// Datos © OpenStreetMap contributors (ODbL 1.0).\n")
        f.write("const ROUTE_DATA = ")
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")
    for route in data:
        print(f"{route['id']}: {route['km']} km, {len(route['points'])} puntos, "
              f"{route['osm']} elementos OSM, {len(route['landmarks'])} lugares")


if __name__ == "__main__":
    main()
