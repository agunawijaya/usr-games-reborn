import { BAR, OFF, type Position, positionFrom, positionKey, startingPosition } from '../board';
import { applyStep, applySteps, type Dice, type Step, stepFor } from '../moves';
import type { Lesson, LessonStep, Task } from './types';

/**
 * The nine lessons of Learn mode, in the order a newcomer needs them. Every position is from
 * the player's seat (side 0, moving down the numbers); the rival's points are written in its
 * own numbering, so the rival's point p sits on the player's 25 - p.
 *
 * Plays are written as (from, die) pairs and turned into real steps by the move rules, so a
 * script that breaks the rules fails loudly the moment the module loads instead of teaching
 * something wrong.
 */

type Move = readonly [from: number, die: number];
type Accepts = Extract<Task, { kind: 'play' }>['accepts'];

const START = startingPosition();

/** The steps of a scripted play, checked one by one against the rules. */
function stepsOf(position: Position, side: 0 | 1, moves: readonly Move[]): Step[] {
  const steps: Step[] = [];
  let at = position;
  for (const [from, die] of moves) {
    const step = stepFor(at, side, from, die);
    if (!step) throw new Error(`Lesson script: a ${die} from point ${from} is not a legal step`);
    steps.push(step);
    at = applyStep(at, side, step);
  }
  return steps;
}

function resultOf(position: Position, moves: readonly Move[]): Position {
  return applySteps(position, 0, stepsOf(position, 0, moves));
}

/** Accepts a play that ends in the same position as any of the listed plays. */
function endsLike(position: Position, ...plays: readonly (readonly Move[])[]): Accepts {
  const keys = new Set(plays.map((moves) => positionKey(resultOf(position, moves))));
  return (result) => keys.has(positionKey(result));
}

/** Accepts a play whose result passes any of the tests. */
function anyOf(...tests: readonly Accepts[]): Accepts {
  return (result, steps) => tests.some((test) => test(result, steps));
}

const holds =
  (point: number, atLeast = 2) =>
  (result: Position) =>
    result.sides[0][point]! >= atLeast;

const hitsSomething = (result: Position) => result.sides[1][BAR]! > 0;
const allBorneOff = (result: Position) => result.sides[0][OFF] === 15;

function playTask(
  position: Position,
  dice: Dice,
  moves: readonly Move[],
  accepts: Accepts,
  nudge: string,
): Task {
  return { kind: 'play', dice, answer: stepsOf(position, 0, moves), accepts, nudge };
}

function chooseTask(
  question: string,
  choices: readonly string[],
  correct: number,
  nudge: string,
): Task {
  return { kind: 'choose', question, choices, correct, nudge };
}

/** Lesson 1: the board. */
const theBoard: Lesson = {
  id: 'the-board',
  number: 1,
  title: 'The board',
  blurb: 'Meet the points, the home board and the road your checkers travel.',
  steps: [
    {
      say: 'Welcome to the board. You play the bottom checkers, fifteen of them; the rival plays the top. Points are numbered 1 to 24 from your side, and these four are where you start.',
      position: START,
      task: { kind: 'look', highlight: [24, 13, 8, 6] },
    },
    {
      say: 'All your checkers travel the same way, round the board and home.',
      position: START,
      task: chooseTask(
        'Which way do your checkers travel?',
        [
          'From the 24-point down toward the 1-point',
          'From the 1-point up toward the 24-point',
          'Round and round the edge',
        ],
        0,
        'Your checkers start on the far-away 24-point, so they must travel down the numbers.',
      ),
      praise: 'Yes: down the numbers, toward home.',
    },
    {
      say: 'Your home board is the six points numbered 1 to 6. Every checker is heading there, and once all fifteen are home you can start taking them off the board.',
      position: START,
      task: { kind: 'look', highlight: [1, 2, 3, 4, 5, 6] },
    },
    {
      say: 'A checker on point 13 has 13 pips to go: one pip per point. Add every checker up for your pip count: two on 24, five on 13, three on 8 and five on 6.',
      position: START,
      task: chooseTask(
        'What is your pip count at the start?',
        ['167', '150', '120'],
        0,
        'Try 24 times 2, then 13 times 5, then 8 times 3 and 6 times 5, and add the four together.',
      ),
      praise: 'Right, 167. The lower the count, the nearer you are to winning the race.',
    },
    {
      say: 'The bar is the ridge down the middle where hit checkers wait; you will meet it soon. For now, how is a game won?',
      position: START,
      task: chooseTask(
        'How do you win a game?',
        [
          'Bear off all fifteen checkers first',
          'Hit the most checkers',
          'Reach the 24-point first',
        ],
        0,
        'Bearing off means taking checkers off the board, and the first side to take all fifteen wins.',
      ),
      praise: 'Exactly: first to bear off all fifteen.',
    },
  ],
};

