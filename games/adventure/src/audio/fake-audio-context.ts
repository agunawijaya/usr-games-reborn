/** A minimal stand-in for AudioContext, enough to build and inspect SoundBook's graph in node. */

export class FakeParam {
  value = 0;
  readonly events: { kind: string; value: number; time: number }[] = [];
  setValueAtTime(value: number, time: number): this {
    this.value = value;
    this.events.push({ kind: 'set', value, time });
    return this;
  }
  linearRampToValueAtTime(value: number, time: number): this {
    this.events.push({ kind: 'linear', value, time });
    return this;
  }
  exponentialRampToValueAtTime(value: number, time: number): this {
    this.events.push({ kind: 'exp', value, time });
    return this;
  }
  setTargetAtTime(value: number, time: number): this {
    this.value = value;
    this.events.push({ kind: 'target', value, time });
    return this;
  }
  cancelScheduledValues(): this {
    return this;
  }
}

export class FakeNode {
  readonly connections: unknown[] = [];
  disconnected = false;
  started: number | undefined;
  stopTimes: (number | undefined)[] = [];
  onended: (() => void) | null = null;
  type = '';
  loop = false;
  buffer: FakeBuffer | null = null;
  readonly gain = new FakeParam();
  readonly frequency = new FakeParam();
  readonly Q = new FakeParam();
  constructor(readonly kind: string) {}
  connect(target: unknown): unknown {
    this.connections.push(target);
    return target;
  }
  disconnect(): void {
    this.disconnected = true;
  }
  start(when?: number): void {
    this.started = when ?? 0;
  }
  stop(when?: number): void {
    this.stopTimes.push(when);
  }
}

export class FakeBuffer {
  readonly channels: Float32Array[];
  constructor(
    readonly numberOfChannels: number,
    readonly length: number,
    readonly sampleRate: number,
  ) {
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  get duration(): number {
    return this.length / this.sampleRate;
  }
  getChannelData(channel: number): Float32Array {
    return this.channels[channel] as Float32Array;
  }
}

export class FakeAudioContext {
  currentTime = 0;
  sampleRate = 8000;
  state = 'running';
  readonly destination = new FakeNode('destination');
  readonly nodes: FakeNode[] = [];
  readonly buffers: FakeBuffer[] = [];
  closed = false;

  private make(kind: string): FakeNode {
    const node = new FakeNode(kind);
    this.nodes.push(node);
    return node;
  }
  createGain = (): FakeNode => this.make('gain');
  createOscillator = (): FakeNode => this.make('oscillator');
  createBufferSource = (): FakeNode => this.make('source');
  createBiquadFilter = (): FakeNode => this.make('filter');
  createConvolver = (): FakeNode => this.make('convolver');
  createBuffer(channels: number, length: number, sampleRate: number): FakeBuffer {
    const buffer = new FakeBuffer(channels, length, sampleRate);
    this.buffers.push(buffer);
    return buffer;
  }
  resume(): Promise<void> {
    this.state = 'running';
    return Promise.resolve();
  }
  close(): Promise<void> {
    this.closed = true;
    return Promise.resolve();
  }
  ofKind(kind: string): FakeNode[] {
    return this.nodes.filter((node) => node.kind === kind);
  }
  asContext(): AudioContext {
    return this as unknown as AudioContext;
  }
}
