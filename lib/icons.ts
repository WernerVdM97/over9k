// Written as escapes. `plain` is for terminals without a Nerd Font, or ones that draw its glyphs
// two cells wide: ordinary one-cell characters, and "" where the segment shows a word instead.
export const nerd = {
  folder: "\u{F024B}", // md-folder
  branch: "\uF126", // fa-code_fork
  behind: "\uF01A", // fa-circle_down
  ahead: "\uF0EE", // fa-cloud_upload
  stash: "\uF51E", // oct-stack
  conflict: "\uF071", // fa-exclamation_triangle
  staged: "\uF055", // fa-plus_circle
  modified: "\uF06A", // fa-exclamation_circle
  untracked: "\uF059", // fa-question_circle
  ctx: "\u{F01BC}", // md-database
  sent: "\u{F0737}", // md-arrow_up_bold
  recv: "\u{F072E}", // md-arrow_down_bold
  cache: "\u{F140B}", // md-lightning_bolt
  cold: "\u{F0717}", // md-snowflake
  day: "\u{F00F6}", // md-calendar_today
  lens: "\u{F0349}", // md-magnify
  model: "\u{F0BC9}", // md-space_invaders
  anthropic: "\u{F06C4}", // md-asterisk
  deepseek: "\u{F18B4}", // md-dolphin: the font has no whale
  google: "\u{F0AE2}", // md-star_four_points
  moonshot: "\uF186", // fa-moon_o
  openai: "\uF0E6", // fa-comments_o
  xai: "\u{F0B05}", // md-alpha_x
};

export type Icons = typeof nerd;

export const plain: Icons = {
  folder: "\u25A3",
  branch: "\u2387",
  behind: "\u2193",
  ahead: "\u2191",
  stash: "\u2261",
  conflict: "~",
  staged: "+",
  modified: "!",
  untracked: "?",
  ctx: "\u25A4",
  sent: "\u25B2",
  recv: "\u25BC",
  cache: "\u03DF",
  cold: "*",
  day: "\u25A6",
  lens: "",
  model: "\u25C9",
  anthropic: "*",
  deepseek: "\u03B4",
  google: "+",
  moonshot: "(",
  openai: "\u0398",
  xai: "x",
};