/** Lesson 2: moving. */
const moving: Lesson = {
  id: 'moving',
  number: 2,
  title: 'Moving',
  blurb: 'One die, one move: using both dice, and what blocks you.',
  steps: [
    {
      say: 'Each die moves one checker that many points, always toward home. With a 3 and a 1 you may move two checkers, or one checker 3 and then 1 more.',
      position: START,
      task: { kind: 'look', highlight: [13, 8] },
    },
    {
      say: 'Throw a 6 and a 5. Use both dice on one checker: run a back checker from your 24-point all the way to your 13-point.',
      position: START,
      task: playTask(
        START,
        [6, 5],
        [
          [24, 6],
          [18, 5],
        ],
        (result) => result.sides[0][24] === 1 && result.sides[0][13] === 6,
        'Pick up one checker on your 24-point, move it 6 to the 18-point, then 5 more to land on your 13-point.',
      ),
      praise: 'A long run, and it landed on friends.',
    },
    {
      say: 'Two or more rival checkers on a point shut it: you cannot land there. The rival holds points shown on your side as 19, 17, 12 and 1.',
      position: START,
      task: { kind: 'look', highlight: [19, 17, 12, 1] },
    },
    {
      say: 'Now a 5 and a 3. Your back checkers cannot play the 5, because the 19 is shut. Play the 5 with a checker from your 13-point instead.',
      position: START,
      task: playTask(
        START,
        [5, 3],
        [
          [13, 5],
          [6, 3],
        ],
        (result) => result.sides[0][13] === 4,
        'Take the 5 from your 13-point, down to the 8. The 3 can go on any checker you like.',
      ),
      praise: 'Good: when a move is shut, another checker takes the die.',
    },
    {
      say: 'Counting is easy: take the die away from the point you stand on.',
      position: START,
      task: chooseTask(
        'A checker on your 8-point moves 4, then 2. Where does it end?',
        ['The 2-point', 'The 4-point', 'The 6-point'],
        0,
        '8 take away 4 is 4, and 4 take away 2 is 2.',
      ),
      praise: '8 minus 4 minus 2: the 2-point.',
    },
  ],
};

/** Lesson 3: doubles. */
const doubles: Lesson = {
  id: 'doubles',
  number: 3,
  title: 'Doubles',
  blurb: 'Two matching dice are played four times.',
  steps: [
    {
      say: 'When both dice show the same number, that is a double, and you play the number four times, with any checkers you like. Double 3s are four moves of 3 pips.',
      position: START,
      task: { kind: 'look' },
    },
    {
      say: 'A double is worth a lot, so it pays to count it.',
      position: START,
      task: chooseTask(
        'A roll of 4 and 4 lets you move how many pips in all?',
        ['16', '8', '4'],
        0,
        'Four moves of 4 pips each. Count them: 4, 8, 12, 16.',
      ),
      praise: 'Sixteen pips in one turn.',
    },
    {
      say: 'Double 3s! Bring two checkers from your 8-point down to your 5-point. Two together on a point is a strong place to be.',
      position: START,
      task: playTask(
        START,
        [3, 3],
        [
          [8, 3],
          [8, 3],
          [6, 3],
          [6, 3],
        ],
        holds(5),
        'Move two checkers 8 to 5 with two of your 3s. The other two 3s can go wherever you like.',
      ),
      praise: 'Your 5-point is made.',
    },
    {
      say: 'You must play every move you legally can. A move that is shut is lost, and the 12-point is shut to you now.',
      position: START,
      task: { kind: 'look', highlight: [12] },
    },
    {
      say: 'Double 6s. Back checkers can only reach the 18, because a second 6 would land on the shut 12. Take both there, and bring two from the 13 to the 7.',
      position: START,
      task: playTask(
        START,
        [6, 6],
        [
          [24, 6],
          [24, 6],
          [13, 6],
          [13, 6],
        ],
        endsLike(START, [
          [24, 6],
          [24, 6],
          [13, 6],
          [13, 6],
        ]),
        'Move both back checkers from the 24 to the 18, then two checkers from your 13 to the 7.',
      ),
      praise: 'Your back checkers are out, and the 7-point is yours.',
    },
  ],
};

