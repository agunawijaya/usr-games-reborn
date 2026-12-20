/**
 * Player-facing words for Deepwick: fortunes, bestiary notes, shopkeepers, shop signs, arrival
 * feelings and ghost lines. Every line here is original writing for this game.
 */

/** Fortune-cookie lines found in the dungeon; each under 90 characters and unique in its opening words. */
export const FORTUNES: readonly string[] = [
  'Count the doors twice.',
  'Your lantern remembers more than you do.',
  'The dog has already sniffed out the answer.',
  'A stair counted twice is a stair you may never climb again.',
  'Rats predict only the next crumb, and they are rarely wrong.',
  'Somebody has left a spoon here for you.',
  'The bottle that hums should be left humming.',
  'Polish your boots; the stairs notice scuffs.',
  'Dogs are never lost, only temporarily elsewhere.',
  'Wisdom grows best in the damp corners.',
  'Trust the draught; it knows where the windows went.',
  'The third step is lighter than it looks.',
  'A sealed jar keeps its secret until someone is curious.',
  'Keep your left hand on the wall and your right on your hat.',
  'A loud echo is an echo that wants company.',
  'Gold is patient and will wait under the flagstone.',
  'Ask the lantern before you ask the map.',
  'Sleep well, but sleep near the door.',
  'Coins down the drain are not coming back. Be content.',
  'You will meet a friend wearing your old hat.',
  'The cellar door opens inward for the brave and outward for the sensible.',
  'Carrots will help you see in the dark. Mostly.',
  'A cracked mirror shows the room as it used to be.',
  'Tie the rope tight, then tie it again.',
  'Little bells in the dark belong to someone small.',
  'Bats are the cellar clocks; listen when they stop.',
  'The hallway lengthens when nobody is measuring it.',
  'Your map is correct about everything except where you are.',
  'Keep the dog in sight and the dog keeps you in mind.',
  'A coat with too many pockets is hiding something.',
  'Someone has carved your name into a low beam.',
  'A sneeze in the crypt is answered politely.',
  'The stone you kicked is still thinking about it.',
  'Tea tastes better after the third staircase.',
  'The lantern will flicker twice before it sings.',
  'Snails win a race you did not know you entered.',
  'Green lights mean the floor is kind for now.',
  'Unlabelled bottles make a poor lunch.',
  'Your shadow will arrive a moment after you.',
  'A knocking from inside is only the building yawning.',
  'Break no mirrors, but admire them politely.',
  'Mushrooms below ground mind their own business.',
  'The stairs are dull until you stop watching them.',
  'Good boots outlast good intentions.',
  'Patience opens doors that fists only bruise.',
  'The chest is lighter than rumour suggests.',
  'A friend is the one who holds the lamp steady.',
  'Wrap the tinderbox well; damp matches are sulky.',
  'Something enormous sleeps two floors down and snores softly.',
  'Blue glass is worth nothing, which is why it lasts.',
  'An unexpected door is only a door that was waiting.',
  'The bats have voted: left, always left.',
  'Count your breaths on the long stairs.',
  'Dust remembers every footstep, so leave a kind one.',
  'Your oldest hat is the wisest thing in the room.',
  'Lanterns love oil the way cats love warm radiators.',
  'A map drawn in haste will lie with confidence.',
  'The third torch from the left burns slowly, on purpose.',
  'Crumbs lead somewhere; follow the sensible crumbs.',
  'Your reflection is lagging behind in the puddle.',
  'A bell rings once for every door you forgot.',
  'Laughing in the vault makes the gold blush.',
  'Hide the spare candle somewhere only you remember.',
  'Heavy boots, a light heart and a good hook for the rope.',
  'Something under the stairs has lost a sock.',
  'The wall you trusted yesterday has moved to the left.',
  'A pet that licks your ear knows the password.',
  'Keep the lantern cool, because a hot lantern tells tales.',
  'Tomorrow the map will be drawn by a bat.',
  'Every staircase is a door that has learned to stand up.',
  'Moss grows fastest on bad ideas.',
  'Your name is safe in the book beside the well.',
  'Never open a sealed letter from a rat.',
  'The ghost you meet will remember your birthday.',
  'Hush the cellar and it will tell you its secrets.',
  'Choose the door with the sensible handle.',
  'Pebbles in your pocket are heavier than they look.',
  'Bottles on the top shelf wait for a braver hand.',
  'A fallen tooth is a clue, not a treasure.',
  'Dogs hear the thing you forgot to listen for.',
  'Brass locks respect polite requests and patient picks.',
  'Someone keeps moving the third chair.',
  'Caution is the lantern you carry into dark rooms.',
  'The coins are arranged in a shape, though not yet.',
  'You will find the exit where the draught is coldest.',
  'Sprinkle salt on the stairs, then count again.',
  'The bricks behind you are gossiping about your boots.',
  'An unopened tin is a small, sealed promise.',
  'The wizard downstairs still owes you a biscuit.',
  'Turn down the wick before the smoke writes a letter.',
  'Ghosts dislike being photographed, and so does nearly everyone.',
  'The vault knows your weight and prefers you lighter.',
  'A pear once predicted this exact cellar.',
  'Stop at the landing, because the landing has news.',
  'Fish in the well are better company than fish in books.',
  'A winding corridor forgives a slow walker.',
  'Find the spider; it has already found you.',
  'Never trust a door that hums a tune.',
  'Leave the bell unrung for the friend below.',
  'The clatter you heard was your own bones planning.',
  'Your sword is proud of the nicks it has earned.',
  'Hot soup is the surest cure for a cold cellar.',
  'The gate creaks in the key of worry.',
  'Ten steps down, one step back, and then you laugh.',
  'A torch rarely fears the dark, only the wind.',
  'Feathers in the rafters belong to an owl with opinions.',
  'Map the rooms you have already forgiven.',
  'Visitors below will leave you a note in chalk.',
  'Gnomes can hide anything except their own pride.',
  'A fresh splinter on the stair means someone passed this way not long ago.',
  'Sunlight never reaches the bottom of this cellar.',
  'Ring the bell three times when you feel lost.',
  'The nearest exit is the one you ignored.',
  'Crumbs of bread never lie about the path.',
  'Your luck improves after a long nap on the stairs.',
  'Mice pass judgement on all new hats.',
  'A dropped coin rolls to whoever needs it most.',
  'The lamp wick is shorter than you hoped.',
  'Silver spoons are sometimes cursed with good manners.',
  'A cauldron left alone starts gossiping.',
  'Strange lights prefer a patient audience.',
  'Leave the cupboard open so the dark can breathe.',
  'Somewhere a bell is waiting for your second visit.',
  'Bread crumbs grow lonely without a second pair of boots.',
  'The map is always fifty steps behind the cellar.',
  'Pockets tell you more than the purse does.',
  'An empty room is merely a full room that is shy.',
  'Stone steps keep score in quiet little notches.',
  'Bottles of unknown colour should be sniffed from a distance.',
  'The wind from the tunnel wants your lantern.',
  'Yawning does not mean the dungeon is sleepy.',
  'Keep a little chalk for marking doors you trust.',
  'Something big ate breakfast here, so be tidy.',
  'Old coins remember every purse they ever fell from.',
  'Your footsteps echo a moment too long tonight.',
  'A friendly rat is still a rat, but share the cheese anyway.',
  'Gloves are wiser than fingers in a spiky room.',
  'The ceiling is thinking about dropping something small.',
  'Go twice around the pillar and you will find the stair.',
  'Mud on the boots is a map of where you have been.',
  'Be generous with lantern oil on the long stair.',
  'The rope is longer than you believe it to be.',
  'Seek the room with a warm draught and no windows.',
  'A patient door opens for anyone who knocks softly.',
  'Your dog will sniff out the good news first.',
  'The shadow on the wall takes notes about you.',
  'Eat your crusts; the cellar considers them good manners.',
  'The final door is not really final, and few are.',
  'Owls keep the lamp oil honest in the eastern tower.',
  'Brooms lean best against the warmest pillars.',
];

