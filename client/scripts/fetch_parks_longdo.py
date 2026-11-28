import json, re, time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
OUT_FILE = ROOT / "public" / "parks-bangkok.json"

KEYWORDS = ["สวนสาธารณะ", "สวน", "park"]
LAT0, LAT1, LON0, LON1 = 13.49, 13.96, 100.32, 100.95  # Bangkok + margin
STEP = 0.06     # ~6.5 km between search centres
SPAN = "6km"

# keep only places that look like parks, drop the usual noise
NAME_OK = re.compile(r"สวน|อุทยาน|park|garden", re.I)
BLOCK = re.compile(
    r"bar\b|bistro|eatery|restaurant|cafe|coffee|ร้าน|ที่จอดรถ|parking|หมู่บ้าน|village|condo|คอนโด|ประมง|สวนผัก|นานา",
    re.I,
)


def load_key():
    env = ROOT / ".env"
    for line in env.read_text(encoding="utf-8").splitlines():
        if line.startswith("VITE_LONGDO_KEY="):
            return line.split("=", 1)[1].strip().strip("\"'")
    raise SystemExit("VITE_LONGDO_KEY not found in client/.env")


KEY = load_key()


def frange(a, b, step):
    x = a
    while x <= b:
        yield round(x, 4)
        x += step


def search(keyword, lat, lon, tries=3):
    for attempt in range(tries):
        try:
            r = requests.get(
                "https://search.longdo.com/mapsearch/json/search",
                params={"keyword": keyword, "lat": lat, "lon": lon,
                        "span": SPAN, "limit": 100, "key": KEY},
                headers={"Referer": "http://localhost:5173"},  # in case the key is domain-restricted
                timeout=20,
            )
            r.raise_for_status()
            return r.json().get("data", [])
        except Exception as e:
            print(f"  retry {attempt + 1}/{tries}: {str(e)[:100]}")
            time.sleep(1.5 * (attempt + 1))
    return []


def main():
    seen = {}
    centres = [(la, lo) for la in frange(LAT0, LAT1, STEP) for lo in frange(LON0, LON1, STEP)]
    total = len(centres) * len(KEYWORDS)
    done = 0

    for la, lo in centres:
        for kw in KEYWORDS:
            done += 1
            for p in search(kw, la, lo):
                name = (p.get("name") or "").strip()
                if not name or not NAME_OK.search(name) or BLOCK.search(name):
                    continue
                if p.get("lat") is None or p.get("lon") is None:
                    continue
                key = (name, round(p["lat"], 3), round(p["lon"], 3))
                seen[key] = {
                    "id": f'longdo/{p.get("id", len(seen))}',
                    "name": name,
                    "nameEn": None,
                    "lat": round(p["lat"], 5),
                    "lon": round(p["lon"], 5),
                }
            time.sleep(0.25)  # be gentle with the API
            if done % 20 == 0:
                print(f"{done}/{total} searches, {len(seen)} parks so far")

    parks = list(seen.values())
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT_FILE, "w", encoding="utf-8") as f:
        json.dump(parks, f, ensure_ascii=False, separators=(",", ":"))
    print(len(parks), "parks saved to", OUT_FILE)


main()