# Pablo polish preview — December 5, 2026

## Review scope

A reversible feature branch of the existing static site. Production remains on GitHub Pages (`gh-pages`); this branch does not change the production domain or DNS.

The user clarified the product hierarchy: **premium Live Resin** and **Flavors**, with original flavor profiles, a kiss of live resin, and a lower price point. The pages now reflect that distinction.

## Source-first art direction

The first generated hardware/carton, gummy, and preroll renders were rejected during review: incorrect relative size, substituted packaging type, incomplete labels, and blue-background scenes. Those files are excluded from this branch and deployment.

The replacement hero is a transparent pouch visualization derived from the original March 24, 2026 NY vendor proof. The exact original front panel is retained separately, with original outlined letterforms and complete copy. It is an authentic earlier proof; the final production revision has not been established. The visualization remains a review asset, not new approved production artwork.

The live site uses the established Bebas Neue interface type and Space Grotesk body type. Packaging artwork keeps its own source letterforms. The missing Cubano Sharp font is not silently substituted in new packaging.

New gummies and infused prerolls are represented as product-format directions in the preview. Singles, two-packs, and five-packs are included. Their finished packaging renders remain pending real label layouts and measured package construction. No invented dose, weight, price, availability, or retailer list is added.

## Changes

- A white hero stage with a transparent source-based product asset, blue typography, and a short 4.8-second opening.
- Replay, pause/resume, persistent motion preference, `?opening=off`, and reduced-motion support. The opening never blocks navigation.
- Seven explicit flavor choices plus all-in-one/510 format choice. Selection stays put and can be shared in URL parameters.
- Sour Diesel and Runtz Live Resin format selection.
- Shared, accessible navigation, footer, age dialog, and page templates. Age confirmation persists across the current browser session.
- Source-indexed asset studio with search, filters, dimensions, checksums, provenance, source status, and downloads.
- Public deployment output whitelisted to page files, web assets, and brand fonts. Operational documents, raw proof PDFs, sources, and tools stay out of the hosted build.

## Local commands

- `python tools/render_site.py` rebuilds the ten static site pages.
- `python tools/build_asset_catalog.py` indexes the catalog and retains added non-seed entries.
- `npm run check` checks public references and catalog integrity.
- `npm run build` writes the preview to `dist/`.

## Deployment controls

`vercel.json`, page metadata, and generated `robots.txt` all mark this review build as noindex. These preview settings must be deliberately changed before a future production promotion. Preview analytics are disabled to avoid polluting production traffic data.

The homepage opening can be removed independently of the layout by setting the `opening=off` query parameter, using its control, or removing the opening attributes/styles. The branch can also be discarded without affecting the production branch.
