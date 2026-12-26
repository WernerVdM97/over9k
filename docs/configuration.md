# Configuration

over9k reads `~/.config/over9k/over9k.conf` (`$XDG_CONFIG_HOME/over9k/over9k.conf`), or the file named by `OVER9K_CONFIG`. With no file it uses the defaults below. A change shows on the next redraw.

The format is nocap's. The file is parsed, never run. One `KEY=value` per line. `#` starts a comment only at the start of a line. Keys are case-insensitive, the last duplicate wins, and a value that does not fit its key falls back to the default. `/over9k doctor` lists unknown keys.

## Keys

| Key | Values | Default | Meaning |
| --- | --- | --- | --- |
| `left` | segment names | `dir session git` | segments on the left, in order |
| `right` | segment names | `lens status ctx model cache tokens cost daily` | segments on the right, in order |
| `wrap` | `stack`, `shed`, `truncate` | `stack` | what a narrow terminal does, see below |
| `narrow_cols` | number | `80` | below this width `wrap=stack` uses two rows |
| `icons` | `auto`, `nerd`, `plain` | `auto` | Nerd Font glyphs, or ordinary characters; `auto` is plain below 63 columns, the width of a phone client |
| `day` | `local`, `utc` | `local` | when `daily` starts again: midnight here, or 00:00 UTC, when OpenRouter's daily budget resets |
| `palette` | path | huemax's current theme | palette file, see below; `OVER9K_PALETTE` wins |
| `anchor_files` | file names | `.git .ruby-version .shorten_folder_marker package.json` | a directory holding one of these is never shortened |
| `color_bar` | colour | `on_accent` | the bar's background, and the text on filled blocks |
| `color_dir_short` | colour | `fg_mute` | the shortened part of a directory |
| `color_git_clean` | colour | `ok` | branch name and commits behind |
| `color_git_conflict` | colour | `error` | files with a merge conflict |
| `color_git_staged` | colour | `ok` | staged files |
| `color_git_modified` | colour | `warn` | edited files: changed in the work tree, type changes and `git add -N` included |
| `color_git_untracked` | colour | `info` | untracked files |
| `color_git_ahead` | colour | `orange` | commits ahead |
| `color_git_stash` | colour | `blue` | stashes |

Listing `left` or `right` takes exactly what you list. With neither key set, segments from the user and provider folders also run, after the bundled ones ([segments.md](segments.md)).

A colour is a hue name (`red`, `coral`, `orange`, `amber`, `yellow`, `lime`, `green`, `teal`, `cyan`, `sky`, `blue`, `indigo`, `purple`, `magenta`, `pink`, `rose`), a role name (`bg_sunk`, `bg`, `surface_1` to `surface_3`, `border`, `fg`, `fg_dim`, `fg_mute`, `fg_faint`, `on_accent`, `accent`, `ok`, `warn`, `error`, `info`, `muted`) or `#rrggbb`.

## Wrapping

- `stack`: below `narrow_cols` the left group gets a row and the right group the row below it. The right group sheds its lowest ranks until it fits. A left group that is still too wide shortens its names with `…`, and only then sheds by rank ([segments.md](segments.md)).
- `shed`: always one row; the right group sheds its lowest ranks until it fits beside the left group.
- `truncate`: always one row, nothing is dropped, and the end is cut off.

With `stack` and `shed`, model and context never drop.

## Palette

Without a `palette` key or `OVER9K_PALETTE`, over9k reads the current [huemax](https://github.com/WernerVdM97/hue-maxxing) theme, `${XDG_STATE_HOME:-~/.local/state}/huemax/current/palette.env`, and `huemax set <name>` recolours a running bar on its next redraw. Without huemax it uses Catppuccin Mocha. A palette file holds `name=#rrggbb` lines (also `name = "#rrggbb"`) and `#` comments. It takes the hue and role names above; `/over9k doctor` lists the ones it does not know. A missing name keeps its Catppuccin Mocha value, but a role follows its hue when the file has that: `accent` is `orange`, `ok` `green`, `warn` `yellow`, `error` `red`, `info` `cyan`, `muted` `fg_mute` and `on_accent` `bg_sunk`.

Palettes with other names, such as Catppuccin's (`mauve`, `surface0`), Omarchy's or base16, are [huemax's to translate](https://github.com/WernerVdM97/hue-maxxing/blob/main/docs/themes.md#palettes-from-elsewhere): save the file as `~/.config/huemax/themes/<name>/colors.toml` (`base16.yaml` for a base16 scheme), run `huemax set <name>` and remove `palette`. over9k used to read Catppuccin's names itself, and a `bar` colour. It now leaves a file with both `base` and `text` alone and uses its own colours, and `/over9k doctor` says so. For the bar use `color_bar`.

## Environment

| Variable | Meaning |
| --- | --- |
| `OVER9K_CONFIG` | config file to use instead of the default path |
| `OVER9K_PALETTE` | palette file; wins over the `palette` key |
| `PI_CACHE_RETENTION` | pi's own; `long` makes the cache countdown use the long lifetime |
