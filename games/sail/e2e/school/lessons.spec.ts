import { expect, test, counselOrders, expectPassed, playLesson, startLesson, type How, type Orders } from './helpers';
import type { Page } from '@playwright/test';

/**
 * Every lesson of the School passed through the real screen: the helm, fire, load, sail, repair
 * and close-action buttons, or the command line (#cmd, Enter). The scripts are the scripted
 * solutions of app/tests/school*.test.js. A lesson is passed when the Lieutenant's closing card
 * says so; the saved record is checked too.
 */

type Turn = { orders: Orders; how?: How };
type Script = (page: Page) => (i: number, task: number) => Promise<Turn | null> | Turn | null;

const fixed = (...turns: Orders[]): Script => () => (i) => (turns[i] ? { orders: turns[i] } : null);

const WEATHER_FINISH: Orders[] = [{ move: 'l' }, { move: '3' }, { move: '3' }];

const SCRIPTS: Record<string, Script> = {
  // lesson 1 asks for one order by button and the same by typing, so it is both whatever the mode
  quarterdeck: () => (i) => [{ orders: { move: '2' }, how: 'button' as const }, { orders: { move: '2' }, how: 'typed' as const }][i] ?? null,
  'making-way': fixed({ move: '4' }, { move: '3' }),
  helm: fixed({ move: 'r' }, { move: 'l2' }, { move: 'r1r' }, { move: 'd' }, { move: 'd' }, { move: 'd' }),
  wind: fixed({ move: 'r' }, { move: 'r' }, { move: 'r1' }, { move: '4' }, {}, {}),
  sails: fixed({ sails: 'full' }, { move: '6' }, { sails: 'battle' }),
  broadsides: fixed({ move: 'l' }, { move: '3' }, { move: '2' }, { fire: { R: 'hull' }, move: 'r1r' }, { fire: { L: 'rigging' } }),
  loading: fixed(
    { fire: { R: 'hull' } },
    { load: { R: 'chain' }, move: 'r1l' },
    { fire: { R: 'rigging' } },
    { load: { R: 'double' }, move: 'r1l' },
    { move: 'r1l' },
    { fire: { R: 'hull' } },
  ),
  gunnery: fixed(
    { move: '3' }, { move: '3' }, { move: '2' },
    { fire: { R: 'hull' }, move: '1' },
    { load: { R: 'round' }, move: '1' },
    { fire: { R: 'hull' }, move: '1' },
  ),
  rake: fixed(
    { move: 'l1' },
    { move: 'd', fire: { R: 'rigging' }, load: { R: 'round' } },
    { move: 'd', fire: { R: 'hull' }, load: { R: 'round' } },
  ),
  // fight until hurt, break off under full sails, then mend; the task says which
  repair: () => (_i, task) => ({
    orders: task === 0 ? { fire: { L: 'hull' }, load: { L: 'round' }, move: 'd' }
      : task === 1 ? { sails: 'full', move: '5' }
        : { repair: 'hull', move: '5' },
  }),
  // alongside, grapple, board with all three sections, then let her go
  'close-action': () => (i, task) => {
    const approach = ['2', '2', '3'];
    if (i < approach.length) return { orders: { move: approach[i] } };
    if (task <= 1) return { orders: { grapple: { target: 1, action: 'g' }, move: '1' } };
    if (task === 2) return { orders: { board: { target: 1, sections: 3 } } };
    return { orders: { grapple: { target: 1, action: 'u' }, unfoul: 1, move: 'd' } };
  },
  weather: () => (i) => {
    if (i < 7) return { orders: { move: '4' } };
    const orders = WEATHER_FINISH[i - 7];
    return orders ? { orders } : null;
  },
  // the first lieutenant's counsel wins the duel (app/tests/school-lessons-b.test.js)
  graduation: (page) => async () => ({ orders: await counselOrders(page) }),
};

const NUMBERS: Record<string, number> = {
  quarterdeck: 1, 'making-way': 2, helm: 3, wind: 4, sails: 5, broadsides: 6, loading: 7,
  gunnery: 8, rake: 9, repair: 10, 'close-action': 11, weather: 12, graduation: 13,
};

async function savedPassed(page: Page, id: string) {
  return page.evaluate((lesson) => {
    const raw = localStorage.getItem('usr-games:sail:school');
    return raw ? !!JSON.parse(raw).data.lessons[lesson]?.passed : false;
  }, id);
}

for (const how of ['button', 'typed'] as const) {
  test.describe(`passed by ${how === 'button' ? 'buttons' : 'typed commands'}`, () => {
    for (const [id, number] of Object.entries(NUMBERS)) {
      // lesson 1 needs both ways in one run, so it is played once, in the button pass
      if (id === 'quarterdeck' && how === 'typed') continue;
      test(`lesson ${number} · ${id}`, async ({ page }) => {
        test.setTimeout(150_000);
        // the first lesson is also where the whole tour is walked through, Next by Next
        await startLesson(page, id, id === 'quarterdeck');
        const script = SCRIPTS[id];
        if (!script) throw new Error(`no script for the lesson ${id}`);
        await playLesson(page, script(page), how, id === 'graduation' ? 60 : 40);
        await expectPassed(page, number);
        expect(await savedPassed(page, id)).toBe(true);
      });
    }
  });
}
