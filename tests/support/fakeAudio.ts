/**
 * A strict stand-in for the Web Audio API. It throws where browsers throw (a zero
 * target for an exponential ramp, negative or non-finite times, starting a source
 * twice) and records every source, so tests can check each sound starts and stops.
 */

function finite(name: string, ...values: number[]) {
  for (const v of values) {
    if (!Number.isFinite(v)) throw new TypeError(`${name}: non-finite value ${v}`);
  }
}

function time(name: string, t: number) {
  finite(name, t);
  if (t < 0) throw new RangeError(`${name}: negative time ${t}`);
}

export class FakeParam {
  value: number;
  readonly log: string[] = [];
  constructor(value = 0) {
    this.value = value;
  }
  setValueAtTime(v: number, t: number) {
    finite('setValueAtTime', v);
    time('setValueAtTime', t);
    this.value = v;
    return this;
  }
  linearRampToValueAtTime(v: number, t: number) {
    finite('linearRampToValueAtTime', v);
    time('linearRampToValueAtTime', t);
    this.value = v;
    return this;
  }
  exponentialRampToValueAtTime(v: number, t: number) {
    finite('exponentialRampToValueAtTime', v);
    time('exponentialRampToValueAtTime', t);
    if (Math.abs(v) < 1.4e-45) throw new RangeError('exponentialRampToValueAtTime: target is 0');
    this.value = v;
    return this;
  }
  setTargetAtTime(v: number, t: number, constant: number) {
    finite('setTargetAtTime', v, constant);
    time('setTargetAtTime', t);
    if (constant < 0) throw new RangeError('setTargetAtTime: negative time constant');
    this.value = v;
    return this;
  }
  cancelScheduledValues(t: number) {
    time('cancelScheduledValues', t);
    return this;
  }
}

export class FakeNode {
  readonly connections: unknown[] = [];
  constructor(readonly context: FakeAudioContext) {}
  connect<T>(target: T): T {
    if (target === undefined || target === null) throw new TypeError('connect: no target');
    this.connections.push(target);
    return target;
  }
  disconnect() {
    this.connections.length = 0;
  }
}

export class FakeSource extends FakeNode {
  started = false;
  stopped = false;
  startAt = 0;
  stopAt = Infinity;
  start(t = 0, offset = 0) {
    time('start', t);
    finite('start offset', offset);
    if (this.started) throw new Error('InvalidStateError: started twice');
    this.started = true;
    this.startAt = t;
  }
  stop(t = 0) {
    time('stop', t);
    if (!this.started) throw new Error('InvalidStateError: stopped before start');
    this.stopped = true;
    this.stopAt = t;
  }
}

export class FakeOscillator extends FakeSource {
  type: OscillatorType = 'sine';
  readonly frequency = new FakeParam(440);
  readonly detune = new FakeParam(0);
}

export class FakeBufferSource extends FakeSource {
  buffer: FakeBuffer | null = null;
  loop = false;
  readonly playbackRate = new FakeParam(1);
  override start(t = 0, offset = 0) {
    if (!this.buffer) throw new Error('buffer source started without a buffer');
    super.start(t, offset);
  }
}

export class FakeBuffer {
  readonly duration: number;
  private readonly channels: Float32Array[];
  constructor(
    readonly numberOfChannels: number,
    readonly length: number,
    readonly sampleRate: number,
  ) {
    if (length < 1) throw new RangeError('createBuffer: empty buffer');
    this.duration = length / sampleRate;
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  getChannelData(channel: number) {
    const data = this.channels[channel];
    if (!data) throw new RangeError(`getChannelData: no channel ${channel}`);
    return data;
  }
}

export class FakeAudioContext {
  currentTime = 0;
  readonly sampleRate = 8000;
  state: AudioContextState = 'running';
  readonly destination = new FakeNode(this);
  readonly sources: FakeSource[] = [];

  private track<T extends FakeSource>(source: T): T {
    this.sources.push(source);
    return source;
  }
  createOscillator() {
    return this.track(new FakeOscillator(this));
  }
  createBufferSource() {
    return this.track(new FakeBufferSource(this));
  }
  createGain() {
    return Object.assign(new FakeNode(this), { gain: new FakeParam(1) });
  }
  createBiquadFilter() {
    return Object.assign(new FakeNode(this), {
      type: 'lowpass' as BiquadFilterType,
      frequency: new FakeParam(350),
      Q: new FakeParam(1),
      gain: new FakeParam(0),
      detune: new FakeParam(0),
    });
  }
  createConvolver() {
    return Object.assign(new FakeNode(this), { buffer: null as FakeBuffer | null });
  }
  createDynamicsCompressor() {
    return Object.assign(new FakeNode(this), {
      threshold: new FakeParam(-24),
      knee: new FakeParam(30),
      ratio: new FakeParam(12),
      attack: new FakeParam(0.003),
      release: new FakeParam(0.25),
    });
  }
  createBuffer(channels: number, length: number, sampleRate: number) {
    return new FakeBuffer(channels, length, sampleRate);
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }
  decodeAudioData() {
    return Promise.reject(new Error('no decoding in tests'));
  }
}

/** The fake, typed as the real thing for code that takes a context. */
export function fakeContext(): FakeAudioContext & BaseAudioContext {
  return new FakeAudioContext() as unknown as FakeAudioContext & BaseAudioContext;
}
