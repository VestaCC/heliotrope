const SILENCE = 0.0001;
const ECHO_SECONDS = 0.36;

export function noteToFrequency(midiNote) {
  return 440 * 2 ** ((midiNote - 69) / 12);
}

// Makes every sound from oscillators and noise. Sounds go through one of two channels,
// 'music' or 'effects', which can be muted separately and share an echo.
export class Synth {
  constructor() {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    this.context = new AudioContext();
    this.output = this.#createGain(0.8);
    this.output.connect(this.context.createDynamicsCompressor()).connect(this.context.destination);
    const echo = this.#createEcho();
    this.channels = {
      music: this.#createChannel(echo),
      effects: this.#createChannel(echo),
    };
    this.noise = this.#createNoise();
    this.fire = this.#createFire();
  }

  get now() {
    return this.context.currentTime;
  }

  setEnabled(channelName, isEnabled) {
    const channel = this.channels[channelName];
    channel.isEnabled = isEnabled;
    for (const gain of [channel.direct, channel.echo]) {
      gain.gain.setTargetAtTime(Number(isEnabled), this.now, 0.05);
    }
  }

  playTone(
    frequency,
    {
      delay = 0,
      duration = 0.4,
      volume = 0.15,
      wave = 'sine',
      slideTo = null,
      attack = 0.005,
      echo = 0.3,
      channel = 'effects',
    } = {},
  ) {
    const { isEnabled, direct, echo: echoInput } = this.channels[channel];
    if (!isEnabled) {
      return;
    }
    const start = this.now + Math.max(0, delay);
    const end = start + duration;
    const oscillator = this.context.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) {
      oscillator.frequency.exponentialRampToValueAtTime(slideTo, end);
    }
    const envelope = this.#createGain(SILENCE);
    envelope.gain.setValueAtTime(SILENCE, start);
    envelope.gain.linearRampToValueAtTime(volume, start + attack);
    envelope.gain.exponentialRampToValueAtTime(SILENCE, end);
    oscillator.connect(envelope).connect(direct);
    if (echo) {
      envelope.connect(this.#createGain(echo)).connect(echoInput);
    }
    oscillator.start(start);
    oscillator.stop(end + 0.05);
  }

  playNoise({ frequency, slideTo = null, delay = 0, duration = 0.2, volume = 0.2, focus = 1 }) {
    const { isEnabled, direct } = this.channels.effects;
    if (!isEnabled) {
      return;
    }
    const start = this.now + delay;
    const end = start + duration;
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.#createFilter('bandpass', frequency, focus);
    filter.frequency.setValueAtTime(frequency, start);
    if (slideTo) {
      filter.frequency.exponentialRampToValueAtTime(slideTo, end);
    }
    const envelope = this.#createGain(volume);
    envelope.gain.setValueAtTime(volume, start);
    envelope.gain.exponentialRampToValueAtTime(SILENCE, end);
    source.connect(filter).connect(envelope).connect(direct);
    source.start(start, Math.random() * 0.5);
    source.stop(end + 0.02);
  }

  // A soft plucked note, like a thumb piano.
  pluck(midiNote, volume = 0.14, delay = 0, channel = 'effects') {
    const frequency = noteToFrequency(midiNote);
    this.playTone(frequency, { delay, duration: 0.9, volume, echo: 0.45, channel });
    this.playTone(frequency * 3.01, {
      delay,
      duration: 0.16,
      volume: volume * 0.3,
      echo: 0,
      channel,
    });
  }

  // A slow, wide chord note that swells and fades.
  playPad(frequency, start, duration, volume) {
    const oscillator = this.context.createOscillator();
    oscillator.type = 'sawtooth';
    oscillator.frequency.value = frequency;
    const filter = this.#createFilter('lowpass', 260, 0.5);
    filter.frequency.setValueAtTime(260, start);
    filter.frequency.linearRampToValueAtTime(900, start + duration * 0.5);
    filter.frequency.linearRampToValueAtTime(260, start + duration);
    const envelope = this.#createGain(0);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + duration * 0.35);
    envelope.gain.linearRampToValueAtTime(0, start + duration + 0.6);
    oscillator.connect(filter).connect(envelope).connect(this.channels.music.direct);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.7);
  }

  setFireLevel(level) {
    this.fire.gain.gain.setTargetAtTime(level * 0.26, this.now, 0.04);
    this.fire.filter.frequency.setTargetAtTime(320 + level * 700, this.now, 0.08);
  }

  #createGain(value) {
    const gain = this.context.createGain();
    gain.gain.value = value;
    return gain;
  }

  #createFilter(type, frequency, focus = 1) {
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = focus;
    return filter;
  }

  #createChannel(echoInput) {
    const channel = {
      isEnabled: true,
      direct: this.#createGain(1),
      echo: this.#createGain(1),
    };
    channel.direct.connect(this.output);
    channel.echo.connect(echoInput);
    return channel;
  }

  #createEcho() {
    const delay = this.context.createDelay(1);
    const filter = this.#createFilter('lowpass', 2200);
    delay.delayTime.value = ECHO_SECONDS;
    delay.connect(filter);
    filter.connect(this.#createGain(0.38)).connect(delay);
    filter.connect(this.#createGain(0.32)).connect(this.output);
    return delay;
  }

  #createNoise() {
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(1, sampleRate, sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  // The roar of a blaze runs all the time and is silent until it's needed.
  #createFire() {
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.#createFilter('bandpass', 500, 0.6);
    const gain = this.#createGain(0);
    source.connect(filter).connect(gain).connect(this.channels.effects.direct);
    source.start();
    return { filter, gain };
  }
}
