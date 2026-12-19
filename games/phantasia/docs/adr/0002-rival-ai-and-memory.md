# ADR 0002: Rivals, their minds and their memory

Status: accepted (prompt 23, Phase B, 2026-12-11)

## Context

The original was played by many people on one machine: they met at the same coordinates, fought,
taxed each other as king and chased the same grail. A web game with no server has one person.
The owner chose a **living realm** (prompt §3.3): 8–12 simulated rivals who live by the same rules
as the hero, plus past heroes of the person's own returning as rivals. The crew rule asks for
human-like, limited memory and judgement that varies by personality, never perfect recall.

## Decision

### One record, two kinds of controller

A rival is an `Adventurer`, the same record as the hero, with a `Controller`:

- `{ kind: 'human' }` for the hero: actions come from the interface.
- `{ kind: 'rival', mind: RivalMind }` for a rival: actions come from `engine/rivals/`.

Real players later would be a third controller kind; nothing else changes (ARCHITECTURE,
"The extension point for other players"). Rivals are stored in `SagaState.realm.rivals`.

### The realm turns on the day clock

Whenever the hero's action moves the clock, the engine runs every **rival tick** that fell inside
that span: one tick per **6 in-game hours** (four a day). A long rest or journey runs many ticks;
a fight round runs none. Each rival has its own RNG stream, split from the realm seed by its id
and stored in its mind, so a rival's life does not change when the hero's dice do. The same seed
and the same hero actions give the same realm: tested over 20 seeds and 30 in-game days.

On a tick a rival chooses **one intent** by weighing what it wants (below) and then carries it out
with the real rules:

| Intent | What happens |
|---|---|
| Hunt | Walks to a cell in its chosen ring and fights a creature drawn by the original's `pickmonster`, resolved off-screen through `combat.ts` with its own card policy |
| Travel | Moves one or more cells toward a goal: a ring, a trading post, the throne, the hero, the Grail's rumoured place |
| Trade | At a trading post: buys the best gear it can afford, as the original's menu allows |
| Rest | Recovers as the hero does |
| Seek the hero | Goes looking for the hero, to thank, to trade, or to settle a grudge |
| Take the throne | With a crown, goes to the Throne Hill; it becomes ruler if the throne is empty or its ruler is away (original rule, `interplayer.c:603-655`) |
| Rule | As ruler: collects the tax pot, and uses powers on those it remembers (rivals and the hero alike) |
| Seek the Grail | As a sage: travels by the Farglass's distance, hot and cold |

A rival that falls in an off-screen fight is not removed: it is **carried home**, loses a share of
its gold and a level's worth of experience, and remembers the creature's ring as one to avoid for
a while. Rivals never die; only the Lightbearer's banishment sends one to the Hall of Heroes.

### Personalities

Eight personalities, each a set of weights. Numbers are starting values; simulation tunes them
(prompt §10) and NOTES records the final ones.

| Personality | Risk | Greed | Ambition | Gratitude | Grudge | Truthful | Feels most |
|---|---|---|---|---|---|---|---|
| Proud | 0.6 | 0.3 | 0.9 | 0.4 | 0.9 | 0.8 | being beaten, being hexed |
| Greedy | 0.5 | 1.0 | 0.6 | 0.3 | 0.6 | 0.5 | being taxed or robbed; gifts |
| Honourable | 0.5 | 0.3 | 0.5 | 0.9 | 0.5 | 1.0 | being spared, being helped |
| Cautious | 0.2 | 0.5 | 0.3 | 0.6 | 0.4 | 0.9 | being sent away |
| Reckless | 1.0 | 0.4 | 0.7 | 0.3 | 0.5 | 0.7 | being fought (likes it) |
| Scheming | 0.4 | 0.7 | 0.8 | 0.2 | 0.8 | 0.3 | everything, and hides it |
| Kindly | 0.4 | 0.2 | 0.2 | 1.0 | 0.2 | 1.0 | being helped, gifts |
| Wandering | 0.6 | 0.3 | 0.2 | 0.5 | 0.3 | 0.8 | rarely anything; forgets fast |

- **Risk** sets how far above its strength a rival will fight and how far out it pushes.
- **Ambition** sets how much it wants crowns and the throne.
- **Truthful** is the chance a rumour it passes on is true when it bears the hero no grudge; a
  grudge lowers it further (a scheming rival with a grudge lies most of the time).

