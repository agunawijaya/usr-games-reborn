// Pied Type — the run around the game. The host tells the session when a run starts, after every
// turn and when it ends; the session keeps the counts (desk/run.mjs), checks a job's goal, and at
// the end writes everything down: the apprenticeship, the Daily Sheet, the high scores and
// replays, the day book, the specimen book, the packages and the Hall's result. A run that used
// the Override is written up in the day book, stamped, and kept out of everything else.

import { frameOf } from './engine/game.js';
import { makeReplay } from './engine/replay.js';
import { insertScore, parseTable } from './engine/scores.js';
import { JOBS, RANKS, emptyCareer, jobById, deliveredCount, totalMarks, isOpen, rankOf, nextJob, recordJob } from './desk/career.mjs';
import { dailySheet, dailyShareLine, localDateKey } from './desk/daily.mjs';
import { taskText, tasksMet } from './desk/quests.mjs';
import { startRun, noteTurn, noteHint, noteCheat, summarize } from './desk/run.mjs';
import { chronicleLines, addToLedger, emptyLedger } from './desk/chronicle.mjs';
import { PAGES, discover } from './desk/codex.mjs';
import { earnedPackages, cronStats, xpEvents } from './desk/packages.mjs';
import { loadSaved, save } from './desk/store.mjs';
import * as hall from './desk/hall.mjs';
import manifestPackages from './desk/package-titles.mjs';
import { AI_NAME } from './ui/panels.js';

const WEEKDAY_RULE = {
  classic: 'Classic sorts',
  coordinated: 'Coordinated sorts: they step round pie',
  hunter: 'Hunter-killer: one sort in brass takes two steps',
};

export class Session {
  constructor(host, settings) {
    this.host = host;
    this.settings = settings;
    this.career = loadSaved('career', emptyCareer);
    this.dailyRecord = loadSaved('daily', () => ({ days: {} }));
    this.ledger_ = loadSaved('ledger', emptyLedger);
    this.codex = new Set(loadSaved('codex', () => []));
    this.earned = new Set(loadSaved('packages', () => []));
    this.table = parseTable(JSON.stringify(loadSaved('scores', () => [])));
    this.tally = { runs: 0, formes: 0, wrecked: 0, bestChain: 0, teleports: 0, ...loadSaved('tally', () => ({})) };
    this.run = null;
    this.spec = null;
    this.lastRank = -1;
    this.prevFrame = null;
    // The book's first three pages (the forme, the sorts, you) are open from the first visit.
    this.remember(['forme', 'sorts', 'maple'].filter((id) => !this.codex.has(id)));
  }

  // ------------------------------------------------------------ starting

  jobSpec(id) {
    const index = JOBS.findIndex((j) => j.id === id);
    if (index < 0 || !isOpen(this.career, index)) return null;
    const job = JOBS[index];
    return { kind: 'career', name: `Job ${job.number} · ${job.name}`, job, options: { ...job.options }, tasks: job.tasks };
  }

  nextJobSpec() {
    const job = nextJob(this.career);
    return job ? this.jobSpec(job.id) : null;
  }

  dailySpec() {
    const key = localDateKey();
    const sheet = dailySheet(key);
    const counts = !this.dailyRecord.days[key];
    return {
      kind: 'daily',
      name: `Daily Sheet #${sheet.number} · ${sheet.name}`,
      sheet,
      counts,
      options: { ...sheet.options },
      tasks: sheet.tasks,
    };
  }

  begin(spec, game) {
    this.spec = spec;
    this.started = performance.now();
    this.lastRank = -1;
    this.run = startRun(
      { kind: spec.kind, name: spec.name, jobId: spec.job?.id, dailyKey: spec.sheet?.key, tasks: spec.tasks ?? [] },
      game,
    );
    this.prevFrame = frameOf(game);
  }

  /** What the Daily allows: no hints and no Override, so everyone sets the same bare sheet. */
  allows(what) {
    if (!this.spec) return true;
    if (this.spec.kind === 'daily') return false;
    return what === 'hints' || what === 'override';
  }

  // ------------------------------------------------------------ during the run

