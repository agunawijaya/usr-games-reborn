// Pied Type — the specimen book's pages, in our own words. Kept as plain data so the codex screen and its tests read one source.
export const PAGE_TEXT = {
  forme: {
    title: "The Forme",
    hint: "Start any forme to open this page.",
    text: [
      "A forme is the whole page locked up before it goes on the press. The type sits in an iron chase, and wooden furniture fills the gaps so nothing shifts. Small wedges called quoins hold the frame tight against the stone. Once it is locked, nobody can nudge a letter without unlocking the lot.",
      "The original's field was twenty-two rows by fifty-nine columns, drawn with plus, bar and dash borders on a terminal of eighty columns by twenty-four lines. Picture that little screen as a stone, and every sort on it as a piece of metal waiting for its turn. Keep your eyes on the nearest one, because it is always walking toward you.",
    ],
  },
  sorts: {
    title: "Sorts",
    hint: "Look for the plus signs on the stone.",
    text: [
      "A sort is one piece of type, a single letter cast in metal and ready to be set in a line. In this shop the robots of the original are sorts, cast in lead and inked with a red plus sign. Each one wants only one thing, which is you. Every turn, each of them takes one step straight toward you, moving by the sign of the difference in row and column.",
      "Because each sort steps only by that sign, it moves diagonally when you sit diagonally from it, and straight along a row or column when you are lined up. Learn that pattern and you can predict the whole forme one turn at a time. Predicting the crowd is most of the game.",
    ],
  },
  maple: {
    title: "Maple",
    hint: "Make a first move with any of the eight keys.",
    text: [
      "Wood type is cut from end-grain maple, hard enough to print thousands of times and light enough to carry. You are one such sort, marked with a black at sign, the only piece on the stone that is not lead. Everything else on the forme is heavier than you and wants to be where you are.",
      "Eight keys carry you in all eight directions: y up-left, k up, u up-right, h left, l right, b down-left, j down, n down-right. A dot or a space keeps you where you are, which is useful when a sort is one step from you and every other choice is worse. Think of each key as a single short push across the stone, never a long slide.",
    ],
  },
  stet: {
    title: "Stet",
    hint: "Let two sorts land on the same square.",
    text: [
      "Stet is the proofreader's mark for let it stand, the note you write when a change should not be made. Here it names the moment two sorts step onto the same square. Both are wrecked on the spot, and the stone is left with a junk heap, marked with an asterisk, where the crash happened.",
      "Each wrecked sort is worth ten points, so one crash on the stone scores twenty. Crashes are how you clear a forme in the first place, since the sorts do much of the wrecking if you steer them into each other. Keep a note of where the heaps sit, because they will matter later.",
    ],
  },
  pied: {
    title: "Pied Type",
    hint: "Let a sort wander into a junk heap.",
    text: [
      "Pie, or pied type, is type spilled from its case into a jumble, and every printer dreads the sound of a tray going over. On our stone a pie is a junk heap, the asterisks left by an earlier crash. The heaps are not decoration. They are obstacles that the sorts cannot pass without harm.",
      "A sort that walks into a heap is wrecked too, so a heap works as a trap you did not have to build yourself. Put a heap between you and a row of sorts and watch them fold into it one by one. It is a quiet kind of cleverness, and it asks for no speed at all.",
    ],
  },
  teleport: {
    title: "Move Mark",
    hint: "Press t and drop somewhere unexpected.",
    text: [
      "A proofreader marks a move with a line and an arrow, a note that says this piece should go over there. The t key does something similar for you. It drops you on a random empty square on the stone, and that square might be right beside a sort. Teleporting is the quickest way off a crowded forme and also the easiest way to end up in trouble.",
      "Think of it as a last resort rather than a plan. The stone is not kind to a careless jump, and the sorts will be just as hungry when you land as they were before you left. Use it when every nearby square is a trap, and remember that it can cost you the forme.",
    ],
  },
  wait: {
    title: "Hold the Frame",
    hint: "Press w to let the sorts come to you.",
    text: [
      "Some printers held the frame and let the type come to them. The w key does that here. You stand still while the sorts close in, and each sort wrecked during the wait is a bonus point. The wait runs until the forme is clear, and the sorts do the rest.",
      "This version stops the wait just before a sort reaches you, so a patient player is not punished for a single hasty choice. If you want the old rule, where w never stops even when a sort reaches you, you can choose Original w and accept the risk. Patience is the whole trick, and only the bold pick the old rule.",
    ],
  },
  advance: {
    title: "Full Forme",
    hint: "Run the game with the -a option.",
    text: [
      "The -a option starts you on level four, the full forty sorts, with no gentle warm-up. It is the advance game, and a player who begins this way has skipped the easy stones entirely. Forty sorts fill a forme quickly, so the first few turns decide almost everything.",
      "Clearing that forme gives you a bonus of six hundred points, a big number for a hard job done. Some players will want to earn their way up through the easy formes first, but the advance game is there for anyone who wants the full test from the first turn.",
    ],
  },
  "typo-guard": {
    title: "Proofread",
    hint: "Try a move that a sort could reach next turn.",
    text: [
      "Printers call a mistake caught before it goes to press a typo saved, and this program does the same for your fingers. If you try to move onto a square that a sort could reach on its next step, the program refuses the move and you pick again. Nothing is lost, and you get a second look at the stone.",
      "The guard only covers ordinary moves. Teleporting can drop you anywhere, and the original wait can let a sort reach you, so those two are the ways a typo can still end a forme. Read the stone before every key, and treat the guard as a safety net rather than a promise.",
    ],
  },
  forty: {
    title: "Forty Sorts",
    hint: "Reach the fourth forme.",
    text: [
      "A forme's sort count follows a simple rule: level N holds ten times N sorts, so the first forme has ten and the third has thirty. From level four on, the count is capped at forty, and the forme stays full. The levels never end, so the stone keeps asking for one more forme.",
      "Past level four the crowd stops growing, so the challenge shifts from counting sorts to reading them. Clear one forme and the next one is already locked up and waiting, with the same forty sorts ready to step toward you. The crowd is steady, and your reading has to keep up.",
    ],
  },
  realtime: {
    title: "Running Press",
    hint: "Start with the -r option and keep your hands off the keys.",
    text: [
      "The -r option turns the game into a race against the clock. Instead of waiting for you, they move on their own after three seconds without a key press, so a pause to think costs you ground. The timing becomes part of the puzzle, and a patient player may find the clock pressing in.",
      "Turn play lets you take as long as you like over every key. Real time asks for quicker decisions and steadier hands, so it suits players who like a beat. Pick the rhythm that keeps you calm, because the stone will not wait for your second thoughts.",
    ],
  },
  autobot: {
    title: "Night Compositor",
    hint: "Run the game with -A and let it play.",
    text: [
      "The -A option lets the computer play the forme by itself, and it is a pleasure to watch. Stand back and see how a machine handles the sorts, the heaps and the jumps. You do not need to press a key at all, since the stone plays out in front of you.",
      "The automatic player was added to the program by Christos Zoulas. Watching it play is a quiet way to learn how a forme really moves, sort by sort and turn by turn. Watch a few formes before you take the keys yourself.",
    ],
  },
  coordinated: {
    title: "Clean Layout",
    hint: "Start a Coordinated game and watch the heaps.",
    text: [
      "Coordinated is not in the original game. It is a variant of this port, and it asks a simple question: what if the sorts were careful about the junk? In this version a sort steps around a junk heap when the detour costs it nothing, rather than walking straight into one.",
      "The small change matters. A heap that once ended a sort now only bends its path, so you cannot count on heaps alone to clear the stone. Plan your moves knowing that the sorts will route around the wreckage whenever the way is free.",
    ],
  },
  hunter: {
    title: "Brass Bind",
    hint: "Start a Hunter-killer game and find the bound sort.",
    text: [
      "Hunter-killer is not in the original game either. It is another variant of this port, and it adds one brass-bound sort. The sort farthest from you is bound in brass, and it takes two steps a turn instead of one, so it is the fastest thing on the stone.",
      "The farthest sort is hard to outrun because it starts out of reach and still arrives quickly. Keep an eye on it as you move, and do not let it slip into the crowd while you deal with the sorts nearby. Most players learn this one after losing a forme to it once.",
    ],
  },
  epitaph: {
    title: "Last Proof",
    hint: "Let a sort catch you once.",
    text: [
      "When a robot got you in the original, the program set a long, wailing AARRrrgghhhh across the screen at your square, running right off the edge of the field. Here the cry goes onto paper: a proof press rolls the forme and prints the sheet, with the wail set exactly where you stood.",
      "The printed sheet is a kind of epitaph, a last word on your stone. It marks where the forme caught you, and it gives you something to study before the next run. Keep it if you like; it shows the mistake as well as mourning it.",
    ],
  },
  arnold: {
    title: "Colophon",
    hint: "Deliver your first job.",
    text: [
      "A colophon is the printer's note at the end of a book, naming the people and tools behind it. The game, robots, was written by Ken Arnold for BSD in the 1980s. Arnold also wrote much of the curses screen library that this game draws with, so the stone you see owes a debt to his code.",
      "It is worth remembering that the game was built for a plain terminal, with characters on a grid and nothing else. Every sort, heap and border was a letter or a symbol, and the design still holds up. Reborn here, the same grid survives as a quiet nod to the people who first set it.",
    ],
  },
  hang: {
    title: "Long Run",
    hint: "Try a counted run such as 9L into a sort.",
    text: [
      "A counted run like 9L tells the program to repeat a move nine times in one direction. In the original, a run that ran into something could loop without end, since nothing in the program knew when to stop. Runs are handy shortcuts across an open stone.",
      "Here the rule is kinder. When a counted run is blocked, this port drops the rest of the count, so you stop at the obstacle instead of spinning. Nothing is lost but the extra steps, and you can start the next run from wherever you finally stood.",
    ],
  },
  scores: {
    title: "Ten Best",
    hint: "Score well enough to enter the top ten.",
    text: [
      "The original kept one shared score file for everyone who used the machine, with room for twenty-two places and at most five per user. Many hands could leave their marks on that one board. A browser is different, since one player sits at it, so this version keeps a top ten for that player.",
      "Your name goes on the board when your score is high enough to reach the top ten. Scores are only a record of your skill on the stone. Each new entry pushes the lowest one off the list, so the board always holds the best ten.",
    ],
  },
};
