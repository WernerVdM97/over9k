# Install

over9k needs pi, and a Nerd Font for its icons (`icons=plain` works without one). Git is optional: without it the git tile is absent. There is nothing to build: pi runs the TypeScript as it is.

## With the installer

```sh
curl -fsSL https://raw.githubusercontent.com/WernerVdM97/over9k/main/install.sh | bash
pi install ~/.local/share/over9k/current
```

The installer unpacks a release under `~/.local/share/over9k/<version>` and points `current` at it. It never edits pi's settings: the second line does that, once. To update, run the installer again and restart pi.

Options: `--ref REF` installs a branch or tag instead of the latest release, `--uninstall` removes everything the installer wrote (config in `~/.config/over9k` stays). Run `pi remove ~/.local/share/over9k/current` first.

For one session, or in a launcher that passes `--no-extensions`: `pi --extension ~/.local/share/over9k/current`.

## As a pi package

```sh
pi install git:github.com/WernerVdM97/over9k
```

`pi update --extensions` updates it and `pi remove` removes it. Use one way or the other, not both.

## Stable and dev

`main` is stable, and the installer's default is the latest release made from it. `dev` is the cutting edge and may break:

```sh
curl -fsSL https://raw.githubusercontent.com/WernerVdM97/over9k/dev/install.sh | bash -s -- --ref dev
```

## Another footer

pi has one footer, and the last extension to set it wins. Remove any other statusline extension.
