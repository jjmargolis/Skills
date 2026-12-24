"""Build the data of a relief map from open data: ground heights, sea and lakes, roads, building outlines.

Usage: python3 build.py --box WEST SOUTH EAST NORTH --out DIR [--grid 480] [--buildings 12000]
Needs: pip install numpy pillow requests pyarrow shapely fsspec aiohttp

Writes DIR/place.json and DIR/ground.png (height = R * 256 + G, in units of place.json's `unit`).
Sources, all free and without a key:
  AWS Open Data terrain tiles (terrarium)   ground heights
  Overture Maps (from OpenStreetMap)        water, roads, buildings
Everything is stored in metres from the middle of the box: x east, z south.
"""
import argparse, concurrent.futures as cf, io, json, math, pathlib, re, sys, time
try:
    import aiohttp, fsspec, numpy as np, pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq, requests, shapely
    from PIL import Image
except ModuleNotFoundError as e:
    sys.exit(f"error: {e.name} is not installed: pip install numpy pillow requests pyarrow shapely fsspec aiohttp")

OVERTURE = "https://overturemaps-us-west-2.s3.amazonaws.com"
TERRAIN = "https://elevation-tiles-prod.s3.amazonaws.com/terrarium"
CREDIT = "© OpenStreetMap contributors, Overture Maps. Heights: Terrain Tiles on AWS"
ROADS = {"motorway": 0, "trunk": 0, "primary": 0, "secondary": 1, "tertiary": 1, "unclassified": 2, "residential": 2, "living_street": 2, "pedestrian": 2}
SHEDS = {"industrial", "warehouse", "hangar", "barn", "farm_auxiliary", "supermarket", "greenhouse", "roof"}
SIDES = ("xmin", "xmax", "ymin", "ymax")
web = fsspec.filesystem("https", client_kwargs={"trust_env": True})


def again(fn, tries=4):
    """Call fn, and try again after a dropped connection."""
    for left in range(tries - 1, -1, -1):
        try:
            return fn()
        except (OSError, requests.RequestException):
            if not left: raise
            time.sleep(2 ** (tries - left))


def fetch(url, **params):
    def get():
        r = requests.get(url, params=params, timeout=60)
        r.raise_for_status()
        return r
    return again(get)