  turn(events, game, seen) {
    if (!this.run || this.writtenUp === this.run) return;
    if (events.some((e) => e.t === 'levelClear')) this.clearedFrom = { before: this.prevFrame, events };
    noteTurn(this.run, events, game, seen);
    if (this.spec.kind === 'career' && this.run.formesCleared >= this.spec.job.goal.formes) this.run.delivered = true;
    this.prevFrame = frameOf(game);
  }

  hinted() { if (this.run) noteHint(this.run); }

  cheated() { if (this.run) noteCheat(this.run); }

  /** A job reaches its goal the moment its last forme is clear. */
  get finished() { return Boolean(this.run?.delivered); }

  /** The forme as it stood when its last sort fell, for the delivery proof. */
  lastFormeFrame() {
    const c = this.clearedFrom;
    if (!c) return null;
    const f = c.before;
    const rob = c.events.find((e) => e.t === 'robots');
    const mv = c.events.find((e) => e.t === 'move' || e.t === 'teleport');
    const heaps = [...f.heaps];
    for (const crash of rob?.crashes ?? []) if (!heaps.some((h) => h.y === crash.y && h.x === crash.x)) heaps.push({ y: crash.y, x: crash.x, n: crash.members.length });
    return { ...f, my: mv ? { ...mv.to } : f.my, robots: [], heaps, phase: 'play', epitaph: null };
  }

  // ------------------------------------------------------------ the HUD

  label() { return this.spec?.name ?? ''; }

  kindWord() { return { career: 'job', daily: 'sheet', free: 'forme' }[this.spec?.kind] ?? 'run'; }

  leaveNote() {
    if (this.spec?.kind === 'career') return 'The job is not delivered and nothing is recorded; you can set it again any time.';
    if (this.spec?.kind === 'daily' && this.spec.counts) return 'This is today’s counted run: leaving ends it where it stands.';
    return 'The game ends here and is not scored, as a quit in the original was not.';
  }

  jobLine() {
    const s = this.spec;
    if (!s) return '';
    const goal = s.kind === 'career' ? `<span class="goal">deliver ${s.job.goal.formes} forme${s.job.goal.formes > 1 ? 's' : ''}</span>` : s.kind === 'daily' ? `<span class="goal">${s.counts ? 'one life, counted' : 'practice'}</span>` : '';
    return `<b>${escapeHtml(s.name)}</b>${goal}`;
  }

  goalLine(game) {
    const s = this.spec;
    if (!s || !this.run) return '';
    if (s.kind === 'career') return `${Math.min(this.run.formesCleared, s.job.goal.formes)} of ${s.job.goal.formes} delivered`;
    return '';
  }

  // ------------------------------------------------------------ the end

  /** A run left from the pause menu: a quit, as in the original. */
  abandon(game) {
    if (!this.run || this.writtenUp === this.run) return;
    this.run.quit = true;
    this.finish('quit', game, { silent: true });
  }

