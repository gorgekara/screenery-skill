#!/usr/bin/env node
/* Screenery CLI. Node 18+, no dependencies. */
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { previewDocument, standaloneSvg } from './export.mjs';

const SITE = (process.env.SCREENERY_URL || 'https://screeneryui.com').replace(/\/$/, '');
const collections = ['animations', 'components', 'sections', 'graphics', 'backgrounds'];

function usage() {
  console.log(`Screenery CLI (${SITE})

Usage:
  screenery categories
  screenery search [query] [--kind=<id>] [--tone=light|dark|vibrant] [--limit=<n>]
  screenery info <slug> [--kind=<id>]
  screenery add <slug> [dir] [--kind=<id>]
  screenery add <slug> --stdout [--kind=<collection>]

Search templates and elements together, or use --kind=templates, a template
category, --kind=elements, or one of ${collections.join(', ')}.
Tone applies to templates. When a slug is shared, the template wins unless
you specify an element kind. Use --stdout for just the element snippet.

Examples:
  screenery search "minimal dashboard"
  screenery search --kind=saas --tone=dark --limit=15
  screenery search "sample tray" --kind=components
  screenery search scroll --kind=animations
  screenery info sample-tray
  screenery add sample-tray
  screenery add accordion ./faq --kind=components
  screenery add meridian ./my-landing-page`);
}

