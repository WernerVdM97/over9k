import assert from "node:assert/strict";
import { test } from "node:test";
import { visibleWidth } from "@earendil-works/pi-tui";
import { Bar, type Data } from "../lib/bar.ts";
import { parseConfig } from "../lib/config.ts";
import { parsePalette } from "../lib/palette.ts";
import { data, draw, strip, text } from "./helpers.ts";

const git = { branch: "feature/a-very-long-branch-name-for-width-testing", staged: 1, modified: 2, untracked: 3, conflicts: 7, ahead: 4, behind: 5, stashes: 6 };
const loaded: Partial<Data> = {
  git,
  cwd: "/home/ann/code/\u65E5\u672C\u8A9E-project",
  sessionName: "a session with quite a long name \u{1F525}",
  effort: "xhigh",
  model: "anthropic/claude-opus-5.2",
  env: { HOME: "/home/ann" },
  statuses: new Map([["pi-lens-lsp", "LSP Active: a, b"], ["todo", "\u{1F4DD} three left"]]),
};

test("every row is exactly as wide as the terminal, at every width", () => {
  for (const conf of ["", "wrap=shed", "wrap=truncate", "icons=plain", "left=", "right="]) {
    for (let width = 1; width <= 220; width++) {
      for (const row of draw(loaded, conf, width)) assert.equal(visibleWidth(row), width, `${conf} at ${width}: ${strip(row)}`);
    }
  }
});

test("below narrow_cols the right group gets its own row", () => {
  assert.equal(draw({}, "", 80).length, 1);
  assert.equal(draw({}, "", 79).length, 2);
  assert.equal(draw({}, "narrow_cols=100", 99).length, 2);
  assert.equal(draw({}, "wrap=shed", 60).length, 1);
});

test("model and context never drop, and the cheapest tiles go first", () => {
  const at = (width: number) => text({ ...loaded, cwd: "/home/ann", git: null, sessionName: "" }, "wrap=shed\nicons=plain", width).join("");
  const order = ["todo", "lsp", "97%", "438k", "0.42 USD", "3.10 USD"];
  let gone = 0;
  for (let width = 200; width > 30; width--) {
    const row = at(width);
    assert.match(row, /48%.*opus-5\.2/);
    while (gone < order.length && !row.includes(order[gone]!)) gone++;
    for (const later of order.slice(gone)) assert.ok(row.includes(later), `${later} left before its turn at ${width}`);
  }
  assert.equal(gone, order.length);
});

test("the left shortens its names before it drops a tile", () => {
  const [left] = text({ ...loaded, sessionName: "" }, "", 62);
  assert.match(left!, /feature\/a-v.*\u2026/);
  assert.match(left!, /\u2026\/\u65E5\u672C\u8A9E-proj/);
});

test("plain icons come by themselves at phone width", () => {
  assert.ok(text({}, "", 62).join("").includes("\u25A4 48%"));
  assert.ok(text({}, "", 63).join("").includes("\u{F01BC} 48%"));
  assert.ok(text({}, "icons=nerd", 40).join("").includes("\u{F01BC} 48%"));
});

test("two plain tiles share one space, a fill keeps its padding", () => {
  const bar = new Bar(parseConfig(""), parsePalette(""), data(), 100);
  bar.tile(1, "left", "red", "", "a");
  bar.tile(1, "left", "red", "", "b");
  bar.tileFill(1, "left", "red", "c");
  bar.tile(1, "left", "red", "", "d");
  assert.equal(strip(bar.rows(100)[0]!).trimEnd(), " a b  c  d");
});

test("the bar colour: on_accent or the config's", () => {
  const bg = (conf: string, palette: string) => new Bar(parseConfig(conf), parsePalette(palette), data(), 100).BG;
  assert.equal(bg("", ""), "\x1b[48;2;17;17;27m");
  assert.equal(bg("", "on_accent=#010203"), "\x1b[48;2;1;2;3m");
  assert.equal(bg("color_bar=#010203", "on_accent=#040506"), "\x1b[48;2;1;2;3m");
  assert.equal(bg("color_bar=bg_sunk", "bg_sunk=#040506"), "\x1b[48;2;4;5;6m");
});