/** The rival's lone checker in lesson 4: its 11-point is your 14. */
const BLOT_TO_HIT = positionFrom({ 24: 2, 13: 5, 8: 3, 6: 5 }, { 24: 2, 13: 4, 11: 1, 8: 3, 6: 5 });
const AFTER_HIT = resultOf(BLOT_TO_HIT, [
  [24, 6],
  [18, 4],
]);
/** One of yours waits on the bar; the rival has a blot on its 5-point, your 20. */
const ENTER_AND_HIT = positionFrom(
  { 25: 1, 24: 1, 13: 5, 8: 3, 6: 5 },
  { 6: 4, 5: 1, 4: 2, 13: 5, 8: 3 },
);

/** Lesson 4: hitting and the bar. */
const hitting: Lesson = {
  id: 'hitting',
  number: 4,
  title: 'Hitting and the bar',
  blurb: 'Land on a lone checker to send it to the bar, and enter when it is you.',
  steps: [
    {
      say: 'A lone checker on a point is a blot, and it can be hit. The rival has one on your 14-point: land there and it is yours to send away.',
      position: BLOT_TO_HIT,
      task: { kind: 'look', highlight: [14] },
    },
    {
      say: 'A 6 and a 4 from your 24-point reach it in one checker. Go on, hit it!',
      position: BLOT_TO_HIT,
      task: playTask(
        BLOT_TO_HIT,
        [6, 4],
        [
          [24, 6],
          [18, 4],
        ],
        hitsSomething,
        'Take one checker from your 24-point, 6 to the 18, then 4 more to land on the blot on your 14.',
      ),
      praise: 'Hit!',
    },
    {
      say: 'The rival checker is on the bar now. Before the rival can move anything else, it must enter again through your home board.',
      position: AFTER_HIT,
      task: { kind: 'look' },
    },
    {
      say: 'It works the same for you. Imagine one of your checkers was hit and waits on the bar, as here.',
      position: ENTER_AND_HIT,
      task: chooseTask(
        'A checker of yours is on the bar. What comes first?',
        [
          'Enter it into the rival home board before any other move',
          'Move any checker, and enter it later',
          'Leave it until you roll a double',
        ],
        0,
        'Nothing else may move while a checker waits on the bar. Enter it first, with one of your dice.',
      ),
      praise: 'Yes: enter first, then play the rest.',
    },
    {
      say: 'A die enters you on the point 25 minus the die, so a 3 enters on your 22 and a 2 on your 23. The rival has a blot on your 20. Can you enter and hit?',
      position: ENTER_AND_HIT,
      task: playTask(
        ENTER_AND_HIT,
        [3, 2],
        [
          [25, 3],
          [22, 2],
        ],
        hitsSomething,
        'Enter with one die, then use the other on the same checker to land on the rival blot on your 20.',
      ),
      praise: 'In and hit in one turn.',
    },
  ],
};

