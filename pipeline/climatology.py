import json
import os
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import urlopen

from shapely.geometry import shape

URL = "https://power.larc.nasa.gov/api/temporal/daily/point?"
CACHE_DIR = Path(os.environ.get("CLIMATE_CACHE_DIR", "/data/cache/climate"))
START, END = "20150101", "20241231"


def _request(params, attempts=3):
    for i in range(attempts):
        try:
            with urlopen(URL + urlencode(params), timeout=120) as r:
                return json.load(r)["properties"]["parameter"]
        except (HTTPError, URLError, TimeoutError):
            if i == attempts - 1:
                raise
            time.sleep(3 * (i + 1))


def fetch_climatology(geom):
    """Monthly means over 2015-2024 computed from NASA POWER daily data:
    t2m = mean temperature, t2m_max = mean of the daily maximum (12 values each).
    Cached on disk, since it is static for a given location."""
    c = shape(geom).centroid
    lon, lat = round(c.x, 4), round(c.y, 4)
    cp = CACHE_DIR / f"{lon}_{lat}_{START}_{END}.json"
    if cp.exists():
        return json.loads(cp.read_text())

    p = _request({
        "parameters": "T2M,T2M_MAX",
        "community": "AG",
        "longitude": lon,
        "latitude": lat,
        "start": START,
        "end": END,
        "format": "JSON",
    })

    out = {}
    for key, name in (("T2M", "t2m"), ("T2M_MAX", "t2m_max")):
        sums, n = [0.0] * 12, [0] * 12
        for day, v in p[key].items():
            if v == -999:
                continue
            m = int(day[4:6]) - 1
            sums[m] += v
            n[m] += 1
        if min(n) == 0:
            raise ValueError(f"NASA POWER returned no data for some months of {key}")
        out[name] = [round(sums[i] / n[i], 2) for i in range(12)]

    try:
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        cp.write_text(json.dumps(out))
    except OSError:
        pass
    return out
