/**
 * Our names for the original's 100 creatures, in the order of its monster table, with the body
 * plan the creature kit builds each from and a line for the Bestiary. Written for Ringward: names
 * from public-domain folklore and Lewis Carroll stay, every name from the original's literary
 * sources and from other games is replaced, and the two insults are dropped (§3.9). The numbers live in
 * `monster-stats.ts`; this file never repeats a name from the original's sources that we changed.
 */

export type BodyPlan =
  | 'quadruped'
  | 'biped'
  | 'serpent'
  | 'bird'
  | 'insect'
  | 'blob'
  | 'water-spirit'
  | 'giant'
  | 'humanoid';

export type MonsterName =
  | { name: string; plan: BodyPlan; note: string }
  | {
      /** Why the entry never appears; the engine draws again when it lands here. */ dropped: string;
    };

export const MONSTER_NAMES: readonly MonsterName[] = [
  {
    name: 'Water leaper',
    plan: 'quadruped',
    note: 'Hops from lily pad to lily pad and never lands where you expected.',
  }, // 0
  {
    name: 'Leech',
    plan: 'blob',
    note: 'Clings on out of sheer persistence; it is very patient about leaving.',
  }, // 1
  {
    name: 'Urisk',
    plan: 'humanoid',
    note: 'A shaggy hill-dweller who tidies the hearth overnight for a bowl of cream.',
  }, // 2
  {
    name: 'Shellycoat',
    plan: 'water-spirit',
    note: 'Wears a coat of river shells that clack softly when it swims past.',
  }, // 3
  {
    name: 'Naiad',
    plan: 'water-spirit',
    note: 'A pool nymph who shares her spring and expects a good riddle in return.',
  }, // 4
  {
    name: 'Nixie',
    plan: 'water-spirit',
    note: 'A water sprite who loves riddles far more than gold.',
  }, // 5
  {
    name: 'Glaistig',
    plan: 'humanoid',
    note: 'A green-clad lady of the glens who minds the sheep and keeps her secrets.',
  }, // 6
  {
    name: 'Mermaid',
    plan: 'water-spirit',
    note: 'Sings from the rocks and asks only for a good story in return.',
  }, // 7
  {
    name: 'Merman',
    plan: 'water-spirit',
    note: 'Grumbles about the tide, but always helps sailors home by morning.',
  }, // 8
  {
    name: 'Siren',
    plan: 'water-spirit',
    note: 'Sings so sweetly that boats drift off course; she lets anyone go who asks.',
  }, // 9
  {
    name: 'Lamprey',
    plan: 'serpent',
    note: 'An eel-like nibbler with a small sting; it steals a bite and swims off smug.',
  }, // 10
  {
    name: 'Tidewort',
    plan: 'blob',
    note: 'A reef-clinging blob that gossips in bubbles when it thinks nobody listens.',
  }, // 11
  {
    name: 'Kelpie',
    plan: 'quadruped',
    note: 'A water horse that offers a ride across the loch, if you keep your promises.',
  }, // 12
  {
    name: 'Aspidchelone',
    plan: 'giant',
    note: 'Mistaken for an island for centuries; it has excellent manners about being stood on.',
  }, // 13
  { dropped: 'An insult aimed at players, not a creature (§3.9)' }, // 14
  {
    name: 'Mossling',
    plan: 'blob',
    note: 'A green puddle from a damp corner that finds you very interesting. It is only a puddle.',
  }, // 15
  {
    name: 'Pixie',
    plan: 'humanoid',
    note: 'A mischievous flier who loves a tidy trick and a warm cup of tea.',
  }, // 16
  {
    name: 'Hedge adder',
    plan: 'serpent',
    note: 'Basks on warm stones by the hedge and hisses only if your boots come too close.',
  }, // 17
  {
    name: 'Cluricaun',
    plan: 'humanoid',
    note: 'A tiny cobbler who sneaks sips from your cellar; spring water sends it packing.',
  }, // 18
  {
    name: 'Imp',
    plan: 'humanoid',
    note: 'Small and cheeky; it swaps your socks and blames the draught.',
  }, // 19
  {
    name: 'Centipede',
    plan: 'insect',
    note: 'Counts its legs every morning and always finds one more than yesterday.',
  }, // 20
  {
    name: 'Shieldback beetle',
    plan: 'insect',
    note: 'Its shell shines like a polished shield; it guards the path and stares you down.',
  }, // 21
  {
    name: 'Fir Darrig',
    plan: 'humanoid',
    note: 'Dressed in fern and bramble, it plays tricks at dusk and vanishes at spring water.',
  }, // 22
  {
    name: 'Mirrorwarden',
    plan: 'humanoid',
    note: 'Trades your strengths for your weaknesses, then sends you back for a rematch.',
  }, // 23
  {
    name: 'Gnome',
    plan: 'humanoid',
    note: 'Digs quietly, keeps the best mushrooms for itself, then shares them with a wink.',
  }, // 24
  {
    name: 'Sprite',
    plan: 'humanoid',
    note: 'A bright little spirit that tidies its meadow every dawn before anyone wakes.',
  }, // 25
  {
    name: 'Lookalike',
    plan: 'blob',
    note: 'Looks like a chest of treasure, but the lid has opinions of its own.',
  }, // 26
  {
    name: 'Kobold',
    plan: 'humanoid',
    note: 'A mine-spirit with quick fingers; it returns what it took if you ask nicely.',
  }, // 27
  {
    name: 'Spider',
    plan: 'insect',
    note: 'Spins a web of perfect geometry and waits, patient as a clock.',
  }, // 28
  {
    name: 'Uldra',
    plan: 'humanoid',
    note: 'A forest folk who lend a tool to any kind visitor and expect it back clean.',
  }, // 29
  {
    name: 'Brushhowl',
    plan: 'quadruped',
    note: 'A scruffy pack scavenger that laughs at its own jokes and shares the leftovers.',
  }, // 30
  {
    name: 'Bogie',
    plan: 'humanoid',
    note: 'A bog-dweller who tugs at your boots and leaves them muddy, nothing worse.',
  }, // 31
  {
    name: 'Fachan',
    plan: 'humanoid',
    note: 'A one-eyed hopper that scatters the moment spring water touches it.',
  }, // 32
  { dropped: 'An insult aimed at players, not a creature (§3.9)' }, // 33
  {
    name: 'Thornback boar',
    plan: 'quadruped',
    note: 'A grumpy boar with thorns along its back; it charges, then forgets why.',
  }, // 34
  {
    name: 'Ghillie Dhu',
    plan: 'humanoid',
    note: 'A leaf-coated woodland fae who vanishes into the ferns at a sprinkle of spring water.',
  }, // 35
  {
    name: 'Bogle',
    plan: 'humanoid',
    note: 'Hides under bridges and loves a good startle; spring water sends it packing.',
  }, // 36
  {
    name: 'Bellcap',
    plan: 'blob',
    note: 'Rings a tiny alarm when you come near, and its big friend tends to come running.',
  }, // 37
  {
    name: 'Leafscuttler',
    plan: 'insect',
    note: 'Tidies the grove after every feast, quietly, on a great many little legs.',
  }, // 38
  {
    name: 'Trow',
    plan: 'humanoid',
    note: 'A hill trader who drives a fair bargain and will not take a gift he did not ask for.',
  }, // 39
  {
    name: 'Gloamhound',
    plan: 'quadruped',
    note: 'A dusk wolf who runs in a loyal pack and is kinder than its howl suggests.',
  }, // 40
  {
    name: 'Nectar swift',
    plan: 'bird',
    note: 'A quick little bird that sips flower nectar; a sticky, very fast visitor.',
  }, // 41
  {
    name: 'Rookflock',
    plan: 'bird',
    note: 'A noisy flock that repeats whatever it overhears in the square.',
  }, // 42
  {
    name: 'Killmoulis',
    plan: 'humanoid',
    note: 'A mill-spirit who keeps the wheel turning and dislikes spring water intensely.',
  }, // 43
  {
    name: 'Hob-goblin',
    plan: 'humanoid',
    note: 'A big-hearted hearth helper who would rather mend the roof than fight.',
  }, // 44
  {
    name: 'Unicorn',
    plan: 'quadruped',
    note: 'Its horn glows when you are kind; it lets you ride only if you ask.',
  }, // 45
  {
    name: 'Fenoderee',
    plan: 'humanoid',
    note: 'A shy Manx helper who works through the night for a bowl of cream.',
  }, // 46
  {
    name: 'Ogre',
    plan: 'giant',
    note: 'Big, loud and easily charmed by a riddle; it wants to be asked nicely.',
  }, // 47
  {
    name: 'Dodo',
    plan: 'bird',
    note: 'A plump, friendly bird that never learned to fly and is content about it.',
  }, // 48
  {
    name: 'Hydra',
    plan: 'serpent',
    note: 'Grows a new head when you cut one, so the sensible plan is to leave it be.',
  }, // 49
  {
    name: 'Hamadryad',
    plan: 'humanoid',
    note: 'A tree-spirit who lives in an old oak and asks for hush in the grove.',
  }, // 50
  {
    name: 'Bwca',
    plan: 'humanoid',
    note: 'A Welsh household sprite who tidies the cottage and dislikes spring water.',
  }, // 51
  {
    name: 'Hootbear',
    plan: 'quadruped',
    note: "A bear with an owl's opinions; it wakes at night and hoots about the weather.",
  }, // 52
  {
    name: 'Soot grandam',
    plan: 'humanoid',
    note: 'A soot-dusted grandmother who guards the chimney and scolds muddy boots.',
  }, // 53
  {
    name: 'Quivergel',
    plan: 'blob',
    note: 'A wobbling jelly that cushions every knock and bounces back politely.',
  }, // 54
  {
    name: 'Jubjub bird',
    plan: 'bird',
    note: 'Shrieks a warning, then forgets what it was warning about. Sensible, really.',
  }, // 55
  {
    name: 'Wichtlein',
    plan: 'humanoid',
    note: 'A little German house-helper who mends shoes overnight if you leave a crumb.',
  }, // 56
  {
    name: 'Cocodrill',
    plan: 'quadruped',
    note: 'An old-fashioned crocodile who prefers a good book to a good snack.',
  }, // 57
  {
    name: 'Troll',
    plan: 'giant',
    note: 'Regrows whatever you knock off; keep it chatting and it forgets to be grumpy.',
  }, // 58
  {
    name: 'Bonnacon',
    plan: 'quadruped',
    note: 'A bull with a truly dreadful smell; it trots off looking very pleased with itself.',
  }, // 59
  {
    name: 'Gargoyle',
    plan: 'quadruped',
    note: 'Stone on the rooftop by day, a sharp-eyed watchman after dark.',
  }, // 60
  {
    name: 'Chaladrius',
    plan: 'bird',
    note: 'A pale, gentle bird that sits beside the sick and turns away bad news.',
  }, // 61
  {
    name: 'Gwyllion',
    plan: 'humanoid',
    note: 'A mountain spirit who appears in the mist to set lost walkers right.',
  }, // 62
  {
    name: 'Crumbhound',
    plan: 'quadruped',
    note: 'Eats everything in the kitchen, then sleeps a week with its ears out.',
  }, // 63
  {
    name: 'Lampmoth',
    plan: 'insect',
    note: 'Circles lamps at dusk and lends its glow to anyone who keeps a light burning.',
  }, // 64
  {
    name: 'Glimmerfingers',
    plan: 'humanoid',
    note: 'Wants your shiny things badly and is only a little sorry when caught.',
  }, // 65
  {
    name: 'Fogshade',
    plan: 'humanoid',
    note: 'Drifts through the hall in grey and blurs the page until you blink twice.',
  }, // 66
  {
    name: 'Mirebelly',
    plan: 'blob',
    note: 'A large, sleepy bog-blob that gurgles contentedly through its whole dinner.',
  }, // 67
  {
    name: 'Phooka',
    plan: 'quadruped',
    note: 'A shapeshifting Irish horse that offers a ride and goes where it pleases.',
  }, // 68
  {
    name: 'Whirlsip',
    plan: 'giant',
    note: 'Spins through the hall sipping your sparks, then drifts off looking refreshed.',
  }, // 69
  {
    name: 'Tunnelweaver',
    plan: 'insect',
    note: 'Spins glittering tunnels; its bite makes you drowsy for a minute, no more.',
  }, // 70
  {
    name: 'Farwhisk',
    plan: 'humanoid',
    note: 'A wandering conjuror who whisks you to the far side of the map with a flourish.',
  }, // 71
  {
    name: 'Hoardmaw',
    plan: 'serpent',
    note: 'Sleeps on its gold and wakes only to be politely admired from a distance.',
  }, // 72
  {
    name: 'Cold-drake',
    plan: 'serpent',
    note: 'A frost-breathing drake that loves a chill and enjoys a good long chat.',
  }, // 73
  {
    name: 'Cinderscale',
    plan: 'serpent',
    note: 'Scales glow like a banked fire; it keeps the cave warm and the gold dry.',
  }, // 74
  {
    name: 'Deepcoil',
    plan: 'serpent',
    note: 'A great worm coiled under the hills that hums lullabies to its own treasure.',
  }, // 75
  {
    name: 'Pilferwing',
    plan: 'bird',
    note: 'A big winged thief who swoops off with half your hoard and a cheeky grin.',
  }, // 76
  {
    name: 'Bandersnatch',
    plan: 'quadruped',
    note: 'Snatches at loose sleeves and sulks when you tug back. Keep your scarf tucked.',
  }, // 77
  {
    name: 'Harpy',
    plan: 'bird',
    note: 'A cheeky winged singer who swoops for a crust and sings about her triumph.',
  }, // 78
  {
    name: 'Tigris',
    plan: 'quadruped',
    note: 'A striped hunter who prefers a sunny rock and a long quiet afternoon.',
  }, // 79
  {
    name: 'Gryphon',
    plan: 'bird',
    note: 'Half eagle, half lion, all wings and dignity; it guards its gold politely.',
  }, // 80
  {
    name: 'Coblynau',
    plan: 'humanoid',
    note: 'A Welsh mine-knocker that taps the walls to warn of a loose stone.',
  }, // 81
  {
    name: 'Chimaera',
    plan: 'quadruped',
    note: 'Lion, goat and serpent in one coat, all three in excellent spirits.',
  }, // 82
  {
    name: 'Chain Jack',
    plan: 'giant',
    note: 'Rattles his chains in time with your footsteps and really wants you to dance.',
  }, // 83
  {
    name: 'Glitterwise',
    plan: 'humanoid',
    note: 'Turns your gems to gold and your names to riddles; be polite and it may turn back.',
  }, // 84
  {
    name: 'Ashhulk',
    plan: 'giant',
    note: 'A towering fire-brute that gobbles hard-won lessons, though it burps some back.',
  }, // 85
  {
    name: 'Argus',
    plan: 'giant',
    note: 'A hundred-eyed watcher who has seen every trick you tried and enjoyed most.',
  }, // 86
  {
    name: 'Titan',
    plan: 'giant',
    note: 'Older than the hills and a little deaf, so please speak up.',
  }, // 87
  {
    name: 'Cacus',
    plan: 'giant',
    note: 'A Roman fire-giant who takes the cattle with a grin; try a riddle first.',
  }, // 88
  {
    name: 'Greatstone',
    plan: 'giant',
    note: 'A slow mountain of a giant who needs a long nap and a hearty bowl of stew.',
  }, // 89
  {
    name: 'Moorwalker',
    plan: 'giant',
    note: 'A tall moor-dweller who prefers a quiet fen to any loud feast.',
  }, // 90
  {
    name: 'Bandseeker',
    plan: 'humanoid',
    note: 'A tall, silent rider who collects rings and would rather you wore none.',
  }, // 91
  {
    name: 'Seepmist',
    plan: 'humanoid',
    note: 'A chill mist that slips under doors; keep a warm lamp lit and it stays out.',
  }, // 92
  {
    name: 'Rosecap',
    plan: 'humanoid',
    note: 'A quick goblin in a bright cap who races you to the stairs and counts to three.',
  }, // 93
  {
    name: 'Brinehorse',
    plan: 'water-spirit',
    note: 'A great sea-horse that rides the storm wind with a cheerful, salty grin.',
  }, // 94
  {
    name: 'Cerberus',
    plan: 'quadruped',
    note: 'Three-headed gatekeeper that loves chewing iron and lets only friends through.',
  }, // 95
  {
    name: 'Jabberwock',
    plan: 'biped',
    note: 'Burbles in verse and snaps at anyone who cannot rhyme back. Half in earnest.',
  }, // 96
  {
    name: 'Duskspinner',
    plan: 'insect',
    note: 'A vast spinner of the deep dark; its venom is slow and it dislikes bright lamps.',
  }, // 97
  {
    name: 'Leanan-Sidhe',
    plan: 'humanoid',
    note: 'A fairy muse who inspires poems and drains your strength if you linger.',
  }, // 98
  {
    name: 'Hollowking',
    plan: 'giant',
    note: 'Vast and patient; it stops the unready, but a spring blessing lets you pass.',
  }, // 99
];

export function isDropped(index: number): boolean {
  return 'dropped' in MONSTER_NAMES[index]!;
}

export function creatureName(index: number): string {
  const entry = MONSTER_NAMES[index]!;
  return 'dropped' in entry ? '' : entry.name;
}
