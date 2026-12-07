/**
 * What Ray says. Our own words throughout: wry, warm, never mean, all ages. The subject quips
 * after a wrong answer live in each bank (`@quip`); these are the show's own lines. A line is
 * never repeated twice in a row from the same set.
 */

const recent = new Map<string, string>();

function pick(set: string, lines: readonly string[]): string {
  const last = recent.get(set);
  const fresh = lines.length > 1 ? lines.filter((line) => line !== last) : lines;
  const line = fresh[Math.floor(Math.random() * fresh.length)]!;
  recent.set(set, line);
  return line;
}

export const lines = {
  welcome: (dark: boolean) =>
    pick(
      'welcome',
      dark
        ? [
            'Good evening, night owls, and welcome to Either Way!',
            'It’s late, the lights are low, and the questions go both ways.',
            'Welcome back to the Late Night Show. Coffee’s in the green room.',
          ]
        : [
            'Good afternoon, and welcome to Either Way!',
            'Welcome to the Daytime Show, where every question has a back.',
            'Lovely to see you. The board is warm and so is the audience.',
          ],
    ),

  page: {
    classic: () =>
      pick('page-classic', [
        'Pick a subject. Any subject. Well — one of these.',
        'Two columns, one direction. Choose wisely, or choose quickly.',
      ]),
    learn: () =>
      pick('page-learn', [
        'The wall fills as you learn. Missed ones come back. I make sure of it.',
        'Learn mode: I ask again what slipped away, until it doesn’t.',
      ]),
    blitz: () =>
      pick('page-blitz', [
        'Sixty seconds. Every subject. No dawdling.',
        'Blitz! Fast fingers, faster brain.',
      ]),
    party: () =>
      pick('page-party', [
        'Up to four at the podiums. Take turns, be kind, keep score.',
        'A party! I’ll host. You bring the answers.',
      ]),
    daily: () =>
      pick('page-daily', [
        'Ten questions, the same for everyone today. No pressure.',
        'Today’s ten. Everybody gets the same ones. Even me.',
      ]),
    help: () => 'Here’s how the show works.',
    settings: () => 'Adjust the show to taste.',
  },

  start: (subject: string) =>
    pick('start', [
      `${subject}! Let’s begin.`,
      `Tonight’s subject: ${subject}.`,
      `${subject}. Fingers on keys, please.`,
    ]),

  right: () =>
    pick('right', [
      'Correct!',
      'That’s the one.',
      'Right you are.',
      'Spot on.',
      'Yes! The board agrees.',
      'Nicely done.',
      'Exactly right.',
    ]),

  rightAfterTries: () =>
    pick('right-tries', ['Got there!', 'Persistence pays.', 'Third time’s the charm. Or fourth.']),

  forgiven: (meant: string) => `Accepted — did you mean “${meant}”?`,

  wrong: () =>
    pick('wrong', [
      'Not quite. Try again?',
      'Hmm. Have another go.',
      'The board says no. Politely.',
      'Not that one.',
    ]),

  otherAnswer: (other: string) =>
    pick('other', [
      `“${other}” is a right answer — to a different question.`,
      `“${other}”? Right answer, wrong question.`,
    ]),

  reveal: (answer: string) =>
    pick('reveal', [
      `It was ${answer}.`,
      `The answer: ${answer}. Now you know.`,
      `${answer}. Tuck that one away.`,
    ]),

  flip: () =>
    pick('flip', ['Other way round!', 'Flip it!', 'And now… backwards.', 'Turn the board!']),

  cannotFlip: () => 'This pair only goes one way round in this mode.',

  streak: (count: number) =>
    pick('streak', [
      `${count} in a row! Lights, please!`,
      `${count} straight! The lighting crew is thrilled.`,
      `That’s ${count}! Somebody hit the chaser lights.`,
    ]),

  blitzGo: () => pick('blitz-go', ['Sixty seconds, starting… now!', 'Clock’s running. Go!']),
  blitzLast: () => pick('blitz-last', ['Ten seconds!', 'Ten seconds left!']),
  blitzEnd: (rights: number) =>
    rights >= 20
      ? `Time! ${rights} right — astonishing.`
      : rights >= 10
        ? `Time! ${rights} right. Very respectable.`
        : `Time! ${rights} right. The clock wins this one.`,

  turn: (name: string) =>
    pick('turn', [
      `${name}, you’re up.`,
      `${name}, the floor is yours.`,
      `Over to ${name}.`,
      `${name}, this one’s for you.`,
    ]),

  partyWinner: (name: string) => `And the winner is… ${name}!`,
  partyTie: (names: string) => `A tie at the top: ${names}!`,

  dailyGo: () =>
    pick('daily-go', ['Today’s ten. Here we go.', 'Ten questions. Same for everyone.']),
  dailyPerfect: () => 'Ten out of ten. I’m… genuinely moved.',
  dailyEnd: (rights: number) =>
    rights >= 8
      ? `${rights} out of ten. Splendid.`
      : rights >= 5
        ? `${rights} out of ten. Respectable, and tomorrow’s another ten.`
        : `${rights} out of ten. The board is fickle; come back tomorrow.`,

  learnGo: () => pick('learn-go', ['Let’s learn some.', 'Lesson time. I’ll be gentle.']),
  learnDone: (percent: number) => `Mastery is at ${percent} %. It’ll keep.`,

  roundOver: () =>
    pick('round-over', [
      'And that’s the round!',
      'Pencils down!',
      'That’s the lot. Scores, please!',
    ]),

  classicEnd: (percent: number) =>
    percent === 100
      ? 'A perfect round!'
      : percent >= 80
        ? 'Strong round!'
        : percent >= 50
          ? 'A fair round.'
          : 'A round to learn from.',
} as const;
