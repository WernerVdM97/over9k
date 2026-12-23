// over9k: a statusline for pi. This file turns pi's events into the data the segments draw.
import { join } from "node:path";
import { type ExtensionAPI, type ExtensionContext, getAgentDir, type ReadonlyFooterDataProvider } from "@earendil-works/pi-coding-agent";
import { type Component, truncateToWidth } from "@earendil-works/pi-tui";
import { Bar, type Data, type Git } from "../lib/bar.ts";
import { configDir, configFile, dataDir } from "../lib/config.ts";
import { readGit } from "../lib/git.ts";
import { Segments } from "../lib/segments.ts";
import { Settings } from "../lib/settings.ts";
import { type Entry, prompt, sessionTotals, SpendLog, startOfDay, type Usage } from "../lib/usage.ts";

const TICK_MS = 60_000; // other sessions' spend, git changes from outside, the cache countdown
const GIT_MS = 2000; // at most one git read per this
const STREAM_MS = 250;

// Names from outside go to the terminal: no control characters.
const clean = (text: string | undefined) => (text ?? "").replace(/[\x00-\x1f\x7f-\x9f]/g, " ").trim();

class Footer implements Component {
  private pi: ExtensionAPI;
  private ctx: ExtensionContext;
  private segments: Segments;
  private statuses: ReadonlyFooterDataProvider;
  private redraw: () => void;
  private settings = new Settings(process.env);
  private spend = new SpendLog();
  private scanning = false;
  private others: number | undefined;
  private totals = sessionTotals([], 0);
  private since = 0;
  private ctxPct: number | null = null;
  private live: { at: number; usage: Usage } | undefined;
  private drawnAt = 0;
  private git: Git | null = null;
  private gitAt = 0;
  private gitTimer: NodeJS.Timeout | undefined;
  private timer: NodeJS.Timeout;
  private unwatch: () => void;
  private last: string[] = [];
  private gone = false;

  constructor(pi: ExtensionAPI, ctx: ExtensionContext, segments: Segments, statuses: ReadonlyFooterDataProvider, redraw: () => void) {
    this.pi = pi;
    this.ctx = ctx;
    this.segments = segments;
    this.statuses = statuses;
    this.redraw = () => !this.gone && redraw();
    this.unwatch = statuses.onBranchChange(() => this.readGit());
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.timer.unref();
    this.tick();
  }

  dispose(): void {
    this.gone = true;
    clearInterval(this.timer);
    clearTimeout(this.gitTimer);
    this.unwatch();
  }

  invalidate(): void {}

  tick(): void {
    this.recount();
    this.readGit();
    void this.scan();
  }

  /** The session's totals. pi saves a message only after its message_end, hence `live`. */
  recount(): void {
    if (this.gone) return;
    this.since = startOfDay(Date.now(), this.settings.config.day);
    this.totals = sessionTotals(this.ctx.sessionManager.getEntries() as Iterable<Entry>, this.since);
    if (this.live?.at === this.totals.lastAnswer) this.live = undefined;
    this.others = this.others === undefined ? undefined : this.spend.total(this.since, this.totals.keys);
    this.ctxPct = this.ctx.getContextUsage()?.percent ?? null;
    if (!this.totals.answered) this.ctxPct = null;
    this.redraw();
  }

  streaming(at: number, usage: Usage | undefined): void {
    if (!usage) return;
    this.live = { at, usage };
    if (Date.now() - this.drawnAt > STREAM_MS) this.redraw();
  }

  settled(): void {
    // An aborted response may never be saved
    this.live = undefined;
    this.tick();
  }

  readGit(): void {
    if (this.gone || this.gitTimer) return;
    this.gitTimer = setTimeout(async () => {
      this.gitAt = Date.now();
      const git = await readGit(this.ctx.cwd).catch(() => null);
      this.gitTimer = undefined;
      this.git = git && { ...git, branch: clean(git.branch) };
      this.redraw();
    }, Math.max(0, this.gitAt + GIT_MS - Date.now()));
    this.gitTimer.unref();
  }

  private async scan(): Promise<void> {
    if (this.scanning) return;
    this.scanning = true;
    // The session's own folder too: --session-dir can put it elsewhere
    await this.spend.scan([join(getAgentDir(), "sessions"), this.ctx.sessionManager.getSessionDir()].filter(Boolean), this.since);
    this.scanning = false;
    this.others = this.spend.total(this.since, this.totals.keys);
    this.redraw();
  }