# ---- ground ----
def ground(box, columns):
    """Heights in metres on a grid that is even in longitude and latitude."""
    w, s, e, n = box
    kx = math.cos(math.radians((s + n) / 2))
    rows = round(columns * (n - s) / ((e - w) * kx))
    zoom = min(14, max(1, math.ceil(math.log2(columns * 360 / (e - w) / 256))))
    size = 2 ** zoom
    tx = lambda lng: (lng + 180) / 360 * size
    ty = lambda lat: (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * size
    xs, ys = range(int(tx(w)), int(tx(e)) + 1), range(int(ty(n)), int(ty(s)) + 1)

    def tile(xy):
        a = np.asarray(Image.open(io.BytesIO(fetch(f"{TERRAIN}/{zoom}/{xy[0]}/{xy[1]}.png").content)).convert("RGB")).astype(np.float32)
        return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

    with cf.ThreadPoolExecutor(8) as ex:
        tiles = list(ex.map(tile, [(x, y) for y in ys for x in xs]))
    mosaic = np.block([tiles[i * len(xs):(i + 1) * len(xs)] for i in range(len(ys))])
    # the grid's points, edge to edge, as pixels of the mosaic, read between the four nearest
    px = (tx(np.linspace(w, e, columns)) - xs[0]) * 256 - .5
    py = (ty(np.linspace(n, s, rows)) - ys[0]) * 256 - .5
    px, py = np.clip(px, 0, mosaic.shape[1] - 1.001), np.clip(py, 0, mosaic.shape[0] - 1.001)
    i, j = px.astype(int), py.astype(int)
    a, b = px - i, (py - j)[:, None]
    row = lambda j: mosaic[j][:, i] * (1 - a) + mosaic[j][:, i + 1] * a
    return row(j) * (1 - b) + row(j + 1) * b, zoom


# ---- Overture ----
def release():
    """The newest release. Old ones are deleted after a while, so the name is never written down here."""
    text = fetch(OVERTURE + "/", **{"list-type": 2, "prefix": "release/", "delimiter": "/"}).text
    return max(re.findall(r"<Prefix>release/([\d.-]+)/</Prefix>", text))


def layer(rel, kind, box, columns):
    """The rows of one layer that touch the box, read from the row groups whose bounds touch it."""
    keys, token = [], None
    while True:
        more = {"continuation-token": token} if token else {}
        text = fetch(OVERTURE + "/", **{"list-type": 2, "prefix": f"release/{rel}/{kind}/", **more}).text
        keys += re.findall(r"<Key>([^<]+\.parquet)</Key>", text)
        found = re.search(r"<NextContinuationToken>([^<]+)<", text)
        if not found: break
        token = found.group(1)
    w, s, e, n = box

    def read(key):
        with web.open(f"{OVERTURE}/{key}", block_size=1 << 20) as f:
            file = pq.ParquetFile(f)
            meta = file.metadata
            at = {meta.schema.column(i).path: i for i in range(meta.num_columns)}
            hit = []
            for g in range(meta.num_row_groups):
                stats = [meta.row_group(g).column(at["bbox." + k]).statistics for k in SIDES]
                if None in stats or (stats[0].min <= e and stats[1].max >= w and stats[2].min <= n and stats[3].max >= s): hit.append(g)
            if not hit: return None
            t = file.read_row_groups(hit, columns=[c for c in columns if c in file.schema_arrow.names] + ["bbox"])
        x0, x1, y0, y1 = (pc.struct_field(t["bbox"], k) for k in SIDES)
        return t.filter(pc.and_(pc.and_(pc.less_equal(x0, e), pc.greater_equal(x1, w)), pc.and_(pc.less_equal(y0, n), pc.greater_equal(y1, s))))

    with cf.ThreadPoolExecutor(16) as ex:
        parts = [t for t in ex.map(lambda k: again(lambda: read(k)), keys) if t is not None and t.num_rows]
    return pa.concat_tables(parts, promote_options="default").to_pylist() if parts else []


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--box", nargs=4, type=float, required=True, metavar=("WEST", "SOUTH", "EAST", "NORTH"))
    ap.add_argument("--out", required=True, type=pathlib.Path)
    ap.add_argument("--grid", type=int, default=480, help="columns of the height grid")
    ap.add_argument("--buildings", type=int, default=12000, help="keep at most this many, largest first")
    o = ap.parse_args()
    w, s, e, n = box = o.box
    if not (-180 <= w < e <= 180 and -85 <= s < n <= 85): ap.error("--box takes WEST SOUTH EAST NORTH in degrees")
    if (e - w) * (n - s) > 4: ap.error("the box is over 4 square degrees; building outlines at that size would be millions")
    o.out.mkdir(parents=True, exist_ok=True)

    lng0, lat0 = (w + e) / 2, (s + n) / 2
    my = 111320.0
    mx = my * math.cos(math.radians(lat0))
    metres = lambda g: shapely.transform(g, lambda a: np.c_[(a[:, 0] - lng0) * mx, (lat0 - a[:, 1]) * my])
    frame = shapely.box((w - lng0) * mx, (lat0 - n) * my, (e - lng0) * mx, (lat0 - s) * my)
    ints = lambda coords, k: np.round(np.asarray(coords) * k).astype(int).ravel().tolist()
    polys = lambda g: [p for p in shapely.get_parts(g) if p.geom_type == "Polygon"]

    rel = release()
    kinds = {"water": ("theme=base/type=water", ["geometry", "subtype", "class"]),
             "roads": ("theme=transportation/type=segment", ["geometry", "subtype", "class"]),
             "buildings": ("theme=buildings/type=building", ["geometry", "class", "height", "num_floors"])}
    with cf.ThreadPoolExecutor(4) as ex:
        jobs = {k: ex.submit(layer, rel, kind, box, cols) for k, (kind, cols) in kinds.items()}
        high, zoom = ex.submit(ground, box, o.grid).result()
        raw = {k: j.result() for k, j in jobs.items()}

    # heights: metres above the lowest land, so a high plateau keeps its precision
    low = max(0.0, float(high.min())) if high.min() > 0 else 0.0
    unit = max(.05, float(high.max() - low) / 65000)
    q = np.clip((high - low) / unit, 0, 65535).astype(np.uint16)
    Image.fromarray(np.dstack([q >> 8, q & 255, np.zeros_like(q)]).astype(np.uint8), "RGB").save(o.out / "ground.png")

    # water: the sea is what Overture calls ocean; other water is a lake or a wide river, once named bays ("physical") and pools are out
    sea, lakes = [], []
    for r in raw["water"]:
        g = shapely.make_valid(metres(shapely.from_wkb(r["geometry"]))).intersection(frame)
        for p in polys(g):
            if r["subtype"] == "ocean": sea.append(p)
            elif p.area > 2000 and r["subtype"] not in ("physical", "human_made"): lakes.append(p)
    land = polys(shapely.simplify(frame.difference(shapely.union_all(sea)), 2)) if sea else [frame]
    rings = lambda ps: [[ints(r.coords, 1) for r in (p.exterior, *p.interiors)] for p in ps if p.area > 400]

    roads = []
    for r in raw["roads"]:
        if r["subtype"] != "road" or r["class"] not in ROADS: continue
        g = shapely.simplify(metres(shapely.from_wkb(r["geometry"])).intersection(frame), 2)
        roads += [[ROADS[r["class"]], *ints(l.coords, 1)] for l in shapely.get_parts(g) if l.geom_type == "LineString"]

    # buildings: [height in dm, 1 if the height is guessed, 1 for a flat roof, then x, z of each corner in dm]
    found = []
    for r in raw["buildings"]:
        for p in polys(shapely.make_valid(metres(shapely.from_wkb(r["geometry"])))):
            if p.area < 14 or not frame.contains(p.centroid): continue
            known = r.get("height") or (r.get("num_floors") or 0) * 3.1
            # a guess: a low shed, or a house of two to four floors that is no taller than it is wide
            h = known or (6.0 if r.get("class") in SHEDS else min(11.0, 1.1 * math.sqrt(p.area), 5.5 + p.area / 120))
            ring = np.asarray(shapely.simplify(p, .6).exterior.coords)[:-1]
            if 3 <= len(ring) <= 100:
                flat = int(r.get("class") in SHEDS or p.area > 900 or h > 16)
                found.append((p.area, not known, [round(h * 10), int(not known), flat, *ints(ring, 10)]))
    found.sort(key=lambda b: -b[0])
    kept = found[:o.buildings]

    facts = {"release": rel, "terrain_zoom": zoom, "buildings_found": len(found), "buildings_kept": len(kept), "heights_guessed": sum(b[1] for b in kept)}
    place = {"credit": CREDIT, "facts": facts, "origin": [lng0, lat0], "metres": [mx, my], "size": [round(frame.bounds[2] * 2), round(frame.bounds[3] * 2)],
             "grid": [high.shape[1], high.shape[0]], "low": round(low, 2), "unit": unit, "sea": bool(sea),
             "land": rings(land), "lakes": rings(lakes), "roads": roads, "buildings": [b[2] for b in kept]}
    (o.out / "place.json").write_text(json.dumps(place, ensure_ascii=False, separators=(",", ":")))
    print(json.dumps({**facts, "land": len(place["land"]), "lakes": len(place["lakes"]), "roads": len(roads), "highest_m": round(float(high.max())),
                      "kb": [round((o.out / f).stat().st_size / 1024) for f in ("place.json", "ground.png")]}, indent=1))


if __name__ == "__main__":
    try:
        main()
    except (OSError, requests.RequestException, aiohttp.ClientError) as e:
        sys.exit(f"error: {type(e).__name__}: {e}")
