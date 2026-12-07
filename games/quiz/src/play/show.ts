import { Confetti } from '../render/confetti';
import type { StudioLook } from '../render/look';
import type { PodiumState } from '../render/set-pieces';
import { type Box, PARTY_LAYOUT, SOLO_LAYOUT, type StageLayout } from '../render/sheet';
import { StageView } from '../render/stage-view';
import { type BoardFace, FlipBoard } from '../ui/board';
import { CategorySign } from '../ui/flaps';
import { applyVariables, lookVariables } from '../ui/look-vars';
import { AnswerScreen, SpeechBubble } from '../ui/panels';
import { blendPose, clapping, type HostLine, type Mood, POSES } from './poses';
import type { ShowSound } from './sound';

/**
 * The studio while the show is on. One loop moves everything that animates: the board turning
 * over on its axle, the split-flap sign clattering to new categories, Ray easing from one pose
 * to the next (and blinking, and breathing), the lights chasing after a streak, the audience
 * rising and settling, confetti. Modes tell the show what happens; the show decides how it
 * looks and sounds. With reduced motion every change lands at once and nothing sways.
 */

export type ShowLayout = 'solo' | 'party';
/** How a new question reaches the board. */
export type Arrival = 'flip' | 'swap' | 'instant';

/** A podium as the modes describe it; its colour comes from the show's look by seat. */
export type Seat = Omit<PodiumState, 'colour'> & { readonly seat: number };

/** In a Party the answer is typed on the board itself, above the podiums. */
const PARTY_TYPING_BOX: Box = { x: 600, y: 494, width: 720, height: 96 };

const FLIP_SECONDS = 0.85;
const FLAP_SECONDS = 0.9;
const POSE_SECONDS = 0.32;
const SWAP_SECONDS = 0.28;

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
/** Lands with a small overshoot, like a heavy panel settling on its stops. */
const easeOutBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

export interface ShowOptions {
  readonly root: HTMLElement;
  readonly look: StudioLook;
  readonly reducedMotion: () => boolean;
  readonly sound: ShowSound;
}

export class Show {
  readonly view: StageView;
  readonly sound: ShowSound;
  look: StudioLook;
  layoutName: ShowLayout = 'solo';
  layout: StageLayout = SOLO_LAYOUT;
  sign!: CategorySign;
  board!: FlipBoard;
  answer!: AnswerScreen;
  bubble!: SpeechBubble;
  /** The desk screen's marquee between rounds, and its line painted once. */
  private tickerText: string | null = null;
  private tickerStrip: { canvas: HTMLCanvasElement; width: number; ink: string } | null = null;
  /** Extra live elements a mode adds to the sheet (cleared with the furniture). */
  private extras: HTMLElement[] = [];
  private seats: Seat[] = [];
  private readonly reducedMotion: () => boolean;
  /** Speeds the show up for the browser tests. */
  timeScale = 1;

  private time = 0;
  private last = 0;
  private frameId = 0;
  private paused = false;
  private destroyed = false;

  private rotationFrom = 0;
  private rotationTo = 0;
  private rotationProgress = 1;
  private flapProgress = 1;
  private swapProgress = 1;

  private poseFrom: HostLine = POSES.hosting;
  private poseTo: HostLine = POSES.hosting;
  private poseProgress = 1;
  private mood: Mood = 'hosting';
  private baseMood: Mood = 'hosting';
  private moodUntil = Infinity;
  private nextBlink = 3;
  private bubbleUntil = Infinity;

  private chaseUntil = 0;
  private chaseLevel = 0;
  private cheerLevel = 0;
  private cheerTarget = 0;
  private cheerUntil = 0;
  private readonly confetti = new Confetti();
  private spotTargets: { x: number; y: number }[] | null = null;
  private timers: { at: number; run: () => void }[] = [];

  constructor(options: ShowOptions) {
    this.look = options.look;
    this.sound = options.sound;
    this.reducedMotion = options.reducedMotion;
    this.view = new StageView(options.root);
    applyVariables(this.view.element, lookVariables(this.look));
    this.view.element.dataset.look = this.look.dark ? 'night' : 'day';
    this.setLayout('solo');
    this.resize();
    this.last = performance.now();
    this.frameId = requestAnimationFrame(this.frame);
  }

  // —— the furniture ——

