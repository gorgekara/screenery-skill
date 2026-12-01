#!/usr/bin/env node
/* Screenery CLI: zero-dependency tool to search, inspect and add Screenery UI templates.
   Usage:
     screenery categories
     screenery search <query> [--kind=<id>] [--tone=<light|dark|vibrant>] [--limit=<n>]
     screenery info <slug>
     screenery add <slug> [destination-dir] */

import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

const SITE = (process.env.SCREENERY_URL || 'https://screeneryui.com').replace(/\/$/, '');

function usage() {
  console.log(`Screenery CLI (${SITE})

Usage:
  screenery categories
  screenery search [query] [--kind=<id>] [--tone=<light|dark|vibrant>] [--limit=<n>]
  screenery info <slug>
  screenery add <slug> [dir]

Examples:
  screenery search "minimal dashboard"
  screenery search --kind=saas --tone=dark --limit=15
  screenery info meridian
  screenery add meridian ./my-landing-page`);
}

function parseFlags(argv) {
  const flags = {};
  const pos = [];
  for (const arg of argv) {
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      if (eq > 0) flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      else flags[arg.slice(2)] = true;
    } else {
      pos.push(arg);
    }
  }
  return { flags, pos };
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return res.json();
}

async function cmdCategories() {
  const cat = await fetchJson(`${SITE}/assets/catalogue-slim.json`);
  const counts = {};
  for (const t of cat.templates) counts[t.kind] = (counts[t.kind] || 0) + 1;
  console.log(`Screenery categories (${cat.count} templates total):\n`);
  for (const k of cat.kinds) {
    const n = counts[k.id] || 0;
    console.log(`  ${k.id.padEnd(12)} ${String(n).padStart(4)}  ${k.label}`);
  }
}

async function cmdSearch(argv) {
  const { flags, pos } = parseFlags(argv);
  const query = pos.join(' ').trim().toLowerCase();
  const terms = query ? query.split(/\s+/).filter(Boolean) : [];
  const kind = String(flags.kind || 'all').toLowerCase();
  const tone = String(flags.tone || 'all').toLowerCase();
  const limit = Math.min(Math.max(Number(flags.limit) || 15, 1), 100);

  const cat = await fetchJson(`${SITE}/assets/catalogue-slim.json`);
  let items = cat.templates;
  if (kind !== 'all') items = items.filter((t) => t.kind === kind);
  if (tone !== 'all') items = items.filter((t) => t.tone === tone);

  if (terms.length) {
    const scored = [];
    for (const t of items) {
      const hay = `${t.slug} ${t.name} ${t.type} ${t.world} ${t.kind} ${t.tone} ${(t.fonts || []).join(' ')} ${(t.tech || []).join(' ')}`.toLowerCase();
      let score = 0;
      let ok = true;
      for (const term of terms) {
        if (!hay.includes(term)) { ok = false; break; }
        if (t.slug === term) score += 10;
        else if (t.name.toLowerCase().includes(term)) score += 6;
        else if (t.type.toLowerCase().includes(term)) score += 5;
        else score += 2;
      }
      if (ok) scored.push({ t, score });
    }
    scored.sort((a, b) => b.score - a.score);
    items = scored.map((s) => s.t);
  }

  console.log(`Found ${items.length} matching templates (showing ${Math.min(items.length, limit)}):\n`);
  for (const t of items.slice(0, limit)) {
    console.log(`  ${t.slug.padEnd(18)} ${t.name} (${t.type}) [${t.kind} · ${t.tone}]`);
    console.log(`  ${' '.repeat(18)} ${t.world}`);
    console.log(`  ${' '.repeat(18)} ${SITE}/view.html?t=${t.slug}\n`);
  }
}

async function cmdInfo(slug) {
  if (!slug) {
    console.error('Missing template slug. Example: screenery info meridian');
    process.exit(1);
  }
  const cat = await fetchJson(`${SITE}/assets/catalogue-slim.json`);
  const t = cat.templates.find((x) => x.slug === slug.toLowerCase());
  if (!t) {
    console.error(`Template "${slug}" not found. Try: screenery search ${slug}`);
    process.exit(1);
  }
  console.log(`${t.name} (${t.slug})`);
  console.log(`Type:      ${t.type} (${t.kind}, ${t.tone})`);
  console.log(`World:     ${t.world}`);
  console.log(`Fonts:     ${(t.fonts || []).join(', ')}`);
  console.log(`Palette:   ${(t.palette || []).join(', ')}`);
  console.log(`Tech:      ${(t.tech || []).join('; ')}`);
  console.log(`Preview:   ${SITE}/view.html?t=${t.slug}`);
  console.log(`Spec:      ${SITE}/t/${t.slug}/`);
  console.log(`Zip:       ${SITE}/dl/${t.slug}.zip`);
  console.log(`\nAdd it:    screenery add ${t.slug}`);
}

async function cmdAdd(slug, destArg) {
  if (!slug) {
    console.error('Missing template slug. Example: screenery add meridian ./my-site');
    process.exit(1);
  }
  const clean = slug.toLowerCase();
  const reg = await fetchJson(`${SITE}/registry.json`);
  const entry = (reg.templates || []).find((t) => t.slug === clean);
  if (!entry) {
    console.error(`Template "${clean}" not found in registry.json.`);
    process.exit(1);
  }

  const dest = resolve(process.cwd(), destArg || clean);
  if (existsSync(dest)) {
    console.log(`Writing into existing directory: ${dest}`);
  } else {
    mkdirSync(dest, { recursive: true });
  }

  const textFiles = [
    ['index.html', entry.files.html.url],
    ['style.css', entry.files.css.url],
    ['script.js', entry.files.js.url],
  ];

  for (const [name, url] of textFiles) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
    let content = await res.text();
    if (name === 'index.html') {
      content = content.replace(/\s*<script[^>]*shared\/badge\.js[^>]*><\/script>\s*/gi, '\n');
    }
    writeFileSync(join(dest, name), content, 'utf8');
  }

  const assets = entry.assets || [];
  for (const assetUrl of assets) {
    const marker = `/templates/${clean}/`;
    const idx = assetUrl.indexOf(marker);
    const rel = idx >= 0 ? assetUrl.slice(idx + marker.length) : `assets/${assetUrl.split('/').pop()}`;
    const targetPath = join(dest, rel);
    mkdirSync(dirname(targetPath), { recursive: true });
    const res = await fetch(assetUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${assetUrl}`);
    const buf = Buffer.from(await res.arrayBuffer());
    writeFileSync(targetPath, buf);
  }

  console.log(`Added "${entry.name}" (${clean}) to ${dest}`);
  console.log(`Files: index.html, style.css, script.js${assets.length ? ` + ${assets.length} asset(s)` : ''} (badge script removed)`);
  console.log(`Next:  cd ${destArg || clean} && python3 -m http.server 4173`);
}

const [, , cmd, ...rest] = process.argv;
try {
  if (!cmd || cmd === '-h' || cmd === '--help' || cmd === 'help') {
    usage();
  } else if (cmd === 'categories' || cmd === 'kinds') {
    await cmdCategories();
  } else if (cmd === 'search' || cmd === 'list') {
    await cmdSearch(rest);
  } else if (cmd === 'info') {
    await cmdInfo(rest[0]);
  } else if (cmd === 'add') {
    await cmdAdd(rest[0], rest[1]);
  } else {
    console.error(`Unknown command: ${cmd}\n`);
    usage();
    process.exit(1);
  }
} catch (err) {
  console.error(`Error: ${err.message || err}`);
  process.exit(1);
}
