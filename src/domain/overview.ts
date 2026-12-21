import { stageSpec, trackKey } from './program'
import { normalizeRestRange } from './rest'
import { warmupSets } from './warmup'
import type { ProgramDay, RestByTier, TrackKey, TrackState } from './types'

export interface UpcomingWorkout {
  day: ProgramDay
  /** Position of the day in the rotation. */
  index: number
  /** Distance from the next workout, starting at 0. */
  offset: number
}

/**
 * The next `count` workouts in the rotation, wrapping around at the end. The
 * `nextDayIndex` is clamped defensively because it comes from stored data.
 */
export function upcomingWorkouts(
  days: readonly ProgramDay[],
  nextDayIndex: number,
  count: number,
): UpcomingWorkout[] {
  if (days.length === 0 || count <= 0) return []

  const raw = Number.isFinite(nextDayIndex) ? Math.trunc(nextDayIndex) : 0
  const start = ((raw % days.length) + days.length) % days.length

  return Array.from({ length: count }, (_, offset) => {
    const index = (start + offset) % days.length
    return { day: days[index], index, offset }
  })
}

/** Rough time to perform one set, including setup and the set itself. */
export const SET_TIME_SECONDS = 45

export interface WorkoutTimeEstimate {
  /** Every set done at the tier's minimum rest. */
  minSeconds: number
  /** Every set done at the tier's maximum rest. */
  maxSeconds: number
}

/**
 * Estimates a day's time at 45 seconds per set, including warmup set time,
 * plus rest for each work set. The range uses every tier's minimum rest as the
 * low end and maximum rest as the high end. Warmup sets take time but do not
 * add rest.
 */
export function workoutTimeEstimate(
  day: ProgramDay,
  tracks: Record<TrackKey, TrackState>,
  restByTier: RestByTier,
  bar: number,
): WorkoutTimeEstimate {
  let minSeconds = 0
  let maxSeconds = 0

  for (const slot of day.slots) {
    const track = tracks[trackKey(slot.liftId, slot.tier)]
    const stage = track?.stage ?? 0
    const { sets } = stageSpec(slot.tier, stage)
    const range = normalizeRestRange(restByTier[slot.tier])
    const warmupCount = warmupSets(slot.liftId, slot.tier, track?.weight ?? 0, bar).reduce(
      (total, set) => total + set.sets,
      0,
    )
    const setSeconds = (sets + warmupCount) * SET_TIME_SECONDS
    minSeconds += setSeconds + sets * range.min
    maxSeconds += setSeconds + sets * range.max
  }

  return { minSeconds, maxSeconds }
}
