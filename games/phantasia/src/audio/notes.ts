/** Semitone offsets from the root, one octave. */
export const PENTATONIC = [0, 2, 4, 7, 9] as const;
export const DORIAN = [0, 2, 3, 5, 7, 9, 10] as const;

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Every note of a scale across `octaves` octaves above `rootMidi`, as frequencies. */
export function scaleHz(rootMidi: number, steps: readonly number[], octaves: number): number[] {
  const notes: number[] = [];
  for (let octave = 0; octave < octaves; octave++) {
    for (const step of steps) notes.push(midiToHz(rootMidi + octave * 12 + step));
  }
  return notes;
}