/** Everything of yours is home; the rival is still travelling and cannot touch you. */
const HOME_STRETCH = positionFrom(
  { 6: 3, 5: 3, 4: 3, 3: 2, 2: 2, 1: 2 },
  { 13: 5, 10: 2, 8: 3, 6: 5 },
);
const LOW_HOME = positionFrom({ 4: 4, 3: 4, 2: 4, 1: 3 }, { 13: 5, 10: 2, 8: 3, 6: 5 });
const ONE_STRAGGLER = positionFrom(
  { 7: 1, 6: 3, 5: 3, 4: 3, 3: 3, 2: 2 },
  { 13: 5, 10: 2, 8: 3, 6: 5 },
);

/** Lesson 5: bearing off. */
const bearingOff: Lesson = {
  id: 'bearing-off',
  number: 5,
  title: 'Bearing off',
  blurb: 'Take your checkers off the board, exactly or from the highest point.',
  steps: [
    {
      say: 'Every checker of yours is home. That means you may bear off: take checkers off the board, using the dice as the number of the point they leave.',
      position: HOME_STRETCH,
      task: { kind: 'look', highlight: [1, 2, 3, 4, 5, 6] },
    },
    {
      say: 'A 5 takes a checker off your 5-point, and a 3 takes one off your 3-point. Try it with a 5 and a 3.',
      position: HOME_STRETCH,
      task: playTask(
        HOME_STRETCH,
        [5, 3],
        [
          [5, 5],
          [3, 3],
        ],
        (result) => result.sides[0][OFF]! >= 2,
        'Use the 5 on a checker on your 5-point, and the 3 on a checker on your 3-point. Both go off.',
      ),
      praise: 'Two checkers off the board.',
    },
    {
      say: 'Here nobody is left on your 6-point or 5-point. A big number may then be used on your highest checker.',
      position: LOW_HOME,
      task: chooseTask(
        'You roll a 6, and your highest checkers are on the 4-point. What do you do?',
        [
          'Bear off a checker from the 4-point',
          'You cannot use the 6 at all',
          'Move a checker up to the 6-point',
        ],
        0,
        'When nothing stands on the point the die names, and nothing is higher, take off a checker from your highest point.',
      ),
      praise: 'Right: the highest point takes the big number.',
    },
    {
      say: 'Now a 6 and a 1: the 6 bears off from your highest point, and the 1 takes a checker off your 1-point.',
      position: LOW_HOME,
      task: playTask(
        LOW_HOME,
        [6, 1],
        [
          [4, 6],
          [1, 1],
        ],
        (result) => result.sides[0][OFF]! >= 2,
        'Use the 6 to take a checker off the 4-point, and the 1 to take one off the 1-point. Try to get two off.',
      ),
      praise: 'Two more gone.',
    },
    {
      say: 'One checker is still outside your home board, on the 7-point. Count carefully.',
      position: ONE_STRAGGLER,
      task: chooseTask(
        'Can you bear off while a checker is still on your 7-point?',
        [
          'No: bring every checker into the home board first',
          'Yes, if you roll a 6',
          'Yes, with any double',
        ],
        0,
        'All fifteen checkers must be on points 1 to 6 before any may be borne off.',
      ),
      praise: 'Home first, then off.',
    },
  ],
};

/** Two checkers left for you; the rival has taken none off. */
const LAST_TWO = positionFrom({ 3: 1, 2: 1 }, { 13: 5, 10: 3, 8: 2, 7: 3, 6: 2 });
const GAMMON_WON = resultOf(LAST_TWO, [
  [3, 3],
  [2, 2],
]);
/** The rival has a checker on the bar when you finish: a backgammon. */
const LAST_TWO_RIVAL_ON_BAR = positionFrom({ 2: 1, 1: 1 }, { 25: 1, 13: 5, 10: 3, 8: 3, 6: 3 });
const BACKGAMMON_WON = resultOf(LAST_TWO_RIVAL_ON_BAR, [
  [2, 2],
  [1, 1],
]);

