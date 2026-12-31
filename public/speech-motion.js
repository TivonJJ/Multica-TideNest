// Visual cadence for text replies; no microphone or message content needed.
// Vary the syllable length and leave a breath between groups of syllables.
export function mouthLevel(age, duration) {
  if (age <= 0 || age >= duration) return 0;
  const beat = age * 4.45 + 0.13 * Math.sin(age * 6.3);
  const pulse = Math.sin(Math.PI * (beat % 1));
  const breath = Math.max(0, Math.min(1, (5.25 - (beat % 6)) * 3));
  const fade = Math.min(1, (duration - age) * 9);
  return pulse * breath * fade * (0.81 + 0.19 * Math.cos(7.4 * age));
}

export function replyMood(kind) {
  if (kind === "blocked") return "worried";
  if (kind === "done") return "joy";
  return kind === "reply" || kind === "test" ? "smile" : null;
}

// Pause between glances so a long wait does not look like a looping nod.
export function waitingPose(age, working) {
  const phase = age % 9;
  const pulse = (start, span) => {
    const t = (phase - start) / span;
    return t > 0 && t < 1 ? Math.sin(Math.PI * t) ** 2 : 0;
  };
  const side = Math.floor(age / 9) % 2 ? -1 : 1;
  const think = pulse(0, 2.6);
  const read = pulse(2.2, 5.8);
  const scan = working ? Math.sin(age * 4.2) * read : 0;
  const raise = Math.min(1,phase/0.72, Math.max(0,(3.1-phase)/0.85));
  return {
    raise: raise * raise * (3 - 2 * raise),
    x: side * (1.3 * think - 0.78 * read) + 0.24 * scan,
    y: 0.48 * think - (working ? 0.94 : 0.62) * read,
    tilt: side * (0.155 * think - 0.08 * read),
    nod: -0.105 * think + 0.185 * read + 0.016 * scan,
  };
}
