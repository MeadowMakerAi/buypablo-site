# Pablo asset studio

`catalog.html` is a standalone review surface for the selected Pablo assets. It uses `assets/catalog.css`, `assets/catalog.js`, and the data in `assets/catalog.json`. The homepage can link to it as **Asset studio**.

## Scope

The initial index contains existing Pablo NY product renders, flavor badges, the real wordmark, an existing rotating 510 study, and explicitly marked historical brand-book references. It does not re-approve packaging, product specifications, claims, legal language, or current availability. The two product lines in the December 5 brief are:

- **Live Resin:** premium live resin.
- **Flavors:** original flavor profiles with a kiss of live resin, at a lower price point.

The new creative scope also includes live-resin gummies and infused prerolls as singles, two-packs, and five-packs. Add their actual generated/rendered files to this index once created. Do not invent dosage, net weight, hardware geometry, or release status.

## Data contract

```json
{
  "version": 1,
  "generatedAt": "2026-12-05T00:00:00+00:00",
  "assets": [{
    "id": "pbl-new-hero-aio",
    "title": "Pablo glass-and-ceramic hero",
    "kind": "Composition",
    "line": "Live Resin",
    "format": "AIO",
    "flavor": "",
    "src": "assets/images/example.webp",
    "source": {
      "label": "Indexed source + reference-based derivative",
      "url": "https://example.com/the-exact-source",
      "path": "source/path/or/index-record",
      "revision": "source revision if known"
    },
    "status": "new concept",
    "notes": "Describe actual source inputs and what still needs review.",
    "width": 1536,
    "height": 1024,
    "bytes": 100000,
    "sha256": "sha256-of-the-delivered-file"
  }]
}
```

The fields through `notes` are required by the builder's validator. `width`, `height`, `bytes`, `sha256`, and `poster` are optional. `source` may also be a plain URL string for compatibility, but the structured form preserves provenance more clearly.

Use **existing reference**, **new concept**, **hardware reference**, **legacy reference**, or **source artwork** as appropriate. These statuses describe provenance/review stage, never approval or availability. The UI generates filters directly from the manifest. A new format or status does not need a code change.

## Build / validate

```sh
python3 tools/build_asset_catalog.py
python3 tools/build_asset_catalog.py --check
node --check assets/catalog.js
```

The builder hashes and reads image dimensions; it does not alter images. It indexes a deliberate seed set and preserves any additional records already in `catalog.json`. New records are placed ahead of the historical seed set so the latest work is immediately visible. Avoid reusing a seed ID for a derivative; each image version needs a distinct ID and source record.

Do not run any of the older asset generators to make or modify catalog imagery. They have unrelated historical assumptions. This index is independent of those scripts.

## Source decisions

- Existing NY render source revision: `18c68ce80a8dede673b9c817d10ccdb488a8ea06`.
- The selected visible pack artwork says **Sundae Grapes** in several images. The repo also contains **Sunday Grape** and **Sunday Grapes** names. The catalog records the image title without claiming to resolve the product naming decision.
- Pineapple Marker AIO is kept visible as a reference with the historical render-quality note attached.
- Legacy Nectar images are marked `legacy reference` and grouped under `Archive`.
- The source folder contains operational materials. The catalog indexes only selected visual assets; it does not enumerate operational notes, financial files, source code, or credentials.

## Interaction / accessibility

Search matches names, flavors, formats and notes. Collection, type and stage filters combine with the search and persist in the URL. The asset inspector uses a native modal dialog; Escape closes it and focus returns to the trigger. Motion assets play only on user action in the inspector. Cards are keyboard reachable. Media is lazy loaded and never animates automatically.

The catalog is a review utility and sets `noindex,nofollow`. This is indexing advice, not access protection.