  /** Rebuilds the live layer for a solo show (desk and one podium) or a Party (four podiums). */
  setLayout(name: ShowLayout): void {
    this.layoutName = name;
    this.layout = name === 'party' ? PARTY_LAYOUT : SOLO_LAYOUT;
    this.sign?.element.remove();
    this.board?.element.remove();
    this.answer?.element.remove();
    this.bubble?.element.remove();
    this.tickerText = null;
    for (const extra of this.extras) extra.remove();
    this.extras = [];
    this.sign = new CategorySign(this.layout.header);
    this.board = new FlipBoard(this.layout.board);
    this.answer = new AnswerScreen(this.layout.deskScreen ?? PARTY_TYPING_BOX);
    if (name === 'party') this.answer.element.classList.add('ew-answer--board');
    this.bubble = new SpeechBubble(this.layout.bubble);
    this.bubble.say(null);
    this.answer.element.hidden = true;
    this.sign.element.hidden = true;
    this.rotationFrom = this.rotationTo = 0;
    this.rotationProgress = 1;
    this.board.setRotation(0);
    this.view.sheet.append(
      this.sign.element,
      this.board.element,
      this.answer.element,
      this.bubble.element,
    );
  }

  /** Runs a line of text across the desk screen while no one is typing there, or clears it. */
  setTicker(text: string | null): void {
    this.tickerText = text;
    this.tickerStrip = null;
  }