### Memory: a few things, fading

Each rival keeps **at most six memories** of the hero (and, more lightly, of other rivals). A
memory is `{ kind, weight, day }`. Kinds and their starting weights:

| Kind | Sign | Weight |
|---|---|---|
| helped (healed, joined a fight, gave a true rumour) | + | 1.0 |
| gifted (gold or an item, a ruler's gift) | + | 0.8 + 0.2 per 100 gold, at most 2.0 |
| spared (beaten in a duel and let go) | + | 1.2 |
| traded fairly | + | 0.3 |
| greeted | + | 0.1 |
| taxed | − | 0.8 |
| hexed | − | 1.5 |
| sent away | − | 1.0 |
| fought (challenged to a duel) | − | 0.6 |
| robbed (beaten and stripped) | − | 1.8 |

- **Fading:** a memory's strength is `weight × 0.5^(age / halfLife)`, with age in in-game days.
  The half-life comes from the personality and the kind: 6 days by default, ×3 for the kinds the
  personality "feels most", ×0.5 for the rest when the personality forgets easily (wandering,
  greedy for hexes). So the greedy rival forgets a hex in about three days but a tax lasts weeks.
- **Forgetting:** a memory weaker than 0.08 is forgotten. A seventh memory pushes out the
  weakest. Two memories of the same kind within a day merge (weights add, capped at 3).
- **Imperfect recall:** when a rival decides something, each memory is recalled with probability
  `min(1, strength + 0.3)`, from the rival's own stream. A faint memory is sometimes missed; a
  strong one is always there. No rival sees the whole history.
- **Feeling** toward the hero is the sum of recalled signed strengths, shown in the Rival panel as
  a word, never a number: devoted (≥ 2.5), friendly (≥ 1.2), warm (≥ 0.4), neutral, wary (≤ −0.4),
  resentful (≤ −1.2), hostile (≤ −2.5).

### What feelings lead to

- **Grudge** (feeling ≤ −1.2 and grudge weight ≥ 0.5): the rival seeks the hero to challenge them
  to a duel when within 4 cells; if the hero is ruler and the rival holds a crown, it goes for the
  throne. Hostile rivals ambush: they step out in the hero's scene and the duel starts at once.
- **Gratitude** (feeling ≥ 1.2): the rival may join the hero's fight when in the same cell (one
  turn of help: a strike on the foe), passes on true rumours, sometimes leaves a small gift, and
  kneels at the hero's coronation. Devoted rivals refuse to take the throne from the hero.
- **Neutral**: trades and passes on news as its personality is truthful.

### Meeting a rival

A rival in the hero's cell stands in the scene. The person may **greet**, **trade**, **ask for
news**, **challenge to a duel**, or **walk on**. A duel is the same card fight as with creatures:
the rival becomes a `Foe` built from its own numbers (might, energy, quickness, brains), and its
turns follow its card policy. A beaten rival **retreats and remembers**: the person chooses to
**spare** it (good memory) or **take its purse** (the original's loot, robbed memory, more
Shadow). Neither kills.

**News** is one rumour: where a crown was seen, how far the Grail is, or where another rival was
last seen. A true rumour comes from the realm's real state at the time; a false one is built the
same way from a wrong place. The Rival panel remembers who said what.

### Past heroes return

When a saga ends, the hero's record joins the **Hall of Heroes** (a separate save, at most 50).
A new realm gives up to **two** of its seats to past heroes, chosen by seed. A returning hero
keeps name, class, look and title history; its numbers are rolled down to the new realm's
starting band so it never towers over a new hero; its personality comes from how it was played
(much Shadow: scheming; many travellers helped: honourable or kindly; many duels: proud or
reckless; otherwise wandering).

## Consequences

- One `perform` still drives everything; rivals add work only when the clock moves. A full Saga
  week (28 ticks × 12 rivals) must stay under 50 ms in the engine tests.
- The save grows by the realm (rivals, minds, memories, the tax pot, voids, the Grail). The save
  format ADR records the version and its migration.
- Balance has new targets (prompt §10): the throne changes hands a few times per in-game week,
  not every day and not never; tuned by simulation and locked as a test.
- Determinism and replay tests cover rivals, so a change to a rival rule is a deliberate change
  to the replay hash.
