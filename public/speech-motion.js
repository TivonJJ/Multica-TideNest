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