  finish(how, game, { silent = false } = {}) {
    const run = this.run;
    // run.ended is the counters' own stop (set at the death or quit itself); this is ours
    if (!run || this.writtenUp === run) return null;
    this.writtenUp = run;
    if (how === 'quit') run.quit = true;
    if (how === 'over' && !run.died) { run.died = true; run.deathAt = game.my ? { ...game.my } : null; }
    const summary = summarize(run, game);
    run.ended = true;
    const s = this.spec;
    const cheated = summary.cheated;
    const marks = tasksMet(s.tasks ?? [], summary);
    const seconds = Math.round((performance.now() - this.started) / 1000);
    const model = {
      kind: s.kind,
      kicker: s.name,
      title: '',
      line: '',
      score: summary.score,
      formes: summary.formesCleared,
      chain: summary.maxChain,
      turns: summary.turns,
      seed: game.opts.seed,
      cheated,
      tasks: (s.tasks ?? []).map((t, i) => ({ text: taskText(t), met: marks[i] })),
      promoted: false,
      rank: rankOf(this.career).name,
      rankPlace: -1,
      pages: [],
      packages: [],
      share: null,
      next: null,
      replay: null,
    };

    // titles and verdict
    if (how === 'delivered') {
      model.title = 'Delivered';
      model.line = `All ${s.job.goal.formes === 1 ? 'of the forme' : `${s.job.goal.formes} formes`} cleared in ${summary.turns} turns. The client signs the proof.`;
    } else if (how === 'over') {
      model.title = `Caught on forme ${summary.level}`;
      model.line = summary.formesCleared
        ? `${summary.formesCleared} forme${summary.formesCleared > 1 ? 's' : ''} cleared before a sort reached you. The press prints where you stood.`
        : 'A sort reached you before the forme was clear. The press prints where you stood.';
    } else {
      model.title = 'Left the forme';
      model.line = 'A quit game is not scored, as in the original.';
    }

    // the records, unless the Override was used or the run was quit
    const counts = !cheated && how !== 'quit';
    if (counts) {
      if (s.kind === 'career') {
        const r = recordJob(this.career, s.job.id, { delivered: how === 'delivered', marks: marks.filter(Boolean).length, turns: summary.turns, score: summary.score });
        this.career = r.career;
        save('career', this.career);
        model.promoted = r.promoted;
        model.rank = r.rank.name;
        if (how === 'delivered') {
          const next = nextJob(this.career);
          if (next && next.id !== s.job.id) model.next = `Job ${next.number} · ${next.name}`;
        }
      }
      if (s.kind === 'daily') {
        const day = { number: s.sheet.number, name: s.sheet.name, level: summary.level, score: summary.score, marks, counted: s.counts };
        const shareLine = dailyShareLine({ number: s.sheet.number, name: s.sheet.name, level: summary.level, score: summary.score, marks });
        if (s.counts) {
          this.dailyRecord.days[s.sheet.key] = { ...day, share: shareLine, tasks: s.tasks };
          save('daily', this.dailyRecord);
          s.counts = false;
        }
        model.share = shareLine;
        model.kicker = `${s.name}${day.counted ? '' : ' · practice'}`;
      }
      if (how === 'over' || how === 'delivered') {
        const entry = {
          name: this.settings.name || 'player', score: summary.score, level: summary.level, date: Date.now(), seed: game.opts.seed,
          hinted: summary.hinted, ai: game.opts.ai, advance: game.opts.startLevel > 1, autoTeleport: game.opts.autoTeleport,
          realTime: game.opts.realTime, autoBot: game.opts.autoBot, safeWait: game.opts.safeWait, replay: makeReplay(game),
        };
        const placed = insertScore(this.table, entry);
        this.table = placed.table;
        this.lastRank = placed.rank;
        model.rankPlace = placed.rank;
        save('scores', this.table);
        model.replay = entry.replay;
      }
      this.tally.runs += 1;
      this.tally.formes += summary.formesCleared;
      this.tally.wrecked += summary.wrecked;
      this.tally.bestChain = Math.max(this.tally.bestChain, summary.maxChain);
      this.tally.teleports += summary.teleports;
      save('tally', this.tally);
    }

    // the specimen book reads every run, even a cheated one: it is lore, not a record
    const moment = { run, summary, job: s.job ?? null, daily: s.kind === 'daily', career: this.career, ranked: model.rankPlace >= 0 };
    const found = discover([...this.codex], moment);
    this.remember(found.fresh);
    model.pages = found.fresh.map((id) => PAGES.find((p) => p.id === id)?.title ?? id);

    // the day book: every finished run, a quit included, but not one left before it began
    if (summary.turns > 0 || how !== 'quit') {
      this.ledger_ = addToLedger(this.ledger_, {
        when: new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
        title: `${s.name}${summary.autoBot ? ' · the auto-bot' : ''}`,
        cheated,
        lines: chronicleLines(run, summary),
      });
      save('ledger', this.ledger_);
    }

    // packages and the Hall: not for a cheated run, nor for the auto-bot playing itself
    if (!cheated && !summary.autoBot) {
      const fresh = earnedPackages(summary).filter((id) => !this.earned.has(id));
      for (const id of fresh) {
        this.earned.add(id);
        hall.offerPackage(id);
      }
      save('packages', [...this.earned]);
      model.packages = fresh.map((id) => manifestPackages[id] ?? id);
      if (!silent || how === 'quit') {
        hall.reportResult({
          outcome: how === 'quit' ? 'quit' : s.kind === 'career' ? (how === 'delivered' ? 'win' : 'loss') : 'complete',
          score: how === 'quit' ? 0 : summary.score,
          stats: { ...cronStats(summary), score: summary.score, robotsWrecked: summary.wrecked, teleports: summary.teleports },
          xpEvents: how === 'quit' ? [] : xpEvents(summary, { promoted: model.promoted, marks: marks.filter(Boolean).length }),
          daily: s.kind === 'daily' && how !== 'quit',
          durationSeconds: seconds,
        });
      }
    }
    return model;
  }

