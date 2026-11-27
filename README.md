# Screenery Skill

Agent skill for [Screenery](https://screeneryui.com): 88 finished UI templates in 88 distinct visual worlds, written in plain HTML, CSS and JavaScript with zero build step.

## Install

```bash
npx skills add gorgekara/screenery-skill
```

Works with Claude Code, Codex, Cursor, Antigravity, OpenCode and Gemini CLI.

## What the skill does

1. Reads `skills/screenery/catalogue.md` to pick the right visual world for the user's product or screen.
2. Downloads the complete badge-free template archive from `https://screeneryui.com/dl/<slug>.zip` (or fetches individual files from `https://screeneryui.com/templates/<slug>/`).
3. Adapts copy, tokens, and photos while keeping the layout, typography, interactive states, and accessibility intact.
4. Verifies the result at 1440, 768, and 390 pixels wide.

## Links

- Gallery: https://screeneryui.com
- Docs: https://screeneryui.com/docs
- Catalogue JSON: https://screeneryui.com/registry.json
- Full text index: https://screeneryui.com/llms-full.txt

## Licence

MIT. See [LICENSE](LICENSE).