/** One Bestiary note for every monster in MONSTER_NAMES, written in the player-facing name. */
export const MONSTER_NOTES: Readonly<Record<string, string>> = {
  bat: 'A quick flutterer that loops about instead of coming straight at you. Its bite is small, but it is hard to pin down.',
  gnome:
    'A short, grim wanderer of the upper floors that hits for up to six. It heads for where it last saw you.',
  hobgoblin:
    'Broad and surly, with a heavier hit than a gnome. It remembers where it last saw you, so ducking out of sight rarely ends the chase.',
  jackal: 'A lean grey runner from the first floors. Its bite does two damage at most.',
  kobold: 'Scrawny, spiteful and keen to follow your trail. Its bite does no more than four.',
  leprechaun:
    'Found asleep. One touch lifts a purse of gold, and it teleports away with it. It drops the gold when it dies.',
  'giant rat': 'A rat the size of a cat, gnawing in the dark. It bites for three damage at most.',
  'acid blob':
    'A pale puddle that never attacks. Strike it and acid can splash you and corrode your weapon.',
  'floating eye':
    'It drifts about, never attacking. Hit it while you can see and its stare paralyses you for many turns.',
  homunculus: 'A small winged biter. Now and then a bite freezes you in place for up to ten turns.',
  imp: 'Hard to hit and restless, it flits about rather than closing in. Its nip is small, and it mends itself every turn.',
  orc: 'Heavy-footed and loud. Orcs that wander in from elsewhere often arrive in a group.',
  'yellow light':
    'A drifting glow that bursts when it reaches you. The flash blinds you for many turns and the light is gone.',
  zombie: 'Damp and slow-witted. Once you are out of its sight it forgets you within a few steps.',
  'giant ant': 'Fast and tireless. A bite can sap your strength.',
  'fog cloud':
    'A grey drift of vapour that barely moves, acting about one turn in six. Simply walk away from it.',
  nymph:
    'Found asleep and slow to wake. It steals one thing, worn items most likely, and teleports away with it.',
  piercer:
    'Clings to the ceiling and drops on whoever walks beneath. A helmet turns the fall aside.',
  quasit: 'Quick and spiteful. It strikes three times a turn, each blow small.',
  'quivering blob':
    'Trembles in place and barely moves, acting about one turn in six. Beside it, a blow can reach eight damage.',
  'violet fungi':
    'A rooted-looking growth that creeps slowly. Its touch can grip you so that you cannot step away from it.',
  'giant beetle': 'Armoured and slow to turn. One bite can do as much as twelve damage.',
  centaur: 'Swift and double-handed. It strikes twice a turn and moves faster than you do.',
  cockatrice:
    'A feathered thing with a cold stare. Its hiss can start a slow turn to stone; never hit it bare-handed or eat it.',
  'gelatinous cube':
    'A wobbling block of jelly. Its touch can leave you frozen for up to ten turns.',
  jaguar: 'Sleek and fast. It can land up to five blows in one turn, claws first.',
  'killer bee':
    'Found in hives and in swarms. Each sting can poison, and poison now and then kills outright.',
  snake: 'Lies hidden under objects on the floor and is fast. A bite is sometimes poisonous.',
  'freezing sphere':
    'A pale ball that bursts into cold when it reaches you, then is gone. The blast does three to six dice of damage.',
  owlbear:
    'Two paws, and if both land it may seize you in a crushing hug. Held, you cannot step away.',
  'rust monster':
    'Its touch wounds no one but wears down your helmet first, then metal body armour. It is fast.',
  scorpion:
    'Fast, and hides under objects like the snake. It strikes three times, and a sting is sometimes poisonous.',
  tengu: 'It blinks about the floor and can appear right beside you without warning.',
  wraith: 'A pale figure that drifts closer in silence. A touch can drain a level of experience.',
  wumpus:
    'Huge and sluggish, acting about every other turn. One bite can do up to eighteen damage.',
  'long worm':
    'Its tail follows behind and grows longer. An axe or sword blow on the tail can cut it, sometimes making a second worm.',
  'large dog':
    'The same beast can be your companion. A wild one wakes the moment it sees you and runs fast.',
  leocrotta: 'Very fast and heavy-hitting. A single bite can do up to eighteen damage.',
  mimic: 'Poses as an object or a staircase on the floor. Touch it and you stick fast.',
  troll:
    'Huge, and it strikes three times a turn. It mends one wound every turn, so finish the fight.',
  unicorn:
    'It never harms you. It bolts instead, extremely fast, and if cornered it may vanish elsewhere.',
  yeti: 'Shaggy and fast, with two blows a turn.',
  stalker:
    'Invisible, so you feel it before you see it. A single blow can do up to sixteen damage.',
  'umber hulk': 'If you can see it, its gaze confuses you. It then strikes three times a turn.',
  vampire:
    'Pale and quick to recover; it mends itself every turn. A bite can drain a level of experience.',
  xorn: 'Very hard to hit, and it strikes three times a turn. It does not pass through stone.',
  xan: 'Very fast. Every sting lands for exactly two damage, whatever armour you wear.',
  zruty: 'Heavy and unhurried. A single blow can do eighteen damage.',
  chameleon:
    'A shapeshifter. About one turn in six it becomes another creature, so the fight can change under you.',
  dragon:
    'Breathes fire along a straight line, even from across the room. Up close it strikes three times a turn.',
  ettin:
    'Two heads and two heavy blows a turn, each up to eighteen. It remembers you for a long while.',
  'lurker above':
    'Swallows you whole and digests you within about eight turns. From inside you cannot miss, so strike back.',
  nurse:
    'It heals you if you carry no weapon and wear no armour. Armed or armoured, it strikes twice instead.',
  trapper:
    'Slow, and it swallows you whole, digesting you within about six turns. From inside you cannot miss.',
  'purple worm':
    'A vast worm that sometimes swallows you whole. Inside, it digests you a little each turn.',
  demon: 'Hard to hit. It strikes five times a turn and now and then calls another of its kind.',
  minotaur:
    'Sleeps in the maze and hits once, extremely hard. It leaves a wand of digging when slain.',
  shopkeeper:
    'Peaceful while you pay your way. Angered, it is fast and one blow can do up to thirty-two damage.',
  ghost:
    'The wandering shade of a fallen explorer. Slow and nearly harmless, but very hard to hit.',
  'wizard of Yendor':
    'Casts from a distance in a straight line: summons, doubles, invisibility. He tries to steal the Amulet from you.',
  'giant eel':
    'Unseen in swamp pools and unable to leave them. Anyone standing beside the water can be struck.',
};

