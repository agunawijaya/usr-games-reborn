// The Midshipman's School page on the game menu: the thirteen lessons in their suggested order,
// each with what it teaches and its three anchors, and the briefing of the one selected. Every
// lesson can be opened at any time; Graduation waits until lessons 1–12 are passed.

import { LESSONS, GRADUATION } from './lessons.js';
import { loadSchool, lessonEntry, isOpen, anchorsEarned, lessonsPassed, rangeOpen } from './progress.js';
import { portrait } from './lieutenant.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const anchorMarks = (anchors) => anchors.map((a) => `<span class="${a ? 'got' : ''}" aria-hidden="true">⚓︎</span>`).join('');

export const SCHOOL_ANCHORS = LESSONS.length * 3;

/** The game menu's fifth card. */
export function schoolCard() {
  const school = loadSchool();
  const passed = lessonsPassed(school);
  const desc = school.graduated
    ? `Passed Midshipman · ⚓︎ ${anchorsEarned(school)} / ${SCHOOL_ANCHORS}`
    : passed
      ? `${passed} of ${LESSONS.length} lessons passed · ⚓︎ ${anchorsEarned(school)} / ${SCHOOL_ANCHORS}`
      : 'Thirteen lessons with Lieutenant Ashby · start here if you are new to the sea';
  return `<button class="card deck-card school-card" data-act="open" data-page="school" data-nav>
    <span class="card-key" aria-hidden="true">M</span><b>Midshipman’s School</b><small>${esc(desc)}</small></button>`;
}

function lessonRow(school, lesson, selected) {
  const e = lessonEntry(school, lesson.id);
  const open = isOpen(school, lesson) && !lesson.draft;
  const state = lesson.draft ? 'being written' : !isOpen(school, lesson) ? 'after lessons 1–12' : e.passed ? 'passed' : '';
  return `<li><button class="action-row lesson-row${open ? '' : ' locked'}${selected ? ' selected' : ''}${e.passed ? ' passed' : ''}" data-act="lesson-select" data-id="${lesson.id}" aria-pressed="${selected}" data-nav>
    <span class="row-no">${lesson.number}</span><span>${esc(lesson.title)}${state ? ` <span class="row-lock">${esc(state)}</span>` : ''}</span><span class="row-anchors">${anchorMarks(e.anchors)}</span>
  </button></li>`;
}

/** The practice range's row under the lessons: open once the Gunnery lesson is passed. */
function practiceRow(school) {
  const open = rangeOpen(school);
  return `<button class="action-row practice-row${open ? '' : ' locked'}" data-act="practice-begin" data-nav${open ? '' : ' aria-disabled="true"'}>
    <span class="row-no" aria-hidden="true">⚓︎</span><span>Practice range${open ? '' : ' <span class="row-lock">after lesson 8</span>'}</span><span class="row-anchors"></span>
  </button>`;
}

export function lessonBriefing(school, lesson) {
  const e = lessonEntry(school, lesson.id);
  const open = isOpen(school, lesson);
  const anchors = lesson.anchors.map((a, i) => (a.text ? `<li class="${e.anchors[i] ? 'earned' : ''}"><span class="mark" aria-hidden="true">⚓︎</span> ${esc(a.text)}${e.anchors[i] ? '<span class="sr-only"> (earned)</span>' : ''}</li>` : '')).join('');
  const action = lesson.draft
    ? '<p class="brief-locked">Lieutenant Ashby is still writing this lesson.</p>'
    : !open
      ? '<p class="brief-locked">Pass lessons 1 to 12 first; then the final duel is yours.</p>'
      : `<p><button class="btn primary" data-act="lesson-begin" data-id="${lesson.id}" data-nav>${e.passed ? 'Take the lesson again' : 'Begin the lesson'}</button></p>`;
  return `<div class="brief-kicker">Lesson ${lesson.number}${e.passed ? ' · passed' : ''}</div>
    <h2 class="brief-title">${esc(lesson.title)}</h2>
    <p>${esc(lesson.teaches)}.</p>
    ${anchors ? `<div class="brief-label">Anchors</div><ul class="deck-orders">${anchors}</ul>` : ''}
    ${action}`;
}

export function schoolPage(selectedId) {
  const school = loadSchool();
  const selected = LESSONS.find((l) => l.id === selectedId) ?? LESSONS.find((l) => !lessonEntry(school, l.id).passed && !l.draft) ?? LESSONS[0];
  const meta = `⚓︎ ${anchorsEarned(school)} / ${SCHOOL_ANCHORS}`;
  return `<div class="panel rivets deck" data-deck="school">
    <div class="deck-head">
      <button class="btn" data-act="back" data-nav>← Game menu</button>
      <h1 id="menuTitle">Midshipman’s School</h1>
      <span class="deck-meta">${meta}</span>
    </div>
    <div class="school-intro">
      <div class="school-portrait">${portrait(school.graduated ? 'proud' : 'calm')}</div>
      <p>${school.graduated
        ? 'You passed out of the School. The lessons are still here whenever you want them, and every anchor you missed is still waiting.'
        : 'Thirteen short lessons, each a small sea of its own. Take them in order if you are new; open any of them whenever you like. Each lesson shows you the button and the typed command for every order.'}</p>
    </div>
    <div class="service">
      <div><ol class="action-list">${LESSONS.map((l) => lessonRow(school, l, l === selected)).join('')}</ol>
      ${practiceRow(school)}</div>
      <div class="briefing">${lessonBriefing(school, selected)}</div>
    </div>
  </div>`;
}

export { GRADUATION };
