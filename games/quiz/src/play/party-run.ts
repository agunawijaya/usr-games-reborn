import type { Subject } from '../engine/bank';
import type { AnswerMode } from '../engine/classic';
import {
  type PartyAnswer,
  partyPoints,
  type PartyQuestion,
  partyQuestions,
  partyStandings,
  type Standing,
} from '../engine/party';
import { lines } from './lines';
import { type Outcome, Round, type RoundHooks } from './round';
import type { Arrival, Show } from './show';

/**
 * Party: two to four players at the podiums, taking turns on one device. Ray calls each player
 * up and the spotlight finds their podium; the board asks with four choices (or typing, if the
 * party wants it). Points are scores only: a typed right answer is worth more, and a question
 * asked the other way round earns a little extra.
 */

export interface PartySummary {
  readonly players: readonly string[];
  readonly standings: readonly Standing[];
  readonly answers: readonly PartyAnswer[];
}

export interface PartyHooks extends RoundHooks {
  ended(summary: PartySummary): void;
}

export class PartyRun extends Round {
  private readonly questions: PartyQuestion[];
  private readonly answers: PartyAnswer[] = [];
  private turn = 0;
  private lastReversed = false;

  constructor(
    show: Show,
    private readonly partyHooks: PartyHooks,
    private readonly players: readonly string[],
    private readonly mode: AnswerMode,
    rounds: number,
    subjects: readonly Subject[],
    seed: string,
  ) {
    super(show, partyHooks);
    this.questions = partyQuestions({ players, rounds, subjects, seed });
  }

  protected readonly layout = 'party' as const;

  protected begin(): void {
    this.show.setBaseMood('hosting');
    this.refreshPodiums();
    this.callUp('instant');
  }

  private callUp(arrival?: Arrival): void {
    const next = this.questions[this.turn];
    if (!next) {
      this.finish();
      return;
    }
    const name = this.players[next.player]!;
    const box = this.show.layout.podiums[next.player]!;
    this.show.spot([
      { x: this.show.layout.host.collarX, y: this.show.layout.host.collarY + 40 },
      { x: 960, y: 380 },
      { x: box.x + box.width / 2, y: box.y + 40 },
    ]);
    this.show.setMood('pointing', 1.6);
    this.show.say(lines.turn(name));
    this.show.sound.turn();
    const { question } = next;
    const how: Arrival = arrival ?? (question.reversed !== this.lastReversed ? 'flip' : 'swap');
    this.lastReversed = question.reversed;
    const typed = this.mode === 'typed' && question.direction.typed;
    const round = Math.floor(this.turn / this.players.length) + 1;
    const total = this.questions.length / this.players.length;
    this.put({
      direction: question.direction,
      item: question.item,
      options: question.options,
      correct: question.options.indexOf(question.item.answer.shown),
      opensWith: typed ? 'typed' : 'choice',
      emptyMeans: 'choices',
      retry: false,
      counter: `Round ${round} of ${total} · ${name}`,
      arrival: how,
    });
    this.refreshPodiums();
  }

  protected settle(outcome: Outcome): void {
    const current = this.questions[this.turn]!;
    this.answers.push({
      player: current.player,
      correct: outcome.correct,
      how: outcome.how,
      reversed: current.question.reversed,
    });
    this.turn++;
    this.refreshPodiums();
    this.show.after(outcome.correct ? 1.5 : 2.2, () => this.callUp());
  }

  private refreshPodiums(): void {
    const active = this.questions[this.turn]?.player ?? -1;
    this.show.setSeats(
      this.players.map((name, seat) => {
        const own = this.answers.filter((answer) => answer.player === seat);
        const score = own.reduce((sum, answer) => sum + partyPoints(answer), 0);
        return {
          seat,
          name: name.toUpperCase(),
          score: String(score),
          active: seat === active,
          turnTag: seat === active ? '▶ YOUR TURN' : undefined,
        };
      }),
    );
  }

  private finish(): void {
    this.locked = true;
    this.show.answer.element.hidden = true;
    const standings = partyStandings(this.players, this.answers);
    const leaders = standings.filter((s) => s.rank === 1).map((s) => s.name);
    this.show.spot(null);
    this.show.setMood('clapping', 3);
    this.show.chase(3);
    this.show.cheer(1, 3);
    this.show.sound.applause(1);
    this.show.say(
      leaders.length === 1 ? lines.partyWinner(leaders[0]!) : lines.partyTie(leaders.join(' and ')),
      3.5,
    );
    this.show.after(2.2, () =>
      this.partyHooks.ended({ players: this.players, standings, answers: this.answers }),
    );
  }
}
