/**
 * Words the scenery coverage test skips: everything in the original's room descriptions that is
 * not a noun the reader could look at (function words, verbs, adjectives, adverbs, numbers and the
 * compass). The list is hand-sorted from the 700 distinct words the 140 locations use, and it is
 * deliberately short and explicit: a word that could be a thing (even "crawl" or "view") is left
 * out on purpose, so the test makes a recipe answer for it as scenery or as an ignore entry.
 */

const words = (list: string): readonly string[] => list.split(/\s+/).filter(Boolean);

const FUNCTION_WORDS = words(`
  a about above across after again against all along also alike an and another are around as at
  away back be because been before behind below beneath beside between beyond both but by can
  can't could de didn't do e each either even every except far for from further had has have
  having here him himself his how if in inside into is it its it's just may me more most near
  nearby next no not now of off on once one only or other our out outer outside over own s she
  so some someone somewhat somewhere than that the their them there they this those through to
  too toward towards under up upon very was we well were what when where which who whose will
  with within without won't would y you you're your
`);

const VERBS = words(`
  appears becomes becoming bathe bears bearing bends blocked blows burns came causing clamber
  climb climbed combined come coming composed connect contains continued continues continuously
  covered covers crashes crawled crawling crawls crosses descend disappears disturb done
  drowns embedded enters erupts explore extend extends extending fallen fed filled fills flows
  follow following get giving glimpsed go goes going heading heard indicate joins jump know lead
  leading leads leave leaves lends lined lit looking looks make obscures plugged plummets
  posted proceed proceeds reach reaches reads resemble rises rising runs says see seem seems seen
  select shaped show slants sleeping snoring splashing stretches stretching suspended taking
  tumbles tumbling use walked walking washed widen
`);

const ADJECTIVES_AND_ADVERBS = words(`
  able active additional advisable aflame alive almost already ancient apparently arched awkward
  bare barren big bizarre black blistering bottomless broken cavernous circular clean
  clear climbable cobble cold completely crafted crude damp dark deep different dim dimly directly
  dirty downstream downward downs dry dull dusty easy eerie either enormous entire everywhere
  evident extremely faint farthest featureless fierce flickering floored foreboding frozen full
  gentle gently giant glowing good great green heavy hellish high higher hot huge immense
  incandescence indistinctly infernal jagged large larger lighted little long loud louder loudly
  low macabre magnificent main many massive misty molten murmuring murky narrow noisily obvious
  obviously occupied oddly ominously opaque open oriental parallel pure quickly quietly quite ragged
  random rapidly recent recently red rocky rumbling rushing rusty scattered secret sedimentary
  shadowy shallow sharp short sided similar sinister sizable sloping small soft sparkling
  splendid steady steep steeper stifling still strange strong sulfurous sulking sundry surging
  swaying swiss tall thick thicker thin tight tiny tortured twisted twisting twisty unable
  unclimbable underground unseen upward various vast velvet visible warm white wide winding
  yellow young standing dead overhead overlooking littered hanging empty vain wicker steel smoky
  slicing seeping scurry scatter provided myriad mounted midway midair like inward fro
  carved cascading bypassing brass magic set peering cover touch splashes breath thing down
`);

const NUMBERS = words(`two three eight thirty fifty one`);

/** The compass and the original's short motion codes: ways out, which the openings already draw. */
const COMPASS = words(`
  north south east west northeast northwest southeast southwest ne nw se sw n eastern western
  southern northern forward left right w x
`);

/** Magic words and rhymes the room texts quote, and place names that are labels, not things. */
const QUOTED_NAMES = words(`
  xyzzy plover fee fie foe foo sic mt witt witt's twopit bedquilt adventure
`);

export const NON_NOUNS: ReadonlySet<string> = new Set([
  ...FUNCTION_WORDS,
  ...VERBS,
  ...ADJECTIVES_AND_ADVERBS,
  ...NUMBERS,
  ...COMPASS,
  ...QUOTED_NAMES,
]);