/** Lesson 6: gammons. */
const gammons: Lesson = {
  id: 'gammons',
  number: 6,
  title: 'Gammons',
  blurb: 'Win big: a gammon counts double, a backgammon triple.',
  steps: [
    {
      say: 'Only two of your checkers are left, and the rival has not taken one off yet. If you win now, it is a gammon, and a gammon counts double.',
      position: LAST_TWO,
      task: { kind: 'look', highlight: [3, 2] },
    },
    {
      say: 'Take your last two checkers off with a 3 and a 2.',
      position: LAST_TWO,
      task: playTask(
        LAST_TWO,
        [3, 2],
        [
          [3, 3],
          [2, 2],
        ],
        allBorneOff,
        'The 3 takes the checker off the 3-point and the 2 takes the other off the 2-point. Get both off.',
      ),
      praise: 'All fifteen off.',
    },
    {
      say: 'You finished before the rival bore off a single checker. That is the gammon.',
      position: GAMMON_WON,
      task: chooseTask(
        'With the cube at 1, how many match points is this win worth?',
        ['2 points: a gammon doubles it', '1 point', '3 points'],
        0,
        'A plain win is 1 point. A gammon, with no checker borne off by the loser, counts twice that.',
      ),
      praise: 'Two points for the gammon.',
    },
    {
      say: 'There is an even bigger win. If the rival still has a checker on the bar, or in your home board, when you finish, it is a backgammon: triple.',
      position: LAST_TWO_RIVAL_ON_BAR,
      task: { kind: 'look', highlight: [2, 1] },
    },
    {
      say: 'Bear off your last two checkers, with a 2 and a 1, while the rival is stuck on the bar.',
      position: LAST_TWO_RIVAL_ON_BAR,
      task: playTask(
        LAST_TWO_RIVAL_ON_BAR,
        [2, 1],
        [
          [2, 2],
          [1, 1],
        ],
        allBorneOff,
        'The 2 takes a checker off the 2-point and the 1 takes a checker off the 1-point.',
      ),
      praise: 'Out, with the rival still on the bar.',
    },
    {
      say: 'The rival never got back in. Count the points.',
      position: BACKGAMMON_WON,
      task: chooseTask(
        'With the cube at 1, how many match points is a backgammon worth?',
        ['3 points', '2 points', '1 point'],
        0,
        'Single win 1, gammon 2, backgammon 3: each step up adds one.',
      ),
      praise: 'Three points, the biggest win there is.',
    },
  ],
};

/** An even race: the same layout both ways, so neither side is ahead. */
const LEVEL_RACE = positionFrom(
  { 13: 3, 10: 3, 8: 3, 6: 3, 4: 3 },
  { 13: 3, 10: 3, 8: 3, 6: 3, 4: 3 },
);
/** The rival is nearly home and you are far behind: a clear pass. */
const FAR_BEHIND = positionFrom({ 20: 3, 18: 3, 16: 3, 14: 3, 12: 3 }, { 1: 4, 2: 4, 3: 4, 4: 3 });
const ALMOST_OUT = positionFrom({ 2: 1, 1: 1 }, { 13: 2, 10: 2, 8: 3, 6: 3, 4: 3 });

