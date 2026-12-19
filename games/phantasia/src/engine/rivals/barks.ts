import type { PersonalityId } from './types';

/** The moments of a meeting a rival has something to say about. */
export type BarkKind = 'greet' | 'trade' | 'news' | 'challenge' | 'walk-on' | 'spared' | 'robbed';

type Lines = readonly [string, string, string];

/** Three short lines per personality per kind, all-ages and never cruel. {name} is the rival's. */
export const BARKS: Record<PersonalityId, Record<BarkKind, Lines>> = {
  proud: {
    greet: [
      'Well met. You may walk beside the best traveller in these parts.',
      'Ah. Another wanderer. Do try to keep up.',
      'I am {name}. You will have heard of me. If not, you will.',
    ],
    trade: [
      'My wares are the best on the road, and priced to match.',
      'I seldom sell, but for you I shall make room in my pack.',
      'Take your pick. Quality like this does not come twice.',
    ],
    news: [
      'I hear things first. Listen well.',
      'Very few are told what I am about to tell you.',
      'News? Naturally. Try not to look so impressed.',
    ],
    challenge: [
      'A duel! At last, someone with spirit.',
      'You wish to test me? Then draw, and learn.',
      'Very well. Do not say I did not warn you.',
    ],
    'walk-on': [
      'Hmph. Walk on, then. I had much to say.',
      'You pass me by? Bold. Or foolish.',
      'Off you go. The road is wide, but I am wider.',
    ],
    spared: [
      'You spare me? I will not forget it. Nor will I enjoy remembering.',
      'Fairly done. Next time the road will remember me better.',
      'My pride is bruised, my pack is whole. A strange mercy.',
    ],
    robbed: [
      'You will regret that purse. I shall see to it.',
      'My gold! Hold on to it. I will be back for it.',
      'A fine trick. Make the most of it.',
    ],
  },
  greedy: {
    greet: [
      'Hello, friend. Friends are the best customers.',
      'Good day! Is that a heavy purse, or are you just pleased to see me?',
      'Ah, a fellow traveller. Tell me, do you have gold?',
    ],
    trade: [
      'A bargain, just for you. Only slightly more than a bargain.',
      'I have what you need, and a price you will almost like.',
      'Business! My favourite word after "more".',
    ],
    news: [
      'News costs nothing. Well, almost nothing. Today it is free.',
      'I heard this from a man who sold me a fine hat. Listen.',
      'A little rumour, fresh from the coin-counting.',
    ],
    challenge: [
      'A duel? Is there a prize? There had better be a prize.',
      'Oh, very well. But I expect your purse in return.',
      'You are lucky I like a fair contest. And your coins.',
    ],
    'walk-on': [
      'Going so soon? I had a lovely offer.',
      'Fine, fine. The money will keep. So will I.',
      'Walk on. I will count my coins instead.',
    ],
    spared: [
      'You let me keep my purse? You are my favourite person today.',
      'Merciful! I would pay for that, but I would rather not.',
      'I owe you one. I do not say that often, so mark it.',
    ],
    robbed: [
      'My coins! Every one of them was named.',
      'You took it all? Remarkable. Very rude, but remarkable.',
      'I will earn it back. With interest. Yours.',
    ],
  },
  honourable: {
    greet: [
      'Well met, traveller. The road is kinder with company.',
      'Good day to you. May your path be clear and your pack light.',
      'Greetings. I am {name}, and glad of a friendly face.',
    ],
    trade: [
      'A fair price for a fair trade. That is the only kind I make.',
      'Take what you need. I will ask only what it is worth.',
      'My goods are honest, and so is my price.',
    ],
    news: [
      'I will tell you exactly what I know, no more and no less.',
      'Here is what I have heard, and I give you my word it is true.',
      'News from the road, plainly spoken.',
    ],
    challenge: [
      'You ask for a duel. Then let it be fair, and let it be clean.',
      'I accept. May the better traveller win.',
      'Honour demands I say yes. Mind your guard.',
    ],
    'walk-on': [
      'Safe travels, then. Another time.',
      'Of course. The road waits for no one.',
      'Walk on, friend. I will remember the courtesy.',
    ],
    spared: [
      'You showed mercy. I will repay it. That is a promise.',
      'A kind hand when you did not have to. Thank you.',
      'I owe you a debt of honour, and I always pay.',
    ],
    robbed: [
      'You took my purse. It is within your rights, but a heavy one.',
      'It is done. I do not forget a hard hand.',
      'Keep it, then. I only hope it weighs on you gently.',
    ],
  },
  cautious: {
    greet: [
      'Oh! Hello. You startled me. Just a little.',
      'Hello there. Are you friendly? I am only asking.',
      'Good day. I was checking the path. It is fine. Mostly.',
    ],
    trade: [
      'I carry a few things, in case. Would you like some?',
      'Better to be prepared, I always say. Here, have a look.',
      'Take what you need. I packed for three days.',
    ],
    news: [
      'I heard something. I think it is true. I checked twice.',
      'Be careful with this, but here is what I know.',
      'Rumour has it. I would not ignore it.',
    ],
    challenge: [
      'A duel? Are you sure? Oh dear. Very well, but gently.',
      'I would rather not. But I will, and carefully.',
      'Fine. I checked my boots first. I am ready.',
    ],
    'walk-on': [
      'Oh, good. I mean, safe travels!',
      'Take care out there. Really, take care.',
      'Yes, of course. I will just stand over here for a bit.',
    ],
    spared: [
      'Thank you! I mean it, and I will tell my feet to thank you too.',
      'You are kinder than the road. That is saying something.',
      'I will keep out of your way. As a thank-you.',
    ],
    robbed: [
      'My purse! I had it lined up and everything.',
      'That was rather frightening. I shall stay far off now.',
      'Please do not do that again. I am saying it politely.',
    ],
  },
  reckless: {
    greet: [
      'Ha! A new face! What are we fighting today?',
      'Hello, hello! Quick, tell me something exciting.',
      'There you are! I was hoping for company, or trouble. Either will do.',
    ],
    trade: [
      'Take what you like! I will find more. I always do.',
      'Buy, buy! The sooner you leave, the sooner I find a fight.',
      'Have a look. Do not take too long, I am restless.',
    ],
    news: [
      'Oh, I heard a thing! Probably true! Mostly!',
      'Here is a rumour. I ran past it, but I saw enough.',
      'Listen quick, I am about to go somewhere dangerous.',
    ],
    challenge: [
      'A duel! Yes! Yes yes yes!',
      'Finally, someone asks the right question!',
      'Ready when you are. Actually, I was ready before.',
    ],
    'walk-on': [
      'Boring! But safe travels, I suppose.',
      'Fine, off you go. I will pick a fight with the hill.',
      'No duel? Next time, then. I will be the one with the big grin.',
    ],
    spared: [
      'Ha! You let me go! Best fight of the week!',
      'Spared! I like you. Let us do that again sometime.',
      'Fair play! I will return the favour, probably loudly.',
    ],
    robbed: [
      'Ow! Good one! I will get you next time.',
      'You got my purse! I am almost impressed.',
      'Take it, take it. I will win it back with a shout.',
    ],
  },
  scheming: {
    greet: [
      'Why, hello. What a fortunate coincidence. Truly.',
      'Ah, friend. Or are you? Time will tell.',
      'I was hoping we would meet. Entirely by chance.',
    ],
    trade: [
      'A private arrangement, between you and me. Only us.',
      'I can offer you something quite special. Quite.',
      'Take it, and no questions. I will ask a few later.',
    ],
    news: [
      'Here is a little secret. I shall trust you with it.',
      'You did not hear this from me. Not that I would lie.',
      'A whisper for your ear alone. Is it true? Who can say.',
    ],
    challenge: [
      'A duel. How very direct. I do like surprises.',
      'Oh, if you insist. Of course I will.',
      'Very well. Though I wonder who gains most from this.',
    ],
    'walk-on': [
      'Of course, of course. Another time. I will be around.',
      'You leave? How disappointing. How very well.',
      'Walk on. I am sure we will meet again. I will see to it.',
    ],
    spared: [
      'How generous. I shall think about that for a very long while.',
      'You spare me. Interesting. I will remember. Fondly. Possibly.',
      'Mercy! How kind. How very, very kind.',
    ],
    robbed: [
      'A purse, gone. Noted. Everything is noted.',
      'Well played. I never forget a good move, or who made it.',
      'Take it. It will cost you more than you think.',
    ],
  },
  kindly: {
    greet: [
      'Hello, dear traveller! You look like you could use a biscuit.',
      'Well met! The sun is nicer with company.',
      'Oh, a friend! Come, sit a moment. Or walk, if you like.',
    ],
    trade: [
      'Take whatever helps. Pay what you can. I am not fussy.',
      'I would give it to you, but my pack insists on a little coin.',
      'Here you are, dear. Mind how you go.',
    ],
    news: [
      'I heard something that might help you. Let me tell you.',
      'Here is what I know, and I hope it does you good.',
      'A kind word and a true rumour. Free, both.',
    ],
    challenge: [
      'A duel? Oh my. Well, if we must, let us be gentle.',
      'I would rather share tea, but I will take up the sword.',
      'Very well. No hard feelings. Truly, none.',
    ],
    'walk-on': [
      'Safe travels, dear! Eat something on the way.',
      'Off you go, then. I will wave until you are out of sight.',
      'Of course. May the road be gentle.',
    ],
    spared: [
      'Thank you for your kindness. I will carry it with me.',
      'That was a good deed. It made my whole day.',
      'I will not forget this. Kindness comes back round.',
    ],
    robbed: [
      'Oh, my purse. Well, I hope you need it more than I do.',
      'That was a bit sharp, dear. But I shall not hold it long.',
      'Keep it. I have a good heart and a second purse.',
    ],
  },
  wandering: {
    greet: [
      'Oh, hello. Where was I going? Never mind, hello.',
      'Hello! The road led me here, so it must be good luck.',
      'Hi there. I am {name}. I think. Yes, {name}.',
    ],
    trade: [
      'I have things in my pack. Some of them are useful.',
      'Take what you need. I will find my way without it.',
      'Look through it, I forget what is in there myself.',
    ],
    news: [
      'I heard something. Or I dreamed it. It was a good dream.',
      'Let me think. Yes! Here is what I heard.',
      'News from the road. The road talks a lot.',
    ],
    challenge: [
      'A duel? Sure. It is something to do on the way.',
      'Oh, all right. I was only going nowhere in particular.',
      'Why not? Let us see who the road favours.',
    ],
    'walk-on': [
      'Safe travels. I will probably see you again, or someone like you.',
      'Bye, then! Wait, which way was I going?',
      'Sure. The road is long enough for both of us.',
    ],
    spared: [
      'Thanks! I will forget the sting by supper, but not the gesture. Maybe.',
      'You let me go. Nice. What was I doing again?',
      'That was kind. I might remember it for a day or two.',
    ],
    robbed: [
      'My purse! Where did it go? Oh, there. Never mind.',
      'You took it. I forgive you. Most of me does.',
      'Easy come, easy go. Mostly go.',
    ],
  },
};

/** The line for a moment, picked by `draw` (a value in [0, 1)), with the rival's name filled in. */
export function bark(
  personality: PersonalityId,
  kind: BarkKind,
  name: string,
  draw: number,
): string {
  const lines = BARKS[personality][kind];
  const line = lines[Math.min(lines.length - 1, Math.floor(draw * lines.length))]!;
  return line.replaceAll('{name}', name);
}
