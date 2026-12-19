// The Midshipman's School — the lessons. Every word here is ours; every fact was checked against
// the engine (src/engine) and the original's source (see docs/NOTES.md, "The School's facts").
//
// A lesson:
//   setup    the sea: scenario, seed, ship positions [row, col, dir], wind [toward, strength],
//            starting loads, and which ships are school hulks (second captains that give no orders)
//   tour     the Lieutenant's explanation, step by step; `spot` is a selector of the REAL screen
//            element he points at (null = nothing), `face` his expression
//   tasks    the drill, in order; each says what to do, shows the button way and the typed way,
//            and has a check over one turn's facts (harness.js factsOf)
//   anchors  up to three stars: `check` per turn, or `atPass` over the whole run
//   warn     (optional) a look at the orders about to be made so; returns a worried word or null
//
// The thirteen lessons follow BL-001's table, one file each in ./lessons/. Lessons 1, 4 and 8 set
// the pattern for the rest.

import quarterdeck from './lessons/quarterdeck.js';
import making_way from './lessons/making_way.js';
import helm from './lessons/helm.js';
import wind from './lessons/wind.js';
import sails from './lessons/sails.js';
import broadsides from './lessons/broadsides.js';
import loading from './lessons/loading.js';
import gunnery from './lessons/gunnery.js';
import rake from './lessons/rake.js';
import repair from './lessons/repair.js';
import close_action from './lessons/close_action.js';
import weather from './lessons/weather.js';
import graduation from './lessons/graduation.js';

export { SPOT } from './lessons/common.js';

/** The whole syllabus, in its suggested order. Lessons marked `draft` are listed but not yet written. */
export const LESSONS = [quarterdeck, making_way, helm, wind, sails, broadsides, loading, gunnery, rake, repair, close_action, weather, graduation];

export const lessonById = (id) => LESSONS.find((l) => l.id === id) ?? null;
export const GRADUATION = 'graduation';