/** Lesson 7: the cube, in match points. */
const theCube: Lesson = {
  id: 'the-cube',
  number: 7,
  title: 'The cube',
  blurb: 'Offer it, take it or pass it: the cube doubles what a game is worth.',
  steps: [
    {
      say: 'The cube doubles how many match points this game is worth. It starts in the middle at 1. Before you roll, you may offer it, and the rival takes it or passes.',
      position: LEVEL_RACE,
      cube: { value: 1, owner: null },
      task: { kind: 'look' },
    },
    {
      say: 'Now the rival offers you the cube in a level race. Take it and the game is worth 2. Pass and you give up the game and lose 1 point. A good rule: take when you would win at least one game in four.',
      position: LEVEL_RACE,
      cube: { value: 1, owner: null },
      task: chooseTask(
        'The rival offers the cube. Take or pass?',
        ['Take: your chances are good', 'Pass: give up the game'],
        0,
        'The race is level, so you win about half the time. Passing would throw that away: take it.',
      ),
      praise: 'Good take. The cube is turned to 2 and now sits on your side.',
    },
    {
      say: 'You took, so the game is worth 2 and the cube is on your side. Play on: bring two checkers down from the 13-point, one with each die.',
      position: LEVEL_RACE,
      cube: { value: 2, owner: 0 },
      task: playTask(
        LEVEL_RACE,
        [6, 5],
        [
          [13, 6],
          [13, 5],
        ],
        (result) => result.sides[0][13] === 1,
        'Use the 6 on one checker from the 13-point and the 5 on another, so two come down together.',
      ),
      praise: 'Two builders on their way.',
    },
    {
      say: 'The cube stays with whoever took it, so only that side may offer it back.',
      position: LEVEL_RACE,
      cube: { value: 2, owner: 0 },
      task: chooseTask(
        'The cube is on your side at 2. Who may offer it next?',
        ['Only you', 'Only the rival', 'Either of you'],
        0,
        'You took the cube, so it is yours until you offer it back. Offering it again would make the game worth 4.',
      ),
      praise: 'Yes. It is yours to turn, if you ever want to.',
    },
    {
      say: 'Now the rival offers the cube again, but your checkers are far behind and theirs are nearly home. Passing ends the game, and the rival scores 1 point, the value before the offer.',
      position: FAR_BEHIND,
      cube: { value: 1, owner: null },
      task: chooseTask(
        'The rival offers the cube. Take or pass?',
        ['Pass: you are far behind', 'Take: the game is still on'],
        0,
        'Count the pips: you have a very long way to go and they have almost none. You will almost never win, so pass.',
      ),
      praise: 'A sensible pass: you lose 1 point, not 2.',
    },
    {
      say: 'Back in the game with the cube at 2 on your side. Take your last two checkers off with a 2 and a 1. A win with the cube at 2 counts 2 match points.',
      position: ALMOST_OUT,
      cube: { value: 2, owner: 0 },
      task: playTask(
        ALMOST_OUT,
        [2, 1],
        [
          [2, 2],
          [1, 1],
        ],
        allBorneOff,
        'The 2 takes a checker off the 2-point and the 1 takes a checker off the 1-point.',
      ),
      praise: 'Out! That win is worth 2 match points, because the cube said 2.',
    },
    {
      say: 'Homeward switches the cube off in Learn, and in the Crawford game of a match: the game right after a side is one point short of winning. Other games of a longer match have it.',
      position: START,
      cube: { value: 1, owner: null },
      task: { kind: 'look' },
    },
  ],
};

/** A blot on the bar point, six pips from the rival's back checkers on your 1-point. */
const BAR_POINT_BLOT = positionFrom(
  { 24: 2, 13: 4, 8: 3, 7: 1, 6: 5 },
  { 24: 2, 13: 5, 8: 3, 6: 5 },
);
const FIVE_PRIME = positionFrom(
  { 24: 1, 13: 4, 7: 2, 6: 2, 5: 2, 4: 2, 3: 2 },
  { 24: 2, 13: 5, 8: 3, 6: 5 },
);
const AHEAD_IN_RACE = positionFrom(
  { 24: 1, 13: 3, 10: 3, 8: 3, 6: 3, 4: 2 },
  { 24: 2, 13: 5, 8: 3, 6: 5 },
);

