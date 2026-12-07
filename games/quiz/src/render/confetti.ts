/**
 * The confetti cannons for a perfect Daily: two bursts of paper from the corners of the stage
 * that arc up over the board and flutter down over everything. Each piece is a small card that
 * tumbles (its height swings with its spin) and drifts as it falls.
 */

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  turn: number;
  tumble: number;
  size: number;
  colour: string;
  age: number;
  life: number;
}

const GRAVITY = 900;
const DRAG = 1.6;
const FLUTTER_SPEED = 120;

export class Confetti {
  private pieces: Piece[] = [];

  get active(): boolean {
    return this.pieces.length > 0;
  }

  /** Fires both cannons: `count` pieces each, in the show's colours. */
  fire(colours: readonly string[], count = 140): void {
    for (const side of [-1, 1] as const) {
      const originX = side < 0 ? 150 : 1770;
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 2 + side * -(0.18 + Math.random() * 0.5);
        const speed = 900 + Math.random() * 700;
        this.pieces.push({
          x: originX + (Math.random() - 0.5) * 40,
          y: 1000,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          spin: Math.random() * Math.PI * 2,
          turn: (Math.random() - 0.5) * 14,
          tumble: Math.random() * Math.PI * 2,
          size: 10 + Math.random() * 12,
          colour: colours[i % colours.length]!,
          age: 0,
          life: 4.5 + Math.random() * 2,
        });
      }
    }
  }

  update(dt: number): void {
    for (const piece of this.pieces) {
      piece.age += dt;
      piece.vx -= piece.vx * DRAG * dt;
      // Falling paper reaches its slow drift speed quickly.
      piece.vy = Math.min(piece.vy + GRAVITY * dt, FLUTTER_SPEED + piece.size * 4);
      piece.vy -= piece.vy > 0 ? piece.vy * DRAG * 0.2 * dt : 0;
      piece.x += (piece.vx + Math.sin(piece.age * 3 + piece.tumble) * 40) * dt;
      piece.y += piece.vy * dt;
      piece.spin += piece.turn * dt;
    }
    this.pieces = this.pieces.filter((p) => p.age < p.life && p.y < 1180);
  }

  paint(ctx: CanvasRenderingContext2D): void {
    for (const piece of this.pieces) {
      const fade = Math.min(1, (piece.life - piece.age) / 0.8);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.spin);
      ctx.scale(1, Math.cos(piece.age * 9 + piece.tumble));
      ctx.fillStyle = piece.colour;
      ctx.fillRect(-piece.size / 2, -piece.size * 0.3, piece.size, piece.size * 0.6);
      ctx.restore();
    }
  }

  clear(): void {
    this.pieces = [];
  }
}
