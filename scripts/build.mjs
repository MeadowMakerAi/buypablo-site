#!/usr/bin/env node
/** Build a public-only static preview. No framework or dependencies required. */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist');
const CHECK_ONLY = process.argv.includes('--check');
const PUBLIC_FILES = [
  'index.html', 'live-resin.html', 'flavors.html', 'experience.html',
  'contact-consumer.html', 'contact-wholesale.html', 'accessibility.html',
  'catalog.html', 'gummies.html', 'prerolls.html', 'collections.html',
  'styles.css', 'favicon.svg', 'apple-touch-icon.png',
  'assets/site.css', 'assets/site.js', 'assets/products.json',
  'assets/catalog.css', 'assets/catalog.js', 'assets/catalog.json',
];
const MEDIA_ROOTS = ['assets/images', 'assets/studio'];
const MEDIA_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif', '.svg', '.gif', '.mp4', '.webm', '.mp3', '.ogg', '.m4a']);
const FONT_EXTENSIONS = new Set(['.ttf', '.otf', '.woff', '.woff2']);
const REQUIRED_FILES = ['index.html', 'catalog.html', 'assets/catalog.css', 'assets/catalog.js', 'assets/catalog.json'];

async function exists(relative) {
  try {
    const stat = await fs.lstat(path.join(ROOT, relative));
    if (stat.isSymbolicLink()) throw new Error(`Public file must not be a symbolic link: ${relative}`);
    return stat.isFile();
  }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}

async function collectDirectory(relative, extensions, files) {
  let entries;
  try { entries = await fs.readdir(path.join(ROOT, relative), { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return; throw error; }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const child = path.posix.join(relative, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Public asset must not be a symbolic link: ${child}`);
    if (entry.isDirectory()) await collectDirectory(child, extensions, files);
    else if (entry.isFile() && extensions.has(path.extname(entry.name).toLowerCase())) files.add(child);
  }
}

function localTarget(value, from) {
  if (!value || value.startsWith('#') || value.startsWith('//')) return null;
  if (/^[a-z][a-z\d+.-]*:/i.test(value)) return null;
  const clean = decodeURIComponent(value.replace(/&amp;/g, '&').split(/[?#]/, 1)[0]);
  if (!clean) return null;
  let target = clean.startsWith('/') ? path.posix.normalize(clean.slice(1)) : path.posix.normalize(path.posix.join(path.posix.dirname(from), clean));
  if (target === '.') target = 'index.html';
  else if (target.endsWith('/')) target += 'index.html';
  if (target === '..' || target.startsWith('../')) throw new Error(`Local reference escapes the deployment: ${from} -> ${value}`);
  return target;
}

async function validatePublicFiles(files) {
  const errors = [];
  for (const required of REQUIRED_FILES) if (!files.has(required)) errors.push(`Required public file is missing: ${required}`);
  for (const file of [...files].filter(name => /\.(html|css)$/.test(name))) {
    const content = await fs.readFile(path.join(ROOT, file), 'utf8');
    const references = [];
    if (file.endsWith('.html')) {
      for (const match of content.matchAll(/\b(?:src|href|poster)\s*=\s*(["'])(.*?)\1/gi)) references.push(match[2]);
      for (const match of content.matchAll(/\bsrcset\s*=\s*(["'])(.*?)\1/gi)) {
        if (match[2].startsWith('data:')) continue;
        for (const candidate of match[2].split(',')) references.push(candidate.trim().split(/\s+/)[0]);
      }
    } else {
      for (const match of content.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)) references.push(match[2]);
    }
    for (const ref of references) {
      const target = localTarget(ref, file);
      if (target && !files.has(target)) errors.push(`Reference is absent from the public allowlist: ${file} -> ${ref}`);
    }
  }

  const catalogPath = 'assets/catalog.json';
  let assetCount = 0;
  if (files.has(catalogPath)) {
    const catalog = JSON.parse(await fs.readFile(path.join(ROOT, catalogPath), 'utf8'));
    if (!Array.isArray(catalog.assets)) errors.push('Asset catalog must contain an assets array.');
    const seen = new Set();
    for (const asset of catalog.assets || []) {
      assetCount++;
      if (!asset.id || seen.has(asset.id)) errors.push(`Missing or duplicate catalog ID: ${asset.id || '(empty)'}`);
      seen.add(asset.id);
      for (const key of ['title', 'kind', 'line', 'format', 'src', 'source', 'status']) if (!asset[key]) errors.push(`Catalog asset ${asset.id} has no ${key}.`);
      // Catalog paths are relative to catalog.html at the site root.
      const target = localTarget(asset.src, 'catalog.html');
      if (target && !files.has(target)) errors.push(`Catalog asset is absent from the deployment: ${asset.id} -> ${asset.src}`);
      if (asset.poster) {
        const poster = localTarget(asset.poster, 'catalog.html');
        if (poster && !files.has(poster)) errors.push(`Catalog poster is absent from the deployment: ${asset.id} -> ${asset.poster}`);
      }
      if (target && files.has(target) && asset.sha256) {
        const actual = createHash('sha256').update(await fs.readFile(path.join(ROOT, target))).digest('hex');
        if (actual !== asset.sha256) errors.push(`Catalog checksum does not match the delivered file: ${asset.id}`);
      }
    }
  }
  if (errors.length) throw new Error(`Public preview checks failed:\n${errors.map(error => `  - ${error}`).join('\n')}`);
  return assetCount;
}

async function main() {
  const files = new Set();
  for (const file of PUBLIC_FILES) if (await exists(file)) files.add(file);
  for (const dir of MEDIA_ROOTS) await collectDirectory(dir, MEDIA_EXTENSIONS, files);
  await collectDirectory('fonts/brand', FONT_EXTENSIONS, files);
  const assetCount = await validatePublicFiles(files);
  if (CHECK_ONLY) {
    console.log(`Verified ${files.size} public files and ${assetCount} catalog entries. All local HTML, CSS and catalog references resolve within the deployment.`);
    return;
  }
  await fs.rm(OUT, { recursive: true, force: true });
  await fs.mkdir(OUT, { recursive: true });
  let totalBytes = 0;
  for (const relative of [...files].sort()) {
    const destination = path.join(OUT, relative);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await fs.copyFile(path.join(ROOT, relative), destination);
    totalBytes += (await fs.stat(destination)).size;
  }
  await fs.writeFile(path.join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  console.log(`Built ${files.size} public files (${(totalBytes / 1048576).toFixed(1)} MB) to dist. Catalog: ${assetCount} verified entries. Preview robots.txt generated.`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
