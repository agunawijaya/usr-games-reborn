# 0002 — The farm players: human-like judgement, tunable misreading

- **Status:** Accepted. How much the fox misreads is tunable and raised with the owner.
- **Date:** 2026-12-05

## Context

Pig is a game of nerve. Against a computer that plays the solved optimal strategy, it is a
lesson; against a computer that rolls at random, it is nothing. Oinkway wants four opponents who
feel like the farm: a hen who worries, a goat who cannot stop, a cow who holds at the old figure,
and a fox who is clever and sometimes gets it wrong. Each should be beatable and recognisable,
and none should be perfect. The house rules for every computer player are the same: limited
judgement, a personality, and never a perfect memory.

The solved tables (`src/data/hold-table.data.ts`, from `scripts/hold-table.ts`) already give the
optimal choice for two players. They are the yardstick for measuring mistakes, not the source of
the animals' decisions.

## Decision

Each animal decides from a rule of thumb, never from the table.

- **Henrietta the hen** is cautious. Her aim is a turn total of 12 to 15 (scaled to the variant),
  lowered by up to 30 % as she nears the target, so she banks early and gets nervous late.
- **Gruff the goat** is reckless. His aim is 28 to 35, and once he reaches it he rolls once more
  with a 30 % chance.
- **Clover the cow** holds at about twenty, give or take two points: the classic advice.
- **Rusty the fox** is the clever one. He weighs the score gap, rolling longer when behind and
  holding sooner when ahead, using the optimal table as a rough estimate. He is not given the
  true score: the rival's score is misread by up to six points, now and then he forgets how close
  the rival is (20 % of his turns), and he misjudges his own turn total by up to two points.

Every animal keeps one mood for a whole turn (`turnMood`), so a wobble does not average out
across the decisions of one turn. Each seat draws from its own stream, so who sits where never
changes another seat's dice. When the hold wins the game, every animal holds.

Measured against the optimal choice (Standard 100, 2,000 games a pairing in `NOTES.md`), the
mistake rates are: hen 18.9 %, goat 16.8 %, cow 8.5 %, fox 3.8 %. The ladder is fox, cow, goat,
hen, and the tests keep it.

### The tunables

The fox's misreading is set by three constants at the top of `src/engine/dice/players.ts`:

| Constant                    | Value | What it does                                                       |
| --------------------------- | ----- | ------------------------------------------------------------------ |
| `FOX_SCORE_MISREADING`      | 6     | Points he may be off in reading the rival's score, either way      |
| `FOX_TURN_TOTAL_SLIP`       | 2     | Points he may be off in judging his own turn total                 |
| `FOX_FORGETS_RIVAL_CHANCE`  | 0.2   | Chance on a turn that he forgets how close the rival is to winning |

Making the fox misread more is a change to these numbers and a re-run of the players tests. The
fox is close to perfect at the current values; that is raised with the owner rather than changed
here.

## Consequences

- The animals play well enough to be a game and badly enough to be beaten. Their mistakes are
  always the same kind for each character, so a player can learn them: the hen folds early, the
  goat runs past his aim, the cow is steady, the fox misreads a close race.
- The optimal table reaches only two places: the fox's rough estimate, blurred by the constants
  above, and the Coach (never in the Daily). The three other animals never read it, and the tests
  use the perfect choice as the yardstick for mistakes.
- Three or four players at the table use the table against the leading opponent. That is an
  approximation, and it is right whenever one rival is clearly ahead. It is documented in
  `src/engine/dice/optimal.ts`.
