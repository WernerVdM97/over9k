#!/usr/bin/env bash
# over9k installer. Usage:
#   curl -fsSL https://raw.githubusercontent.com/WernerVdM97/over9k/main/install.sh | bash
# or download it, read it, run it. Options: --ref REF, --uninstall, --help.
# No sudo: everything goes under ~/.local. Runs on macOS bash 3.2 and bash 5. Needs tar.
# It never edits pi's settings: it prints the `pi install` line that adds over9k to them.
OWNER=WernerVdM97
REPO=over9k
# Overrides, for testing: OVER9K_TARBALL=<local .tar.gz>, OVER9K_URL_BASE, OVER9K_API_BASE.

main() {
  set -eu

  local url_base="${OVER9K_URL_BASE:-https://github.com/$OWNER/$REPO/archive}"
  local api_base="${OVER9K_API_BASE:-https://api.github.com/repos/$OWNER/$REPO}"
  local data="$HOME/.local/share/over9k"
  case "${XDG_DATA_HOME:-}" in /*) data="$XDG_DATA_HOME/over9k" ;; esac  # a relative one is invalid
  local ref="" uninstall=0

  while [ $# -gt 0 ]; do
    case "$1" in
      --ref) [ $# -ge 2 ] || die "--ref needs a branch or tag"; ref="$2"; shift 2 ;;
      --ref=*) ref="${1#--ref=}"; shift ;;
      --uninstall) uninstall=1; shift ;;
      -h|--help) usage; return 0 ;;
      *) usage >&2; die "unknown option: $1" ;;
    esac
  done

  if [ "$uninstall" = 1 ]; then
    do_uninstall "$data"
    return $?
  fi

  command -v tar >/dev/null 2>&1 || die "tar is required"
  local tmp stage="$data/.new.$$"
  tmp="$(mktemp -d "${TMPDIR:-/tmp}/over9k-install.XXXXXX")"
  # shellcheck disable=SC2064
  trap "rm -rf '$tmp' '$stage'" EXIT

  local tarball
  if [ -n "${OVER9K_TARBALL:-}" ]; then
    [ -f "$OVER9K_TARBALL" ] || die "OVER9K_TARBALL=$OVER9K_TARBALL is not a file"
    tarball="$OVER9K_TARBALL"
  else
    command -v curl >/dev/null 2>&1 || die "curl is required to download over9k"
    [ -n "$ref" ] || ref="$(latest_tag "$api_base")"
    say "downloading $OWNER/$REPO $ref"
    tarball="$tmp/src.tar.gz"
    curl -fsSL -o "$tarball" "$url_base/$ref.tar.gz" || die "could not download $url_base/$ref.tar.gz"
  fi

  mkdir -p "$tmp/x"
  tar -xzf "$tarball" -C "$tmp/x" --strip-components=1 || die "could not unpack $tarball"
  [ -f "$tmp/x/extensions/over9k.ts" ] && [ -f "$tmp/x/package.json" ] || die "$tarball does not look like an over9k release"

  local version="$ref"
  [ -n "$version" ] || version="$(sed -n 's/^  "version": "\([^"]*\)".*/\1/p' "$tmp/x/package.json")"
  version="$(printf '%s' "${version:-local}" | tr '/ ' '--')"
  # segments is where other tools put theirs
  case "$version" in current|segments|.*|-*) die "cannot install a version called $version" ;; esac

  mkdir -p "$data"
  mv "$tmp/x" "$stage" || die "could not write to $data"
  put_in_place "$stage" "$data" "$version"
  say "installed $data/$version"
  say "linked    $data/current -> $version"

  local d
  for d in "$data"/*; do
    if is_version "$d" && [ "$(basename "$d")" != "$version" ]; then rm -rf "$d"; fi
  done

  say "to show it in pi, run this once:  pi install $data/current"
  say "or for one session:  pi --extension $data/current"
}

usage() {
  cat <<'USAGE'
usage: install.sh [--ref REF] [--uninstall]

  --ref REF     install a branch or tag (default: the latest release tag)
  --uninstall   remove everything this installer wrote; your config stays

Installs under ~/.local/share/over9k and prints the `pi install` line that turns it on. It never
edits pi's settings itself.
USAGE
}

say() { printf 'over9k: %s\n' "$*"; }
warn() { printf 'over9k: warning: %s\n' "$*" >&2; }
die() { printf 'over9k: %s\n' "$*" >&2; exit 1; }

latest_tag() {
  local api="$1" body tag
  body="$(curl -fsSL "$api/releases/latest" 2>/dev/null || true)"
  tag="$(printf '%s' "$body" | sed -n 's/.*"tag_name": *"\([^"]*\)".*/\1/p' | head -n 1)"
  if [ -z "$tag" ]; then
    body="$(curl -fsSL "$api/tags?per_page=1" 2>/dev/null || true)"
    tag="$(printf '%s' "$body" | sed -n 's/.*"name": *"\([^"]*\)".*/\1/p' | head -n 1)"
  fi
  [ -n "$tag" ] || die "no release found; pass --ref main (or another branch or tag)"
  printf '%s\n' "$tag"
}

is_version() { [ -d "$1" ] && [ ! -L "$1" ] && [ -f "$1/extensions/over9k.ts" ]; }

# put_in_place STAGE DATA VERSION: only renames, so a run that fails or is interrupted leaves the
# version that worked
put_in_place() {
  local stage="$1" data="$2" version="$3" old="$2/.old.$$"
  trap '' INT TERM HUP
  if [ -d "$data/$version" ]; then mv "$data/$version" "$old"; fi
  if ! mv "$stage" "$data/$version"; then
    if [ -d "$old" ]; then mv "$old" "$data/$version"; fi
    die "could not write to $data"
  fi
  ln -sfn "$version" "$data/current"
  trap - INT TERM HUP
  rm -rf "${data:?}"/.old.* "${data:?}"/.new.*
}

do_uninstall() {
  local data="$1" d settings="${PI_CODING_AGENT_DIR:-$HOME/.pi/agent}/settings.json"
  if [ -f "$settings" ] && grep -q '/over9k/current"' "$settings"; then
    warn "$settings still loads over9k; run  pi remove $data/current"
  fi
  if [ -d "$data" ]; then
    for d in "$data"/*; do
      if is_version "$d"; then rm -rf "${d:?}"; fi
    done
    [ ! -L "$data/current" ] || rm -f "$data/current"
    rm -rf "${data:?}"/.old.* "${data:?}"/.new.*
    if rmdir "$data" 2>/dev/null; then
      say "removed   $data"
    else
      say "kept      $data (it still holds files that other tools put there)"
    fi
  else
    say "nothing to remove"
  fi
  say "kept your config: delete ~/.config/over9k yourself if you want it gone"
}

main "$@"