/** Lesson 8: strategy. */
const strategy: Lesson = {
  id: 'strategy',
  number: 8,
  title: 'Strategy basics',
  blurb: 'Make points, keep blots out of range, build a prime, run when ahead.',
  steps: [
    {
      say: 'Good players make points: two or more checkers together are safe and block the rival. The most useful are your 5-point and your bar point, the 7.',
      position: START,
      task: { kind: 'look', highlight: [5, 7] },
    },
    {
      say: 'You roll a 3 and a 1. Make your 5-point: one checker from the 8 and one from the 6 both go to the 5.',
      position: START,
      task: playTask(
        START,
        [3, 1],
        [
          [8, 3],
          [6, 1],
        ],
        holds(5),
        'Move one checker 3 from the 8-point to the 5, and one checker 1 from the 6-point to the 5.',
      ),
      praise: 'The 5-point: the best point on the board.',
    },
    {
      say: 'Careful with blots. Your lone checker on the 7 is exactly 6 pips from the rival back checkers on your 1-point: one 6 hits it. Cover it with a 6 from your 13.',
      position: BAR_POINT_BLOT,
      task: playTask(
        BAR_POINT_BLOT,
        [6, 1],
        [
          [13, 6],
          [8, 1],
        ],
        holds(7),
        'Bring a checker 6 from your 13-point to the 7-point, next to the lone checker, and it is safe.',
      ),
      praise: 'Covered. A blot within six pips of the enemy is a target; yours is gone.',
    },
    {
      say: 'Points side by side make a prime: a wall the rival cannot walk through. The longer the wall, the harder to escape; six in a row cannot be jumped at all.',
      position: FIVE_PRIME,
      task: { kind: 'look', highlight: [3, 4, 5, 6, 7] },
    },
    {
      say: 'You are well ahead in the race, 143 pips to 167, with just one checker still on your 24-point. That is the plan to follow.',
      position: AHEAD_IN_RACE,
      task: chooseTask(
        'You lead the race. What is the plan?',
        [
          'Run the back checker home before it gets trapped',
          'Keep it back to wait for a hit',
          'Leave it and move the others only',
        ],
        0,
        'When you are ahead you want a plain race with no fighting. Get the last back checker out.',
      ),
      praise: 'When ahead, run for home.',
    },
    {
      say: 'A 6 and a 5: run that back checker from the 24 all the way to your 13-point, where friends wait.',
      position: AHEAD_IN_RACE,
      task: playTask(
        AHEAD_IN_RACE,
        [6, 5],
        [
          [24, 6],
          [18, 5],
        ],
        (result) => result.sides[0][24] === 0,
        'Move the checker on your 24-point 6 to the 18, then 5 more to the 13.',
      ),
      praise: 'Out and safe.',
    },
  ],
};

interface Beat {
  readonly dice: Dice;
  readonly say: string;
  readonly answer: readonly Move[];
  /** Other plays worth as much as the answer for this lesson's point. */
  readonly alsoGood?: readonly (readonly Move[])[];
  /** Any play with this property counts, besides the answer and the others above. */
  readonly property?: (result: Position) => boolean;
  readonly nudge: string;
  readonly praise: string;
  readonly rival?: { readonly dice: Dice; readonly moves: readonly Move[] };
}

