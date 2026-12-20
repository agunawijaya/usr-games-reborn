import type { Position, Side } from '../engine/board';
import type { Dice, Step } from '../engine/moves';
import { type FromCoach, type ToCoach, toWire, type WirePuzzle, type WireRanked } from './wire';

/**
 * The page's side of the Coach. In a browser it thinks in a worker; elsewhere (tests) in the
 * page a tick later, through the same calls. Answers that arrive after `cancel` are dropped.
 */

type Pending = (message: FromCoach) => void;
type Request = ToCoach extends infer T ? (T extends { id: number } ? Omit<T, 'id'> : never) : never;

export class CoachClient {
  private worker: Worker | null = null;
  private next = 0;
  private readonly waiting = new Map<number, Pending>();

  constructor(inPage = typeof Worker === 'undefined') {
    if (!inPage) {
      this.worker = new Worker(new URL('./coach-worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (event: MessageEvent<FromCoach>) => this.settle(event.data);
    }
  }

  rank(position: Position, side: Side, dice: Dice, seed: string): Promise<WireRanked[]> {
    return this.ask({ kind: 'rank', position: toWire(position), side, dice, seed }).then((reply) =>
      reply.kind === 'rank' ? reply.ranked : [],
    );
  }

  /** The Champion's move, thought out in the worker so the table never stutters. */
  choose(position: Position, side: Side, dice: Dice): Promise<Step[]> {
    return this.ask({ kind: 'choose', position: toWire(position), side, dice }).then((reply) =>
      reply.kind === 'choose' ? reply.steps : [],
    );
  }

  daily(seed: string): Promise<WirePuzzle> {
    return this.ask({ kind: 'daily', seed }).then((reply) => {
      if (reply.kind !== 'daily') throw new Error('The coach answered something else');
      return reply.puzzle;
    });
  }

  /** Forget every question still out; their answers will be ignored. */
  cancel(): void {
    this.waiting.clear();
  }

  dispose(): void {
    this.cancel();
    this.worker?.terminate();
    this.worker = null;
  }

  private ask(request: Request): Promise<FromCoach> {
    const id = ++this.next;
    const message = { ...request, id } as ToCoach;
    return new Promise((resolve) => {
      this.waiting.set(id, resolve);
      if (this.worker) {
        this.worker.postMessage(message);
      } else {
        // Loaded only when there is no worker, so the page bundle stays light.
        void import('./coach-brain').then(({ answer }) =>
          setTimeout(() => this.settle(answer(message)), 0),
        );
      }
    });
  }

  private settle(message: FromCoach): void {
    const resolve = this.waiting.get(message.id);
    this.waiting.delete(message.id);
    resolve?.(message);
  }
}