  private data(now: number): Data {
    const { ctx, totals, live } = this;
    // pi's placeholder until a model is picked
    const model = ctx.model?.provider === "unknown" ? undefined : ctx.model;
    const lifetime = model?.promptCache?.[process.env.PI_CACHE_RETENTION === "long" ? "long" : "short"];
    const running = live?.usage.cost.total ?? 0;
    return {
      env: process.env,
      now,
      cwd: clean(ctx.cwd),
      sessionId: ctx.sessionManager.getSessionId(),
      sessionName: clean(ctx.sessionManager.getSessionName()),
      git: this.git,
      provider: model?.provider ?? "",
      model: clean(model?.id),
      effort: model?.reasoning ? this.pi.getThinkingLevel() : "",
      ctxPct: this.ctxPct,
      answered: totals.answered,
      cached: totals.cached,
      cacheHit: totals.cacheHit,
      cacheExp: lifetime && totals.cacheAt ? totals.cacheAt + lifetime * 1000 : undefined,
      tokIn: totals.tokIn + (live ? prompt(live.usage) : 0),
      tokOut: totals.tokOut + (live?.usage.output ?? 0),
      cost: totals.cost + running,
      daily: this.others === undefined ? undefined : this.others + totals.today + running,
      statuses: this.statuses.getExtensionStatuses(),
    };
  }

  render(width: number): string[] {
    try {
      const now = Date.now();
      this.drawnAt = now;
      this.settings.refresh(now);
      const { config, palette } = this.settings;
      const bar = new Bar(config, palette, this.data(now), width);
      this.segments.draw(bar, config);
      this.last = bar.rows(width);
    } catch {
      // An error here would end the session. pi also makes ctx throw once its session is replaced.
      this.last = this.last.map((row) => truncateToWidth(row, width, ""));
    }
    return this.last;
  }

  doctor(): string {
    const { config, palette } = this.settings;
    const rows = [
      `config    ${this.settings.found ? configFile(process.env) : `none at ${configFile(process.env)}, using the defaults`}`,
      `palette   ${palette.source}`,
      `segments  ${[...config.left, ...config.right].join(" ")}`,
      `added     ${this.segments.extra.join(" ") || "none"}`,
    ];
    if (config.unknown.length) rows.push(`unknown   ${config.unknown.join(" ")} in the config`);
    if (palette.unknown.length) rows.push(`unknown   ${palette.unknown.join(" ")} in the palette`);
    if (palette.problem) rows.push(`skipped   ${palette.problem}`);
    for (const [where, why] of this.segments.problems) rows.push(`skipped   ${where}: ${why}`);
    return rows.join("\n");
  }
}

export default function (pi: ExtensionAPI): void {
  let footer: Footer | undefined;
  const segments = new Segments();
  const loaded = segments.load([join(dataDir(process.env), "segments"), join(configDir(process.env), "segments")]);

  function show(ctx: ExtensionContext): void {
    ctx.ui.setFooter((tui, _theme, statuses) => {
      const mine = new Footer(pi, ctx, segments, statuses, () => tui.requestRender());
      footer = mine;
      void loaded.then(() => mine.recount());
      return mine;
    });
  }

  pi.registerCommand("over9k", {
    description: "Turn the over9k footer on or off; `doctor` lists what it reads",
    handler: async (args, ctx) => {
      if (args.trim() === "doctor") {
        ctx.ui.notify(footer?.doctor() ?? "the over9k footer is off", "info");
      } else if (footer) {
        footer = undefined;
        ctx.ui.setFooter(undefined);
      } else {
        show(ctx);
      }
    },
  });

  pi.on("session_start", (_event, ctx) => {
    if (ctx.hasUI) show(ctx);
  });
  pi.on("session_shutdown", () => {
    footer?.dispose();
    footer = undefined;
  });

  pi.on("message_update", (event) => {
    if (event.message.role === "assistant") footer?.streaming(event.message.timestamp, event.message.usage);
  });
  pi.on("message_end", (event) => {
    if (event.message.role === "assistant") footer?.streaming(event.message.timestamp, event.message.usage);
    setTimeout(() => footer?.recount(), 0);
  });
  pi.on("tool_execution_end", () => footer?.readGit());
  pi.on("turn_end", () => footer?.recount());
  pi.on("agent_settled", () => footer?.settled());
  pi.on("session_compact", () => footer?.recount());
  pi.on("session_tree", () => footer?.recount());
  pi.on("model_select", () => footer?.recount());
  pi.on("thinking_level_select", () => footer?.recount());
}
