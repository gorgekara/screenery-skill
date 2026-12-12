# Screenery Skill & CLI

Find and copy [Screenery](https://screeneryui.com) templates, components, animations, website sections, SVG graphics and backgrounds. The CLI runs on Node 18+ without third-party dependencies. Examples use plain HTML, CSS and JavaScript.

## Install the agent skill

```bash
npx skills add gorgekara/screenery-skill
```

The skill includes a [template catalogue](skills/screenery/catalogue.md) and an [element index](skills/screenery/elements.md) for offline discovery. Agents can use the live MCP server or CLI to retrieve source code and adapt it to your project.

## Use the CLI

Run directly from GitHub. Search by keyword across the whole library, or use a collection ID to narrow the results.

```bash
npx github:gorgekara/screenery-skill categories
npx github:gorgekara/screenery-skill search "sample tray" --kind=components
npx github:gorgekara/screenery-skill search scroll --kind=animations
npx github:gorgekara/screenery-skill info sample-tray
npx github:gorgekara/screenery-skill add sample-tray
```

Open `sample-tray/index.html` to try the component. Paste `sample-tray/snippet.html` into a page, keeping the script immediately after the markup. Graphics also include a standalone `<slug>.svg`. The optional second argument to `add` sets the destination folder. Use a fresh folder for each element to avoid filename conflicts.

| Goal | Option |
| --- | --- |
| Find any reusable element | `--kind=elements` |
| Search one collection | `--kind=components`, `animations`, `sections`, `graphics` or `backgrounds` |
| Find a complete template | `--kind=templates` or a category such as `--kind=saas` |
| Filter templates by tone | `--tone=light`, `--tone=dark` or `--tone=vibrant` |
| Limit search output | `--limit=10` |

For names such as `accordion` and `typewriter`, `info` and `add` default to the template. Pass the element collection to select its namesake. Use `--stdout` for a raw element snippet without writing any files.

```bash
npx github:gorgekara/screenery-skill info accordion --kind=components
npx github:gorgekara/screenery-skill add accordion --kind=components --stdout
npx github:gorgekara/screenery-skill add pizza-party ./menu --kind=sections
npx github:gorgekara/screenery-skill add optic-orbit-svg --kind=graphics
```

### Full templates

```bash
npx github:gorgekara/screenery-skill search --kind=saas --tone=dark --limit=10
npx github:gorgekara/screenery-skill info meridian
npx github:gorgekara/screenery-skill add meridian ./my-landing-page
```

A template includes `index.html`, `style.css`, `script.js` and its local assets. The CLI removes the gallery badge. Set `SCREENERY_URL` to use a local Screenery mirror for discovery.

## Remote MCP server

Connect an MCP client to `https://screeneryui.com/mcp` over Streamable HTTP.

- For elements, call `search_elements` with `{"kind":"components","q":"sample tray"}`, then `get_element` with `{"slug":"sample-tray"}`. The response includes `url` and `source`.
- For complete pages, use `list_categories`, `search_templates`, `get_template` or `get_random_template`.

## Links

- [Library](https://screeneryui.com/elements/)
- [Documentation](https://screeneryui.com/docs#cli)
- [Agent index](https://screeneryui.com/llms.txt)
- [Template registry](https://screeneryui.com/registry.json)
- [Element index](https://screeneryui.com/assets/elements/index.json)

## Licence

MIT. See [LICENSE](LICENSE).
