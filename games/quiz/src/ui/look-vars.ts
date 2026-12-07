import type { StudioLook } from '../render/look';

/** The show's look as the CSS custom properties `quiz.css` reads. */
export function lookVariables(look: StudioLook): Record<string, string> {
  const b = look.board;
  const day = !look.dark;
  return {
    '--ew-ink': b.ink,
    '--ew-ink-soft': b.inkSoft,
    '--ew-accent': b.accent,
    '--ew-face': b.face,
    '--ew-face-deep': b.faceDeep,
    '--ew-face-line': day ? '#f1d9c8' : '#2a3488',
    '--ew-sheen': day ? '0.55' : '0.08',
    '--ew-bezel': b.bezel,
    '--ew-bezel-light': b.bezelLight,
    '--ew-bezel-shade': b.bezelShade,
    '--ew-edge': b.edge,
    '--ew-edge-shade': day ? '#8f3a2b' : '#7a1f5c',
    '--ew-bulb-on': look.bulb.on,
    '--ew-bulb-off': look.bulb.off,
    '--ew-bulb-glow': look.bulb.glow,
    '--ew-tile': b.tile,
    '--ew-tile-ink': b.tileInk,
    '--ew-tile-seam': b.tileSeam,
    '--ew-pill': day ? '#1c2252' : '#5ff0ff',
    '--ew-pill-ink': day ? '#fff6dc' : '#071034',
    '--ew-option': day ? '#ffffff' : '#141c56',
    '--ew-option-line': day ? '#e7cdb9' : '#3a46a8',
    '--ew-good': day ? '#13795b' : '#6dffb4',
    '--ew-good-fill': day ? '#dff7ec' : '#0f3a3a',
    '--ew-bad': day ? '#b3261e' : '#ff8a9a',
    '--ew-bad-fill': day ? '#fde4e1' : '#3d1238',
    '--ew-screen': look.desk.screen,
    '--ew-screen-ink': look.desk.screenInk,
    '--ew-screen-dim': look.desk.screenDim,
    '--ew-caret': look.desk.strip,
    '--ew-bubble': day ? '#ffffff' : '#11174a',
    '--ew-bubble-ink': day ? '#1c2252' : '#f4f2ff',
    '--ew-bubble-line': day ? '#1c2252' : '#ff4fb4',
    '--ew-focus': day ? '#1c2252' : '#5ff0ff',
  };
}

export function applyVariables(element: HTMLElement, variables: Record<string, string>): void {
  for (const [name, value] of Object.entries(variables)) element.style.setProperty(name, value);
}
