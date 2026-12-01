// Attenuate the low-level residual left by RNNoise between phrases.
const OPEN_LEVEL = 10 ** (-46 / 20)
const CLOSE_LEVEL = 10 ** (-52 / 20)
const QUIET_GAIN = 10 ** (-18 / 20)

class NexoResidualNoiseProcessor extends AudioWorkletProcessor {
  envelope = 0
  gain = 1
  hold = 0
  holdSamples = Math.round(sampleRate * 0.12)
  detectorAttack = 1 - Math.exp(-1 / (sampleRate * 0.002))
  detectorRelease = 1 - Math.exp(-1 / (sampleRate * 0.025))
  gainAttack = 1 - Math.exp(-1 / (sampleRate * 0.003))
  gainRelease = 1 - Math.exp(-1 / (sampleRate * 0.08))

  process(inputs, outputs) {
    const input = inputs[0]?.[0]
    const output = outputs[0]?.[0]
    if (!input || !output) return true

    for (let i = 0; i < output.length; i++) {
      const sample = input[i]
      const level = Math.abs(sample)
      const detectorRate = level > this.envelope ? this.detectorAttack : this.detectorRelease
      this.envelope += detectorRate * (level - this.envelope)

      if (this.envelope >= OPEN_LEVEL || (this.hold > 0 && this.envelope >= CLOSE_LEVEL)) {
        this.hold = this.holdSamples
      } else if (this.hold > 0) {
        this.hold--
      }

      // Soft knee for quieter speech that falls between the two thresholds.
      const knee = Math.max(0, Math.min(1, (this.envelope - CLOSE_LEVEL) / (OPEN_LEVEL - CLOSE_LEVEL)))
      const target = this.hold > 0 ? 1 : QUIET_GAIN + (1 - QUIET_GAIN) * knee
      const gainRate = target > this.gain ? this.gainAttack : this.gainRelease
      this.gain += gainRate * (target - this.gain)
      output[i] = sample * this.gain
    }

    return true
  }
}

registerProcessor('nexo-residual-noise', NexoResidualNoiseProcessor)