/** Invented names for shopkeepers, warm and a little strange. */
export const SHOPKEEPER_NAMES: readonly string[] = [
  'Mabel Thimble',
  'Otto Quince',
  'Ada Pimm',
  'Bartholomew Fenn',
  'Wilhelmina Dusk',
  'Hobb Larkin',
  'Priscilla Mott',
  'Ignatius Tallow',
  'Nell Sorrel',
  'Cuthbert Wicket',
  'Dorcas Hemp',
  'Fenwick Oddly',
  'Rosamund Pell',
  'Silas Brisk',
  'Ottilie Crane',
  'Jem Partridge',
  'Verity Lumb',
  'Gideon Marrow',
  'Tansy Bellwether',
  'Rufus Dimmock',
  'Edith Scallop',
  'Coriander Pike',
  'Winifred Clatter',
  'Solomon Greaves',
];

/** Display names for each shop kind. */
export const SHOP_NAMES: Readonly<Record<string, string>> = {
  general: 'Odds and Ends',
  armour: 'Hats, Plates and Hides',
  weapons: 'Sharp Opinions',
  books: 'Dog-Eared Shelf',
  potions: 'Bubbling Bottles',
  food: 'Crumbs and Cheese',
  rings: 'Loose Rings and Circles',
  wands: 'Sticks With Ideas',
  tools: 'Handy Hardware',
};