const GUIDED_BEATS: readonly Beat[] = [
  {
    dice: [4, 2],
    say: "Let's play a short game together. I choose the dice. If you pick another good play, we carry on from the book move so we stay together. A 4 and a 2: make your 4-point.",
    answer: [
      [8, 4],
      [6, 2],
    ],
    alsoGood: [
      [
        [24, 4],
        [13, 2],
      ],
    ],
    nudge:
      'Make a point: bring one checker from the 8-point and one from the 6-point down to the 4.',
    praise: 'Two on the 4-point: a solid start.',
    rival: {
      dice: [5, 2],
      moves: [
        [13, 5],
        [24, 2],
      ],
    },
  },
  {
    dice: [3, 3],
    say: 'The rival split their back checkers and left a blot on your 3-point. Double 3s: hit it, and bring a second checker from your 6-point to cover.',
    answer: [
      [6, 3],
      [6, 3],
      [13, 3],
      [13, 3],
    ],
    property: (result) => hitsSomething(result) && holds(3)(result),
    nudge:
      'Move two checkers from your 6-point onto the 3-point: the first hits the blot, the second covers it.',
    praise: 'Hit and covered: the rival is on the bar.',
    rival: {
      dice: [4, 2],
      moves: [
        [25, 2],
        [13, 4],
      ],
    },
  },
  {
    dice: [6, 3],
    say: 'The rival came in on your 2-point. Your bar point, the 7, is empty and you have spare checkers: make it with a 6 and a 3.',
    answer: [
      [13, 6],
      [10, 3],
    ],
    property: holds(7),
    nudge: 'A 6 from the 13-point and a 3 from the 10-point meet on the 7.',
    praise: 'The bar point is made.',
    rival: {
      dice: [5, 1],
      moves: [
        [13, 5],
        [9, 1],
      ],
    },
  },
  {
    dice: [4, 4],
    say: 'What a roll: double 4s. Walk both spare checkers from the 13-point down 4 and 4 again, and they meet on the 5. That makes six points in a row.',
    answer: [
      [13, 4],
      [9, 4],
      [13, 4],
      [9, 4],
    ],
    property: holds(5),
    nudge:
      'Each checker on your 13-point moves 4 and then 4 again, ending together on the 5-point.',
    praise: 'A full prime: six points in a row, 3 to 8.',
    rival: {
      dice: [3, 2],
      moves: [
        [8, 3],
        [6, 2],
      ],
    },
  },
  {
    dice: [4, 3],
    say: 'The rival cannot get past your wall, and they have left two blots. A 4 and a 3 let each of your back checkers hit one.',
    answer: [
      [24, 4],
      [24, 3],
    ],
    property: hitsSomething,
    nudge:
      'A 4 takes one back checker from the 24 to the 20, and a 3 takes the other to the 21. Each hits a blot.',
    praise: 'Two hits at once.',
    rival: { dice: [6, 5], moves: [] },
  },
  {
    dice: [3, 2],
    say: 'The rival rolled 6 and 5 and could not enter: your closed points shut both numbers. Now bring both stragglers to safety together, with a 3 and a 2.',
    answer: [
      [21, 3],
      [20, 2],
    ],
    property: holds(18),
    nudge:
      'The checker on the 21 moves 3 to the 18; the one on the 20 moves 2 to the 18. Together they are safe.',
    praise: 'Both home free.',
    rival: {
      dice: [2, 1],
      moves: [
        [25, 2],
        [25, 1],
      ],
    },
  },
];

/**
 * Builds lesson 9 from its script: each position comes from the one before by the player's
 * answer and the rival's reply, so a player who picks another accepted play still meets the
 * book position on the next step.
 */
function guidedSteps(): LessonStep[] {
  const steps: LessonStep[] = [];
  let position = START;
  for (const beat of GUIDED_BEATS) {
    const answerSteps = stepsOf(position, 0, beat.answer);
    const afterPlayer = applySteps(position, 0, answerSteps);
    const accepted = endsLike(position, beat.answer, ...(beat.alsoGood ?? []));
    const reply = beat.rival && {
      dice: beat.rival.dice,
      steps: stepsOf(afterPlayer, 1, beat.rival.moves),
    };
    steps.push({
      say: beat.say,
      position,
      task: {
        kind: 'play',
        dice: beat.dice,
        answer: answerSteps,
        accepts: beat.property ? anyOf(accepted, beat.property) : accepted,
        nudge: beat.nudge,
      },
      praise: beat.praise,
      ...(reply ? { rivalReply: reply } : {}),
    });
    position = reply ? applySteps(afterPlayer, 1, reply.steps) : afterPlayer;
  }
  steps.push({
    say: 'Look what you built: a six-point prime, a double hit and your stragglers home free, with the rival stuck behind the wall. That is backgammon in one game.',
    position,
    task: { kind: 'look', highlight: [3, 4, 5, 6, 7, 8] },
  });
  return steps;
}

const guidedGame: Lesson = {
  id: 'guided-game',
  number: 9,
  title: 'A guided game',
  blurb: 'Play a short game with the teacher: dice chosen, ideas shown.',
  steps: guidedSteps(),
};

export const LESSONS: readonly Lesson[] = [
  theBoard,
  moving,
  doubles,
  hitting,
  bearingOff,
  gammons,
  theCube,
  strategy,
  guidedGame,
];
