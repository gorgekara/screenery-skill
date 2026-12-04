# Screenery Skill & CLI

Agent skill and zero-dependency CLI for [Screenery](https://screeneryui.com): 1,193 finished UI templates across 30 categories in 1,193 distinct visual worlds, written in plain HTML, CSS and JavaScript with zero build step.

## Install the agent skill

```bash
npx skills add gorgekara/screenery-skill
```

Works with Claude Code, Codex, Cursor, Antigravity, OpenCode and Gemini CLI.

## Use the CLI

Run directly from GitHub with no install (Node 18+):

```bash
npx github:gorgekara/screenery-skill categories
npx github:gorgekara/screenery-skill search "minimal dashboard"
npx github:gorgekara/screenery-skill search --kind=saas --tone=dark --limit=10
npx github:gorgekara/screenery-skill info meridian
npx github:gorgekara/screenery-skill add meridian ./my-landing-page
```

`add <slug> [dir]` fetches `index.html`, `style.css`, `script.js` and all local WebP assets, and automatically removes the demo `shared/badge.js` script tag.

## Remote MCP server

Connect any MCP-compatible coding agent directly to `https://screeneryui.com/mcp` (Streamable HTTP) for live discovery, source fetching and submissions:

- `list_categories`, `search_templates`, `get_template`
- `get_submission_guidelines`, `validate_template`, `submit_template`, `check_submission_status`

## What the skill does

1. Picks the right visual world for the user's product or screen (via `/mcp`, `llms.txt`, or `skills/screenery/catalogue.md`).
2. Downloads the complete badge-free template archive from `https://screeneryui.com/dl/<slug>.zip` (or fetches individual files from `https://screeneryui.com/templates/<slug>/`).
3. Adapts copy, tokens, and photos while keeping the layout, typography, interactive states, and accessibility intact.
4. Verifies the result at 1440, 768, and 390 pixels wide.

## Links

- Gallery: https://screeneryui.com
- Docs: https://screeneryui.com/docs
- Landing page playbook: https://screeneryui.com/landing-page-playbook
- Compact agent index: https://screeneryui.com/llms.txt
- Catalogue JSON: https://screeneryui.com/registry.json
- Search API: https://screeneryui.com/api/templates?q=swiss

## Licence

MIT. See [LICENSE](LICENSE).
