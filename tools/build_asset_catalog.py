#!/usr/bin/env python3
"""Index selected Pablo source assets without changing their image bytes.

Run from any directory. Existing records outside the seed IDs are retained so
new reviewed derivatives, vendor references and motion can be added in place.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote, urlparse

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "assets/catalog.json"
REPO = "https://github.com/MeadowMakerAi/buypablo-site"
SOURCE_REVISION = "18c68ce80a8dede673b9c817d10ccdb488a8ea06"

FLAVORS = [
    ("pineapple-marker", "Pineapple Marker", "pineapple_marker"),
    ("sundae-grapes", "Sundae Grapes", "sundae_grapes"),
    ("terp-taxi", "Terp Taxi", "terp_taxi"),
    ("mangonada", "Mangonada", "mangonada"),
    ("marmalade", "Marmalade", "marmalade"),
    ("pie-face", "Pie Face", "pie_face"),
    ("watermelon-gusher", "Watermelon Gusher", "watermelon_gusher"),
]


def record(asset_id, title, src, *, kind="Packshot", line="Flavors",
           format="AIO", flavor="", status="existing reference", notes=""):
    path = ROOT / src
    if not path.is_file():
        raise FileNotFoundError(src)
    entry = {
        "id": asset_id, "title": title, "kind": kind, "line": line,
        "format": format, "flavor": flavor, "src": src,
        "source": {
            "label": "Pablo source repository",
            "url": f"{REPO}/blob/{SOURCE_REVISION}/{quote(src, safe='/')}",
            "path": src, "revision": SOURCE_REVISION,
        },
        "status": status, "notes": notes,
        "bytes": path.stat().st_size,
        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
    }
    try:
        from PIL import Image
        with Image.open(path) as image:
            entry["width"], entry["height"] = image.size
    except (ImportError, OSError):
        pass
    if path.suffix.lower() == ".svg":
        entry["width"], entry["height"] = 739, 449
    return entry


def seed_assets():
    entries = []
    pack_note = (
        "Existing NY-labeled packaging render, retained as a visual reference. "
        "Artwork wording and product specifications are not re-approved by this catalog."
    )
    for slug, name, file_slug in FLAVORS:
        for fmt in ("aio", "510"):
            actual_slug = "sunday_grapes" if fmt == "510" and slug == "sundae-grapes" else file_slug
            note = pack_note
            if slug == "sundae-grapes":
                note += " The archive also uses 'Sunday Grape'; display name follows the visible Sundae Grapes pack artwork."
            if slug == "pineapple-marker" and fmt == "aio":
                note += " Historical launch notes flag this render for text/artifact review."
            entries.append(record(
                f"pbl-ref-flavors-{fmt}-{slug}", f"{name} · {fmt.upper()}",
                f"assets/images/pablo_{fmt}_{actual_slug}_ny.jpeg",
                format="AIO" if fmt == "aio" else "510 cartridge", flavor=name, notes=note,
            ))
    for slug, name in (("sour_diesel", "Sour Diesel"), ("runtz", "Runtz")):
        for fmt, label in (("aio", "AIO"), ("510", "510 cartridge"), ("concentrate", "Concentrate")):
            entries.append(record(
                f"pbl-ref-live-resin-{fmt}-{slug.replace('_', '-')}",
                f"{name} · {label}", f"assets/images/pablo_{fmt}_live_resin_{slug}_ny.jpeg",
                line="Live Resin", format=label, flavor=name, notes=pack_note,
            ))
    for slug, name, file_slug in FLAVORS:
        entries.append(record(
            f"pbl-ref-badge-{slug}", f"{name} badge", f"assets/images/badges/badge_{file_slug}.png",
            kind="Artwork", format="Flavor badge", flavor=name,
            notes="Extracted flavor badge. The existing archive has color and naming differences; verify against the selected packaging before reuse.",
        ))
    entries.extend([
        record("pbl-ref-logo-vector", "Pablo brush wordmark", "assets/images/pablo-logo.svg",
               kind="Logo", line="Brand", format="SVG",
               notes="Original white vector wordmark. Use this source artwork for brand applications."),
        record("pbl-ref-logo-transparent", "Pablo white wordmark", "assets/images/pablo-logo-white.png",
               kind="Logo", line="Brand", format="PNG",
               notes="Existing raster wordmark. Prefer the vector source when scaling."),
        record("pbl-ref-510-motion", "510 rotating study", "assets/images/pablo_510_rotating.mp4",
               kind="Motion", line="Live Resin", format="MP4",
               notes="Existing short motion study used on the earlier Live Resin page. Inspect geometry and label consistency before reuse."),
        record("pbl-ref-preroll-pineapple", "Pineapple Marker preroll artwork", "assets/images/brandbook_p15_img1_339x729.jpeg",
               kind="Artwork", line="Archive", format="Prerolls", flavor="Pineapple Marker", status="legacy reference",
               notes="Original brand-book extract, page 15. Legacy Nectar wording and pack specifications; a design reference for the new live-resin-infused range, not current packaging."),
        record("pbl-ref-brand-flavor-sheet", "Original flavor identity sheet", "assets/images/brandbook_p16_img1_3656x2366.jpeg",
               kind="Artwork", line="Archive", format="Brand book", status="legacy reference",
               notes="Original brand-book extract, page 16. Preserved for visual provenance; historical copy and classifications require current-product review."),
        record("pbl-ref-product-family", "Original Pablo product family", "assets/images/brandbook_p3_img1_3656x2366.jpeg",
               kind="Composition", line="Archive", format="Brand book", status="legacy reference",
               notes="Original brand-book composition. Existing imagery includes legacy product language and is retained as a visual reference only."),
    ])
    return entries


def validate(data):
    assets = data.get("assets", [])
    ids = set()
    required = {"id", "title", "kind", "line", "format", "flavor", "src", "source", "status", "notes"}
    for item in assets:
        missing = required - item.keys()
        if missing:
            raise ValueError(f"{item.get('id', '?')}: missing {sorted(missing)}")
        if item["id"] in ids:
            raise ValueError(f"Duplicate ID: {item['id']}")
        ids.add(item["id"])
        parsed = urlparse(item["src"])
        if parsed.scheme and parsed.scheme not in ("https", "http"):
            raise ValueError(f"Unsupported source scheme for {item['id']}")
        if not parsed.scheme:
            src = (ROOT / item["src"]).resolve()
            if not src.is_relative_to(ROOT) or not src.is_file():
                raise ValueError(f"Missing or external local asset: {item['src']}")
    return len(assets)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Validate the current catalog without rewriting it")
    args = parser.parse_args()
    if args.check:
        count = validate(json.loads(MANIFEST.read_text()))
        print(f"Catalog verified: {count} unique records; all local sources exist.")
        return
    seeds = seed_assets()
    seed_ids = {item["id"] for item in seeds}
    extra = []
    if MANIFEST.exists():
        old = json.loads(MANIFEST.read_text())
        extra = [item for item in old.get("assets", []) if item.get("id") not in seed_ids]
    data = {
        "version": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "brief": {
            "Live Resin": "Premium live resin.",
            "Flavors": "Original flavors with a kiss of live resin, at a lower price point.",
            "Expansion": "Live-resin gummies and infused prerolls in singles, two-packs and five-packs.",
        },
        "assets": extra + seeds,
    }
    count = validate(data)
    MANIFEST.parent.mkdir(exist_ok=True)
    MANIFEST.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    print(f"Indexed {count} assets ({len(extra)} additional records preserved) in assets/catalog.json")


if __name__ == "__main__":
    main()