function parseFlags(argv, allowed) {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      pos.push(arg);
      continue;
    }
    const [key, inline] = arg.slice(2).split(/=(.*)/s);
    if (!allowed.includes(key)) throw new Error(`Unknown option --${key}. See screenery --help.`);
    if (key === 'stdout') {
      if (inline !== undefined) throw new Error('Use --stdout without a value.');
      flags.stdout = true;
      continue;
    }
    const value = inline ?? argv[++i];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for --${key}.`);
    flags[key] = value.toLowerCase();
  }
  return { flags, pos };
}

async function fetchJson(path) {
  const url = SITE + path;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return res.json();
}

const templateIndex = () => fetchJson('/assets/catalogue-slim.json');
const elementIndex = () => fetchJson('/assets/elements/index.json');
const isElement = (item) => collections.includes(item.kind);
const preview = (item) => (isElement(item) ? `${SITE}/${item.kind}/${item.slug}/` : `${SITE}/view?t=${item.slug}`);
const addCommand = (item) => `screenery add ${item.slug}${isElement(item) ? ' --kind=' + item.kind : ''}`;

async function cmdCategories() {
  const [cat, elements] = await Promise.all([templateIndex(), elementIndex()]);
  const counts = new Map();
  for (const t of cat.templates) counts.set(t.kind, (counts.get(t.kind) || 0) + 1);
  console.log(`Screenery categories (${cat.templates.length} templates total):\n`);
  for (const k of cat.kinds) {
    console.log(`  ${k.id.padEnd(12)} ${String(counts.get(k.id) || 0).padStart(4)}  ${k.label}`);
  }
  console.log(`\nElement collections (${elements.length} elements total):\n`);
  for (const kind of collections) {
    const n = elements.filter((e) => e.kind === kind).length;
    console.log(`  ${kind.padEnd(12)} ${String(n).padStart(4)}  ${SITE}/${kind}/`);
  }
}

// Explicit filters only request the relevant index. Source bundles are fetched on add.
async function library({ kind = 'all', tone = 'all' }) {
  const onlyElements = kind === 'elements' || collections.includes(kind);
  const onlyTemplates = !onlyElements && (kind !== 'all' || tone !== 'all');
  if (onlyElements && tone !== 'all') throw new Error('--tone applies to templates only.');
  const [cat, elements] = await Promise.all([
    onlyElements ? null : templateIndex(),
    onlyTemplates ? [] : elementIndex(),
  ]);
  const templates = (cat?.templates || []).filter(
    (t) => (kind === 'all' || kind === 'templates' || t.kind === kind) && (tone === 'all' || t.tone === tone),
  );
  return templates.concat(elements.filter((e) => kind === 'all' || kind === 'elements' || e.kind === kind));
}

function score(item, terms) {
  const fields = isElement(item)
    ? [item.group, item.description, item.tech, item.template]
    : [item.type, item.world, item.tone, ...(item.fonts || []), ...(item.tech || [])];
  const text = [item.slug, item.kind, item.name, ...fields].join(' ').toLowerCase();
  const name = item.name.toLowerCase();
  const category = (item.group || item.type).toLowerCase();
  let points = 0;
  for (const term of terms) {
    if (!text.includes(term)) return -1;
    points += item.slug === term ? 10 : name.includes(term) ? 6 : category.includes(term) ? 5 : 2;
  }
  return points;
}

async function cmdSearch(argv) {
  const { flags, pos } = parseFlags(argv, ['kind', 'tone', 'limit']);
  const terms = pos.join(' ').toLowerCase().split(/\s+/).filter(Boolean);
  const limit = Math.min(Math.max(Math.trunc(Number(flags.limit)) || 15, 1), 100);
  const results = (await library(flags))
    .map((item) => ({ item, points: score(item, terms) }))
    .filter((result) => result.points >= 0)
    .sort((a, b) => b.points - a.points);
  const { kind = 'all', tone = 'all' } = flags;
  const label =
    kind === 'elements' || collections.includes(kind)
      ? 'element'
      : kind === 'all' && tone === 'all'
        ? 'item'
        : 'template';
  console.log(
    `Found ${results.length} matching ${label}${results.length === 1 ? '' : 's'} (showing ${Math.min(results.length, limit)}):\n`,
  );
  for (const { item } of results.slice(0, limit)) {
    console.log(
      `  ${item.slug.padEnd(18)} ${item.name} (${item.group || item.type}) [${item.kind} · ${item.tone || item.tech}]`,
    );
    console.log(`  ${' '.repeat(18)} ${isElement(item) ? item.description : item.world}`);
    console.log(`  ${' '.repeat(18)} ${preview(item)}\n`);
  }
}

async function findItem(slug, flags) {
  if (!slug || !/^[a-z0-9-]+$/i.test(slug)) throw new Error('Provide a valid slug. See screenery --help.');
  const items = (await library(flags)).filter((item) => item.slug === slug.toLowerCase());
  if (!items.length) {
    const where = flags.kind ? ` in ${flags.kind}` : '';
    throw new Error(`"${slug}" not found${where}. Try screenery search ${slug}.`);
  }
  // Existing unqualified template commands keep working for shared slugs.
  if (items.length > 1)
    console.error(`Using template "${items[0].slug}". For the element, use --kind=${items[1].kind}.`);
  return items[0];
}

function cmdInfo(t) {
  console.log(`${t.name} (${t.slug})`);
  if (isElement(t)) {
    console.log(`Type:      ${t.kind} / ${t.group}`);
    console.log(`Summary:   ${t.description}`);
    console.log(`Tech:      ${t.tech}`);
    console.log(`Preview:   ${preview(t)}`);
    console.log(`Template:  ${SITE}/t/${t.template}/`);
    console.log(`Files:     index.html, snippet.html${t.kind === 'graphics' ? ', ' + t.slug + '.svg' : ''}`);
  } else {
    console.log(`Type:      ${t.type} (${t.kind}, ${t.tone})`);
    console.log(`World:     ${t.world}`);
    console.log(`Fonts:     ${(t.fonts || []).join(', ')}`);
    console.log(`Palette:   ${(t.palette || []).join(', ')}`);
    console.log(`Tech:      ${(t.tech || []).join('; ')}`);
    console.log(`Preview:   ${preview(t)}`);
    console.log(`Spec:      ${SITE}/t/${t.slug}/`);
    console.log(`Zip:       ${SITE}/dl/${t.slug}.zip`);
  }
  console.log(`\nAdd it:    ${addCommand(t)}`);
}

async function addElement(item, destArg, stdout) {
  const { slug, kind, name } = item;
  const snippets = await fetchJson(`/assets/elements/${kind}.json`);
  const source = snippets[slug];
  if (typeof source !== 'string' || !source.trim()) throw new Error(`Missing source for ${kind}/${slug}.`);
  if (stdout) {
    process.stdout.write(source);
    return;
  }
  const files = [
    ['index.html', previewDocument(name, source)],
    ['snippet.html', source],
  ];
  if (kind === 'graphics') files.push([slug + '.svg', standaloneSvg(source)]);
  const dest = resolve(destArg || slug);
  for (const [file] of files) {
    if (existsSync(join(dest, file))) throw new Error(`${join(dest, file)} already exists. Choose another directory.`);
  }
  mkdirSync(dest, { recursive: true });
  for (const [file, content] of files) writeFileSync(join(dest, file), content, { flag: 'wx' });
  console.log(`Added "${name}" (${kind}/${slug}) to ${dest}`);
  console.log(`Files: ${files.map(([file]) => file).join(', ')}`);
  console.log('Open index.html to preview. Paste snippet.html into your page.');
}

async function addTemplate(clean, destArg) {
  const reg = await fetchJson('/registry.json');
  const entry = (reg.templates || []).find((t) => t.slug === clean);
  if (!entry) throw new Error(`Template "${clean}" not found in registry.json.`);

  const dest = resolve(process.cwd(), destArg || clean);
  if (existsSync(dest)) {
    if (existsSync(join(dest, 'snippet.html')))
      throw new Error(`${dest} contains an element. Choose another directory.`);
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
  console.log(
    `Files: index.html, style.css, script.js${assets.length ? ` + ${assets.length} asset(s)` : ''} (badge script removed)`,
  );
  console.log(`Next:  cd ${destArg || clean} && python3 -m http.server 4173`);
}

const [, , cmd, ...rest] = process.argv;
try {
  if (!cmd || ['-h', '--help', 'help'].includes(cmd)) {
    usage();
  } else if (cmd === 'categories' || cmd === 'kinds') {
    await cmdCategories();
  } else if (cmd === 'search' || cmd === 'list') {
    await cmdSearch(rest);
  } else if (cmd === 'info' || cmd === 'add') {
    const { flags, pos } = parseFlags(rest, cmd === 'add' ? ['kind', 'stdout'] : ['kind']);
    if (pos.length > (cmd === 'info' || flags.stdout ? 1 : 2))
      throw new Error('Unexpected argument. See screenery --help.');
    if (flags.stdout && !flags.kind) flags.kind = 'elements';
    const item = await findItem(pos[0], flags);
    if (cmd === 'info') cmdInfo(item);
    else if (isElement(item)) await addElement(item, pos[1], flags.stdout);
    else if (flags.stdout) throw new Error('--stdout requires an element. Try --kind=elements.');
    else await addTemplate(item.slug, pos[1]);
  } else {
    throw new Error(`Unknown command: ${cmd}. See screenery --help.`);
  }
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
}
