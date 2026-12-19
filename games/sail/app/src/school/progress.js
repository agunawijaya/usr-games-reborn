// The School's saved progress, in Broadside's own store (src/career/store.js), so the Hall's
// "Forget everything" clears it with the rest: for each lesson, whether it was passed and which
// of its three anchors were ever earned; and whether the player has graduated.

import { loadSaved, save } from '../career/store.js';
import { LESSONS, GRADUATION } from './lessons.js';

export const loadSchool = () => loadSaved('school', () => ({ lessons: {}, graduated: false }));

const entryOf = (school, id) => school.lessons[id] ?? { passed: false, anchors: [false, false, false], tries: 0 };
export { entryOf as lessonEntry };

/** Graduation opens once lessons 1–12 are passed; every other lesson is open from the start. */
export function isOpen(school, lesson) {
  if (lesson.id !== GRADUATION) return true;
  return LESSONS.filter((l) => l.id !== GRADUATION).every((l) => entryOf(school, l.id).passed);
}

/** The practice range opens once lesson 8 (Gunnery) is passed. */
export const rangeOpen = (school) => entryOf(school, 'gunnery').passed;

export const anchorsEarned = (school) => LESSONS.reduce((n, l) => n + entryOf(school, l.id).anchors.filter(Boolean).length, 0);
export const lessonsPassed = (school) => LESSONS.filter((l) => entryOf(school, l.id).passed).length;

/** Records a finished attempt. Anchors once earned stay earned. Returns what is new. */
export function recordLesson(lesson, run) {
  const school = loadSchool();
  const before = entryOf(school, lesson.id);
  const anchors = before.anchors.map((had, i) => had || !!run.anchors[i]);
  const entry = { passed: before.passed || run.passed, anchors, tries: before.tries + 1 };
  school.lessons[lesson.id] = entry;
  const graduatedNow = lesson.id === GRADUATION && run.passed && !school.graduated;
  if (graduatedNow) school.graduated = true;
  save('school', school);
  const gunnery = entryOf(school, 'gunnery');
  return {
    gunneryFull: lesson.id === 'gunnery' && gunnery.anchors.every(Boolean),
    allAnchors: anchorsEarned(school) === LESSONS.length * 3,
    firstPass: run.passed && !before.passed,
    newAnchors: anchors.map((a, i) => a && !before.anchors[i]),
    graduatedNow,
    school,
  };
}
