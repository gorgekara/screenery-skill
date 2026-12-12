// Match Screenery's HTML and SVG downloads without evaluating the example.
export function previewDocument(name, source) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</title>
<style>html,body{height:100%;margin:0}body{scrollbar-width:thin}</style>
</head>
<body>
${source}
</body>
</html>`;
}

export function standaloneSvg(source) {
  const svg = source.match(/<svg [\s\S]*?<\/svg>/)?.[0];
  if (!svg) throw new Error('This graphic has no SVG markup.');
  const tokens = new Map([...source.matchAll(/--(\w+): (#[a-f\d]{6});/gi)].map(([, key, value]) => [key, value]));
  return svg
    .replaceAll(/var\(--(\w+)\)/g, (_, key) => {
      if (!tokens.has(key)) throw new Error(`Missing SVG colour --${key}.`);
      return tokens.get(key);
    })
    .replaceAll('\n    ', '\n');
}
