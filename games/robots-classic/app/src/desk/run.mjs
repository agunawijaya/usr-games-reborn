// Pied Type — one run as it happens. The page passes on what the engine answered to every turn;
// this keeps the counts the marks read and the short event list the day book tells. Pure: the
// engine's game object is only read.

const EVENT_CAP = 200;
const BIG_CHAIN = 3;
const TURN_EVENTS = new Set(['move', 'stay', 'teleport', 'robots', 'tick']);

/**
 * @param {{ kind: 'career' | 'daily' | 'free', name: string, jobId?: string, dailyKey?: string, tasks?: unknown[] }} what
 * @param {object} game  the engine's game, freshly started
 */
export function startRun(what, game) {
  return {
    ...what,
    tasks: what.tasks ?? [],
    startLevel: game.opts.startLevel,
    ai: game.opts.ai,
    realTime: Boolean(game.opts.realTime),
    autoBot: Boolean(game.opts.autoBot),
    autoTeleport: Boolean(game.opts.autoTeleport),
    turns: 0,
    formesCleared: 0,
    teleports: 0,
    corneredTeleports: 0,
    safeCorneredTeleports: 0,
    maxChain: 0,
    wrecked: 0,
    pieWrecks: 0,
    waitBonuses: 0,
    waitBonusTotal: 0,
    advanceBonus: false,
    stays: 0,
    refused: 0,
    refusedWaits: 0,
    countDropped: 0,
    maxLevel: game.level,
    maxFormeSize: game.numRobots,
    largestFormeCleared: 0,
    noTeleportStreak: 0,
    bestNoTeleportStreak: 0,
    formeSize: game.numRobots,
    formeTurns: 0,
    formeTeleported: false,
    hinted: false,
    cheated: false,
    delivered: false,
    died: false,
    quit: false,
    deathAt: null,
    ended: false,
    events: [{ type: 'start', level: game.level, sorts: game.numRobots }],
  };
}

function remember(run, event) {
  if (run.events.length < EVENT_CAP) run.events.push(event);
}

function noteRobots(run, robots) {
  run.wrecked += robots.killed;
  run.maxChain = Math.max(run.maxChain, robots.killed);
  for (const move of robots.moves) if (move.fate === 'scrap') run.pieWrecks += 1;
  if (robots.killed >= BIG_CHAIN) remember(run, { type: 'chain', sorts: robots.killed, turn: run.turns });
}

/**
 * After every pass of the engine that was not blocked on a key.
 * @param {object} run
 * @param {Array<{ t: string }>} events  what `advance` or `tick` returned
 * @param {object} game
 * @param {{ cornered?: boolean }} [seen]  `cornered` is true when the host saw mustTelep(game) before this turn
 */
export function noteTurn(run, events, game, { cornered = false } = {}) {
  if (run.ended) return;
  if (events.some((e) => TURN_EVENTS.has(e.t))) {
    run.turns += 1;
    run.formeTurns += 1;
  }
  const robots = events.find((e) => e.t === 'robots');
  const survived = !events.some((e) => e.t === 'gameOver') && !(robots && robots.dead);
  for (const e of events) {
    switch (e.t) {
      case 'stay':
        run.stays += 1;
        break;
      case 'teleport': {
        run.teleports += 1;
        run.noTeleportStreak = 0;
        run.formeTeleported = true;
        const wasCornered = Boolean(cornered);
        if (wasCornered) {
          run.corneredTeleports += 1;
          if (survived) run.safeCorneredTeleports += 1;
        }
        remember(run, { type: 'teleport', cornered: wasCornered, auto: Boolean(e.auto), survived });
        break;
      }
      case 'robots':
        noteRobots(run, e);
        break;
      case 'bonus':
        if (e.kind === 'wait') {
          run.waitBonuses += 1;
          run.waitBonusTotal += e.amount;
          remember(run, { type: 'waitBonus', amount: e.amount });
        } else {
          run.advanceBonus = true;
          remember(run, { type: 'advanceBonus', amount: e.amount });
        }
        break;
      case 'levelClear':
        run.formesCleared += 1;
        // A forme counts for the streak only if no teleport happened anywhere in it.
        if (!run.formeTeleported) run.noTeleportStreak += 1;
        run.bestNoTeleportStreak = Math.max(run.bestNoTeleportStreak, run.noTeleportStreak);
        run.largestFormeCleared = Math.max(run.largestFormeCleared, run.formeSize);
        remember(run, { type: 'forme', level: e.level, turns: run.formeTurns, sorts: run.formeSize, score: e.score });
        break;
      case 'level':
        run.maxLevel = Math.max(run.maxLevel, e.level);
        run.formeSize = e.robots.length;
        run.maxFormeSize = Math.max(run.maxFormeSize, run.formeSize);
        run.formeTurns = 0;
        run.formeTeleported = false;
        break;
      case 'beep':
        if (e.why === 'unsafe') run.refused += 1;
        else if (e.why === 'unsafeWait') run.refusedWaits += 1;
        break;
      case 'countDropped':
        run.countDropped += 1;
        break;
      case 'gameOver':
        run.died = true;
        run.ended = true;
        run.deathAt = { ...e.at };
        remember(run, { type: 'death', level: e.level, score: e.score, at: { ...e.at } });
        break;
      case 'quit':
        run.quit = true;
        run.ended = true;
        break;
      default:
    }
  }
  if (game.cheated) run.cheated = true;
}

/** The hint panel was opened. */
export function noteHint(run) {
  if (!run.ended) run.hinted = true;
}

/** The Override layer was used; nothing from this run goes in the records. */
export function noteCheat(run) {
  run.cheated = true;
}

/**
 * Everything marks, the day book, the specimen book and the packages read. `run.delivered` is set
 * by the host when a job's goal is reached.
 * @param {object} run
 * @param {object} game
 */
export function summarize(run, game) {
  return {
    kind: run.kind,
    name: run.name,
    jobId: run.jobId ?? null,
    dailyKey: run.dailyKey ?? null,
    ai: run.ai,
    startLevel: run.startLevel,
    realTime: run.realTime,
    autoBot: run.autoBot,
    autoTeleport: run.autoTeleport,
    turns: run.turns,
    formesCleared: run.formesCleared,
    teleports: run.teleports,
    corneredTeleports: run.corneredTeleports,
    safeCorneredTeleports: run.safeCorneredTeleports,
    maxChain: run.maxChain,
    wrecked: run.wrecked,
    pieWrecks: run.pieWrecks,
    waitBonuses: run.waitBonuses,
    waitBonusTotal: run.waitBonusTotal,
    advanceBonus: run.advanceBonus,
    stays: run.stays,
    refused: run.refused,
    refusedWaits: run.refusedWaits,
    countDropped: run.countDropped,
    maxLevel: run.maxLevel,
    maxFormeSize: run.maxFormeSize,
    largestFormeCleared: run.largestFormeCleared,
    noTeleportStreak: run.noTeleportStreak,
    bestNoTeleportStreak: run.bestNoTeleportStreak,
    score: game.score,
    // The engine bumps its level once more on a death, so the forme you fell on is one back.
    level: run.died ? game.level - 1 : game.level,
    died: run.died,
    quit: run.quit,
    delivered: run.delivered,
    cheated: run.cheated || Boolean(game.cheated),
    hinted: run.hinted,
    deathAt: run.deathAt,
  };
}