  /**
   * The marquee is painted, not animated in the page: the line is drawn once into a strip and
   * each frame copies it at its new offset, clipped to the screen with fades at both ends.
   */
  private paintTicker(ctx: CanvasRenderingContext2D): void {
    const box = this.layout.deskScreen;
    if (!this.tickerText || !box || !this.answer.element.hidden) return;
    const ink = this.look.desk.screenInk;
    if (!this.tickerStrip || this.tickerStrip.ink !== ink) {
      const strip = document.createElement('canvas');
      const measure = strip.getContext('2d')!;
      const font = '400 52px VT323, monospace';
      measure.font = font;
      const line = `${this.tickerText}   ✦   `;
      const width = Math.ceil(measure.measureText(line).width);
      strip.width = width * 2;
      strip.height = 80;
      const paint = strip.getContext('2d')!;
      paint.font = font;
      paint.textBaseline = 'middle';
      paint.fillStyle = ink;
      paint.shadowColor = ink;
      paint.shadowBlur = 10;
      paint.fillText(line + line, 0, 42);
      this.tickerStrip = { canvas: strip, width, ink };
    }
    const { canvas, width } = this.tickerStrip;
    const still = this.reducedMotion();
    const offset = still ? 0 : (this.time * 70) % width;
    const inset = 10;
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x + inset, box.y + inset, box.width - inset * 2, box.height - inset * 2);
    ctx.clip();
    ctx.drawImage(canvas, box.x + 26 - offset, box.y + box.height / 2 - 42);
    for (const [x, direction] of [
      [box.x + inset, 1],
      [box.x + box.width - inset, -1],
    ] as const) {
      const fade = ctx.createLinearGradient(x, 0, x + direction * 60, 0);
      fade.addColorStop(0, this.look.desk.screen);
      fade.addColorStop(1, `${this.look.desk.screen}00`);
      ctx.fillStyle = fade;
      ctx.fillRect(Math.min(x, x + direction * 60), box.y, 60, box.height);
    }
    ctx.restore();
  }

  addExtra(element: HTMLElement): void {
    this.extras.push(element);
    this.view.sheet.append(element);
  }

  setLook(look: StudioLook): void {
    this.look = look;
    applyVariables(this.view.element, lookVariables(look));
    this.view.element.dataset.look = look.dark ? 'night' : 'day';
  }

  setSeats(seats: readonly Seat[]): void {
    this.seats = [...seats];
  }

  resize(): void {
    this.view.resize();
    // Below the design size the small print would shrink too far; it grows back a little.
    const boost = Math.min(1.25, Math.max(1, 0.8 / this.view.scale));
    this.view.element.style.setProperty('--ew-boost', boost.toFixed(3));
  }

  // —— the board and the sign ——

  /** Puts a question on the board: turned over, swapped in, or simply written. */
  present(face: BoardFace, arrival: Arrival): HTMLElement {
    const still = this.reducedMotion();
    if (arrival === 'flip') {
      const hidden = this.board.visibleSide() === 0 ? 1 : 0;
      const written = this.board.write(hidden, face);
      this.turnBoard();
      return written;
    }
    const written = this.board.write(this.board.visibleSide(), face);
    if (arrival === 'swap' && !still) {
      this.swapProgress = 0;
      this.sound.rattle();
    }
    return written;
  }

  /** Turns the board over to whatever is written on its hidden side. */
  turnBoard(): void {
    this.rotationFrom = this.board.currentRotation;
    this.rotationTo = Math.round(this.rotationFrom / 180) * 180 + 180;
    this.rotationProgress = this.reducedMotion() ? 1 : 0;
    if (this.rotationProgress === 1) this.board.setRotation(this.rotationTo);
    this.sound.flip();
  }

  /** Rewrites the face showing now (or about to, mid-turn): the verdict, the marked choices. */
  rewrite(face: BoardFace): HTMLElement {
    const side = this.turning
      ? ((Math.round(this.rotationTo / 180) % 2 === 0 ? 0 : 1) as 0 | 1)
      : this.board.visibleSide();
    return this.board.write(side, face);
  }

  /** Shows the categories; when they change, every letter clatters to the new ones. */
  setCategories(ask: string, answer: string, animate: boolean): void {
    this.sign.element.hidden = false;
    if (!animate || this.reducedMotion()) {
      this.sign.set(ask, answer);
      this.flapProgress = 1;
      return;
    }
    this.sign.change(ask, answer);
    this.flapProgress = 0;
  }

  get turning(): boolean {
    return this.rotationProgress < 1;
  }

  // —— Ray ——

  /** Ray's resting pose between moments. */
  setBaseMood(mood: Mood): void {
    this.baseMood = mood;
    if (this.moodUntil === Infinity) this.toMood(mood);
  }

  /** A gesture for a moment; after `hold` seconds Ray goes back to his resting pose. */
  setMood(mood: Mood, hold = 1.6): void {
    this.toMood(mood);
    this.moodUntil = hold === Infinity ? Infinity : this.time + hold;
  }

  private toMood(mood: Mood): void {
    if (mood === this.mood && this.poseProgress >= 1) return;
    this.poseFrom = this.currentPose();
    this.poseTo = POSES[mood];
    this.mood = mood;
    this.poseProgress = this.reducedMotion() ? 1 : 0;
  }

  /** Ray says a line; it stays for a time that suits its length unless `hold` says otherwise. */
  say(text: string | null, hold?: number): void {
    const { host, bubble } = this.layout;
    const tail = ((host.collarX - bubble.x) / bubble.width) * 100;
    this.bubble.say(text, Math.max(14, Math.min(86, tail)));
    if (!text) {
      this.bubbleUntil = Infinity;
      return;
    }
    const seconds = hold ?? 2.2 + text.length * 0.05;
    this.bubbleUntil = seconds === Infinity ? Infinity : this.time + seconds;
  }

  // —— the room ——

  /** The audience reacts: 0.3 a murmur of approval, 1 on its feet. */
  cheer(level: number, seconds = 1.4): void {
    this.cheerTarget = Math.max(this.cheerTarget, level);
    this.cheerUntil = this.time + seconds;
  }

  /** The lights chase round the set, the signature of a streak. */
  chase(seconds = 3.2): void {
    this.chaseUntil = this.time + seconds;
  }

  fireConfetti(): void {
    if (this.reducedMotion()) return;
    const { players, bulb } = this.look;
    this.confetti.fire([...players, bulb.on, '#ffffff']);
    this.sound.confetti();
  }

  /** Points the spotlights at these places (sheet coordinates), or back to their sweep. */
  spot(targets: { x: number; y: number }[] | null): void {
    this.spotTargets = targets;
  }

  /** Runs `run` after `seconds` of show time: a paused show holds its timers too. */
  after(seconds: number, run: () => void): () => void {
    const timer = { at: this.time + seconds, run };
    this.timers.push(timer);
    return () => {
      this.timers = this.timers.filter((t) => t !== timer);
    };
  }

  clearTimers(): void {
    this.timers = [];
  }

  /** Seconds of show time since the show began; it stands still while paused. */
  get clock(): number {
    return this.time;
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
    this.last = performance.now();
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    this.view.element.remove();
  }

  // —— the loop ——

  private readonly frame = (now: number): void => {
    if (this.destroyed) return;
    const dt = this.paused
      ? 0
      : Math.min(0.05, Math.max(0, (now - this.last) / 1000)) * this.timeScale;
    this.last = now;
    this.time += dt;
    this.advance(dt);
    this.draw();
    this.frameId = requestAnimationFrame(this.frame);
  };

  private advance(dt: number): void {
    const still = this.reducedMotion();
    if (this.rotationProgress < 1) {
      this.rotationProgress = Math.min(1, this.rotationProgress + dt / FLIP_SECONDS);
      const eased = easeOutBack(this.rotationProgress);
      this.board.setRotation(this.rotationFrom + (this.rotationTo - this.rotationFrom) * eased);
    }
    if (this.flapProgress < 1) {
      this.flapProgress = Math.min(1, this.flapProgress + dt / FLAP_SECONDS);
      this.sign.render({ t: this.flapProgress });
    }
    if (this.swapProgress < 1) {
      this.swapProgress = Math.min(1, this.swapProgress + dt / SWAP_SECONDS);
      const face = this.board.element.querySelector<HTMLElement>(
        `.ew-board__side:nth-of-type(${this.board.visibleSide() === 0 ? 3 : 4}) .ew-face`,
      );
      if (face) {
        const t = easeInOut(this.swapProgress);
        face.style.opacity = String(0.25 + 0.75 * t);
        face.style.transform = t >= 1 ? '' : `translateY(${(1 - t) * -16}px)`;
      }
    }
    if (this.poseProgress < 1) {
      this.poseProgress = Math.min(1, this.poseProgress + dt / POSE_SECONDS);
    }
    if (this.time >= this.moodUntil) {
      this.moodUntil = Infinity;
      this.toMood(this.baseMood);
    }
    if (this.time >= this.bubbleUntil) this.say(null);
    if (this.time >= this.cheerUntil) this.cheerTarget = 0;
    const cheerRate = this.cheerTarget > this.cheerLevel ? 6 : 1.4;
    this.cheerLevel += (this.cheerTarget - this.cheerLevel) * Math.min(1, dt * cheerRate);
    const chaseTarget = this.time < this.chaseUntil ? 1 : 0;
    this.chaseLevel += (chaseTarget - this.chaseLevel) * Math.min(1, dt * 5);
    if (!still) this.confetti.update(dt);
    else this.confetti.clear();
    const due = this.timers.filter((timer) => timer.at <= this.time);
    if (due.length > 0) {
      this.timers = this.timers.filter((timer) => timer.at > this.time);
      for (const timer of due) timer.run();
    }
  }

  private currentPose(): HostLine {
    const pose =
      this.mood === 'clapping' && this.poseProgress >= 1
        ? clapping(this.time * 1.6)
        : blendPose(this.poseFrom, this.poseTo, easeInOut(this.poseProgress));
    return pose;
  }

  private blinkAmount(): number {
    if (this.time > this.nextBlink + 0.16) this.nextBlink = this.time + 2.5 + Math.random() * 3;
    const into = this.time - this.nextBlink;
    if (into < 0 || into > 0.16) return 0;
    return Math.sin((into / 0.16) * Math.PI);
  }

  private beamTargets(): { x: number; y: number }[] {
    if (this.spotTargets) return this.spotTargets;
    const t = this.time;
    const { host, board } = this.layout;
    return [
      { x: host.collarX + Math.sin(t * 0.35) * 30, y: host.collarY + 40 },
      { x: board.x + board.width / 2 + Math.sin(t * 0.27) * 160, y: board.y + board.height * 0.6 },
      { x: 1500 + Math.sin(t * 0.31 + 1) * 170, y: 700 },
    ];
  }

  private draw(): void {
    const still = this.reducedMotion();
    const pose = this.currentPose();
    this.view.render({
      look: this.look,
      layout: this.layout,
      time: still ? 2 : this.time,
      host: {
        ...pose,
        blink: still ? 0 : this.blinkAmount(),
        breath: still ? 0 : this.time * 0.25,
      },
      podiums: this.seats.map((seat) => ({
        ...seat,
        colour: this.look.players[seat.seat % this.look.players.length]!,
      })),
      chase: this.chaseLevel,
      cheer: this.cheerLevel,
      beamTargets: this.beamTargets(),
      reducedMotion: still,
      swoosh: this.rotationProgress < 1 && !still ? Math.sin(this.rotationProgress * Math.PI) : 0,
      effects: (ctx) => {
        this.paintTicker(ctx);
        if (this.confetti.active) this.confetti.paint(ctx);
      },
    });
    this.board.lightBulbs(still ? 0 : this.time, still ? 0 : this.chaseLevel);
  }
}
