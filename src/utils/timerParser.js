/**
 * Detects time durations in cooking instructions (e.g. "10 mins", "5-7 minutes",
 * "1 hour", "30 seconds", "1 hr 15 mins") and splits text into prose + timer tokens.
 */

const DURATION_REGEX =
  /(\b\d+(?:\.\d+)?(?:\s*(?:-|–|to)\s*\d+(?:\.\d+)?)?\s*(?:hours?|hrs?|hr|minutes?|mins?|min|seconds?|secs?|sec)\b)/gi;

const UNIT_TO_SECONDS = {
  hour: 3600,
  hours: 3600,
  hr: 3600,
  hrs: 3600,
  minute: 60,
  minutes: 60,
  min: 60,
  mins: 60,
  second: 1,
  seconds: 1,
  sec: 1,
  secs: 1,
};

export const parseDurationToSeconds = (durationLabel) => {
  if (!durationLabel) return 0;
  // For ranges like "10-12 mins" or "5 to 7 minutes", use the upper/first sensible bound (average or upper)
  const match = durationLabel.match(
    /(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|hr|minutes?|mins?|min|seconds?|secs?|sec)/i
  );
  if (!match) return 0;

  const first = parseFloat(match[1]);
  const second = match[2] ? parseFloat(match[2]) : null;
  const unit = match[3].toLowerCase();
  const factor = UNIT_TO_SECONDS[unit] || 60;

  // Use midpoint rounded for ranges, or exact value for single numbers
  const amount = second ? Math.round((first + second) / 2) : first;
  return Math.max(5, Math.round(amount * factor));
};

/**
 * Splits a step instruction string into an array of segments:
 * { type: "text", value } | { type: "timer", label, seconds, key }
 */
export const tokenizeStepWithTimers = (text = "") => {
  if (!text) return [];
  const segments = [];
  let lastIndex = 0;
  let match;
  const regex = new RegExp(DURATION_REGEX.source, "gi");

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: "text",
        value: text.slice(lastIndex, match.index),
      });
    }

    const label = match[0];
    const seconds = parseDurationToSeconds(label);
    if (seconds > 0) {
      segments.push({
        type: "timer",
        label,
        seconds,
        key: `${match.index}-${label}`,
      });
    } else {
      segments.push({ type: "text", value: label });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({
      type: "text",
      value: text.slice(lastIndex),
    });
  }

  return segments;
};

export const formatCountdown = (totalSeconds = 0) => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};
