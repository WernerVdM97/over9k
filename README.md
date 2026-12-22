<div align="center">

<h1>🐉<br>over9k</h1>

**A pi statusline that reads your power level.**

What this session is, what it has spent, and what today has cost.<br>
The sibling of [nocap](https://github.com/WernerVdM97/nocap), for [pi](https://pi.dev).

<img alt="TypeScript, no build step" src="https://img.shields.io/badge/typescript-no%20build-89b4fa?style=flat-square&labelColor=1e1e2e">
<img alt="Runs on macOS and Linux" src="https://img.shields.io/badge/runs%20on-macOS%20%C2%B7%20Linux-cba6f7?style=flat-square&labelColor=1e1e2e">
<a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-fab387?style=flat-square&labelColor=1e1e2e"></a>

<img src="docs/assets/hero.png" alt="Six over9k statuslines: a new session, a busy one, a warm cache with its countdown, a nearly full context, a cold cache, and the two-row layout of a narrow terminal" width="100%">

<sub>On the right: language servers, context, model and thinking level, cache hits, tokens up and down, this session's cost, today's cost.</sub>

</div>

## Install

```sh
curl -fsSL https://raw.githubusercontent.com/WernerVdM97/over9k/main/install.sh | bash
pi install ~/.local/share/over9k/current
```

Or let pi fetch it: `pi install git:github.com/WernerVdM97/over9k`. Updating, removing and the dev channel: [docs/install.md](docs/install.md).

In pi, `/over9k` turns the bar off and on, and `/over9k doctor` lists what it reads.

## Make it yours

`~/.config/over9k/over9k.conf` picks the tiles and their order:

```ini
left=dir git host
right=ctx model tokens cost daily
```

`host` is not built in. This makes it, in `~/.config/over9k/segments/host.ts`:

```ts
import { hostname } from "node:os";

export default (bar) => bar.tile(5, "left", "cyan", "", hostname());
```

## The costs are estimates

pi prices tokens from a table of list prices, and over9k adds up what pi wrote. A router that sends you to a dearer endpoint costs more than the bar says. Today's cost covers every session logged on this machine.

## Works with

| | |
| --- | --- |
| 🧢 [nocap](https://github.com/WernerVdM97/nocap) | the same bar for Claude Code |
| 🎨 [hue-maxxing](https://github.com/WernerVdM97/hue-maxxing) | one theme for all of it; `huemax set nord` and a running over9k follows |
| 💍 [tmux-onebar](https://github.com/WernerVdM97/tmux-onebar) | the tmux bar, in the same colours |

## Docs

| | |
| --- | --- |
| [Install](docs/install.md) | installer, pi package, update, uninstall |
| [Configuration](docs/configuration.md) | every key, wrapping, palette |
| [Segments](docs/segments.md) | the built-in tiles, and writing your own |

## Licence

[MIT](LICENSE)
