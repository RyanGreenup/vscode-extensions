// Pure numeric helpers. No state and no editor API.

const HALF = 0.5;
const CUBIC_GAIN = 4;
const CUBIC_POWER = 3;
const EASE_OUT_SLOPE = -2;
const EASE_OUT_OFFSET = 2;
const EASE_OUT_DIVISOR = 2;

/**
 * Ease a progress value so that it starts slowly, speeds up, then slows down.
 *
 * @param progress - Linear progress, from 0 to 1.
 * @returns The eased progress, from 0 to 1.
 */
export const easeInOutCubic = (progress: number): number =>
  progress < HALF
    ? CUBIC_GAIN * progress ** CUBIC_POWER
    : 1 -
      (EASE_OUT_SLOPE * progress + EASE_OUT_OFFSET) ** CUBIC_POWER /
        EASE_OUT_DIVISOR;

export interface LerpInput {
  from: number;
  progress: number;
  to: number;
}

/**
 * Interpolate linearly between two numbers.
 *
 * @param input - The two end points, and how far along to go (0 to 1).
 * @returns The interpolated value.
 */
export const lerp = (input: LerpInput): number =>
  input.from + (input.to - input.from) * input.progress;

export interface ClampInput {
  max: number;
  min: number;
  value: number;
}

/**
 * Limit a number to a closed range.
 *
 * @param input - The value and the range it must stay inside.
 * @returns The value, moved to the nearest bound when it is out of range.
 */
export const clamp = (input: ClampInput): number =>
  Math.min(input.max, Math.max(input.min, input.value));

/**
 * Pick the preset that follows the one closest to the current value, wrapping
 * around at the end of the list.
 *
 * @param current - The value to measure the presets against.
 * @param presets - The values to cycle through, in order.
 * @returns The next preset, or the current value when there are no presets.
 */
export const nextPreset = (
  current: number,
  presets: readonly number[],
): number => {
  const distances = presets.map((preset) => Math.abs(preset - current));
  const nearest = distances.indexOf(Math.min(...distances));

  return presets[(nearest + 1) % presets.length] ?? current;
};