  remember(ids) {
    if (!ids.length) return;
    for (const id of ids) this.codex.add(id);
    save('codex', [...this.codex]);
  }

  // ------------------------------------------------------------ what the desk shows

  careerInfo() {
    const delivered = deliveredCount(this.career);
    const rank = rankOf(this.career);
    const nextRank = RANKS.find((r) => r.delivered > delivered);
    return {
      rank: rank.name,
      delivered,
      total: JOBS.length,
      marks: totalMarks(this.career),
      nextRank: nextRank?.name ?? null,
      toNext: nextRank ? nextRank.delivered - delivered : 0,
    };
  }

  nextJobInfo() {
    const job = nextJob(this.career) ?? JOBS[0];
    return { id: job.id, number: job.number, name: job.name };
  }

  jobShelves() {
    const next = nextJob(this.career);
    const shelves = [];
    JOBS.forEach((job, i) => {
      let shelf = shelves.find((s) => s.name === job.shelf);
      if (!shelf) shelves.push((shelf = { name: job.shelf, jobs: [] }));
      const record = this.career.jobs[job.id];
      const best = record?.marks ?? 0;
      shelf.jobs.push({
        id: job.id,
        number: job.number,
        name: job.name,
        idea: job.idea,
        open: isOpen(this.career, i),
        delivered: Boolean(record?.delivered),
        isNext: next?.id === job.id,
        mode: modeName(job.options),
        goal: `${job.goal.formes} forme${job.goal.formes > 1 ? 's' : ''}`,
        tasks: job.tasks.map((t, k) => ({ text: taskText(t), met: k < best })),
      });
    });
    return shelves;
  }

  dailyInfo() {
    const key = localDateKey();
    const sheet = dailySheet(key);
    const today = this.dailyRecord.days[key];
    const tasks = sheet.tasks.map((t, i) => ({ text: taskText(t), met: Boolean(today?.marks?.[i]) }));
    const rule = [WEEKDAY_RULE[sheet.options.ai], sheet.options.startLevel > 1 ? 'starts on forme 4 with forty sorts' : 'starts on forme 1', sheet.options.autoTeleport ? 'teleports by itself when you are cornered' : ''].filter(Boolean).join(', ');
    const history = Object.entries(this.dailyRecord.days)
      .filter(([k]) => k !== key)
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .slice(0, 10)
      .map(([, d]) => d);
    return {
      number: sheet.number,
      name: sheet.name,
      date: new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }),
      rule: `${rule}.`,
      tasks,
      done: Boolean(today),
      score: today?.score ?? 0,
      level: today?.level ?? 0,
      share: today?.share ?? '',
      history,
    };
  }

  codexCount() { return { found: PAGES.filter((p) => this.codex.has(p.id)).length, total: PAGES.length }; }

  codexPages() { return PAGES.map((p) => ({ ...p, found: this.codex.has(p.id) })); }

  ledger() { return this.ledger_; }

  scores() { return this.table; }

  lifetime() { return this.tally; }
}

function modeName(o) {
  const parts = [AI_NAME[o.ai] ?? 'Classic'];
  if (o.startLevel > 1) parts.push('-a');
  if (o.autoTeleport) parts.push('-t');
  if (o.realTime) parts.push('real time');
  return parts.join(' · ');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}
