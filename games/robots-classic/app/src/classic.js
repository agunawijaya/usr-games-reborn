// The classic view: the original's 80 x 24 curses screen, character for
// character (the engine paints it exactly where the C does — verified by
// tests/fidelity.test.mjs), in green phosphor with the cursor where curses
// leaves it. DOM text, so it also works without WebGL.

export class Classic {
  constructor(box, term, cursor) {
    this.box = box;
    this.term = term;
    this.cursor = cursor;
    this.rows = null;
    this.flashUntil = 0;
  }

  // Size the font so 80 x 24 fills the box.
  fit(w, h) {
    const cw = 0.6, lh = 1.15;
    const fs = Math.max(6, Math.min((w - 36) / (80 * cw), (h - 28) / (24 * lh)));
    this.term.style.fontSize = `${fs.toFixed(2)}px`;
    this.fs = fs;
    this.box.style.width = `${Math.ceil(fs * cw * 80 + 36)}px`;
    this.box.style.height = `${Math.ceil(fs * lh * 24 + 28)}px`;
    if (this.rows) this.show(this.rows, this.cur);
  }

  show(rows, cur, overlay = null) {
    this.rows = rows;
    this.cur = cur;
    let lines = rows;
    if (overlay) {
      lines = rows.slice();
      const r = lines[overlay.y];
      lines[overlay.y] = r.slice(0, overlay.x) + overlay.text + r.slice(overlay.x + overlay.text.length);
    }
    this.term.textContent = lines.join('\n');
    if (cur && cur.visible && this.fs) {
      const cw = this.term.getBoundingClientRect().width / 80 || this.fs * 0.6;
      const ch = this.fs * 1.15;
      Object.assign(this.cursor.style, { display: 'block', left: `${18 + cur.x * ((this.term.scrollWidth - 36) / 80 || cw)}px`, top: `${14 + cur.y * ch}px`, width: `${this.fs * 0.6}px`, height: `${ch}px` });
    } else this.cursor.style.display = 'none';
  }

  // Visual bell: the original rings ^G.
  bell() {
    this.box.animate([{ filter: 'brightness(1.8)' }, { filter: 'brightness(1)' }], { duration: 120 });
  }
}
