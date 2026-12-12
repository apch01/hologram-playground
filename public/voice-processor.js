// Keep a short lead-in so speech detection doesn't cut off the first syllable.
// No samples go to the output. A complete utterance is handed to the player.
class Listener extends AudioWorkletProcessor {
  constructor() {
    super();
    this.lead = Math.round(0.17 * sampleRate);
    this.buffer = new Float32Array(sampleRate * 6);
    this.port.onmessage = () => this.reset();
    this.reset();
  }
  reset() {
    this.index = 0;
    this.speech = 0;
    this.quiet = 0;
    this.wait = false;
    this.buffer.fill(0);
  }
  process(inputs) {
    const samples = inputs[0]?.[0];
    if (!samples || this.wait) return true;
    let sum = 0;
    for (const sample of samples) sum += sample * sample;
    const loud = Math.sqrt(sum / samples.length) > 0.019;
    if (this.speech === 0 && !loud) {
      if (this.index + samples.length > this.lead) {
        this.buffer.copyWithin(
          0,
          this.index + samples.length - this.lead,
          this.index,
        );
        this.index = this.lead - samples.length;
      }
    }
    const n = Math.min(samples.length, this.buffer.length - this.index);
    this.buffer.set(samples.subarray(0, n), this.index);
    this.index += n;
    if (loud) {
      const prior = this.speech;
      this.speech += n;
      this.quiet = 0;
      if (prior < 0.06 * sampleRate && this.speech >= 0.06 * sampleRate)
        this.port.postMessage("hearing");
    } else if (this.speech > 0) this.quiet += n;
    if (this.index === this.buffer.length || this.quiet > 0.58 * sampleRate) {
      if (this.speech < 0.06 * sampleRate) {
        this.reset();
        return true;
      }
      const phrase = this.buffer.slice(
        0,
        this.index - Math.max(0, this.quiet - Math.round(0.08 * sampleRate)),
      );
      this.wait = true;
      this.buffer.fill(0);
      this.port.postMessage(phrase, [phrase.buffer]);
    }
    return true;
  }
}
registerProcessor("listener", Listener);