/** Short taglines painted over shop doors. */
export const SHOP_SIGNS: readonly string[] = [
  'Mind the bell, the shelf is listening.',
  'Everything sold here was once somebody else’s.',
  'Haggling welcome; sulking not permitted.',
  'Open whenever the lamp is lit.',
  'Ask twice, and the answer may change.',
  'No refunds on advice, no advice on refunds.',
  'Best prices below the second stair.',
  'We remember faces and forget debts.',
  'Please wipe your boots on the bats.',
  'Small goods, large promises, careful stairs.',
  'Come in, the draught is free.',
  'Pay the price, keep the change, mind the mice.',
];

/** Arrival feelings for each kind of level, shown in one line when you step in. */
export const LEVEL_FEELINGS: Readonly<Record<string, readonly string[]>> = {
  shop: [
    'Somebody here has been counting the shelves.',
    'A bell jingles softly as the door swings shut.',
    'Warm bread and oil lamps greet you at the foot of the stair.',
    'The counter is busy, even though nobody is there.',
  ],
  vault: [
    'Somewhere close, coins sleep behind stone.',
    'A faint jingle rises through the flagstones.',
    'The air smells of old metal and better luck.',
    'A locked room hums quietly, waiting for its key.',
  ],
  zoo: [
    'Something snuffles behind the far gate.',
    'Little claws scratch in a room you cannot see.',
    'Fresh straw and a warm water trough. Someone is very near.',
    'A chorus of squeaks greets you from the dark.',
  ],
  oldCellar: [
    'The stones here were laid before anyone asked.',
    'Cobwebs hang like old lace across the arches.',
    'Your lantern dims, as if bowing to the age.',
    'Carved faces watch from the crumbling lintels.',
  ],
  boilerWorks: [
    'Pipes clank overhead like an impatient choir.',
    'Hot steam curls out of a grate by your boots.',
    'Something huge ticks slowly behind the iron wall.',
    'The floor is warm and the air tastes of coal.',
  ],
  catacomb: [
    'Neat rows of niches hold their quiet guests.',
    'Every niche is labelled, and none of them are empty.',
    'The walls are lined with small, polite skulls.',
    'A cold draught whispers names you cannot read.',
  ],
  deepHollows: [
    'The stair has forgotten where it came from.',
    'Water drips somewhere far below, counting time.',
    'Your echo answers a beat too late down here.',
    'The dark is thick enough to lean against.',
  ],
  sanctum: [
    'A quiet hum settles over everything here.',
    'The air is still, and the candles stand straight.',
    'Something important is waiting, and it is patient.',
    'Every footstep here sounds like a question.',
  ],
};

/** Short lines for meeting the ghost of your own past hero. */
export const GHOST_LINES: readonly string[] = [
  'You meet yourself again, a little fainter and a little wiser.',
  'Your old lantern glows behind the ghost, still lit.',
  'The ghost raises a hand, then thinks better of it.',
  'I walked this same step once, and it was cold then too.',
  'Your old boots are still here, waiting for you to find them.',
  'Be careful on the third stair. I was careless there.',
  'The dog ran ahead. It always did, and it always came back.',
  'Go on, then. I only wanted to see you go down properly.',
];
