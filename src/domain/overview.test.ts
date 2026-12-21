import { describe, expect, it } from 'vitest'
import { upcomingWorkouts, workoutTimeEstimate } from './overview'
import { PROGRAM_DAYS, trackKey } from './program'
import type { RestByTier, TrackKey, TrackState } from './types'

describe('upcomingWorkouts', () => {
  it('returns the next four workouts starting at the next day', () => {
    const workouts = upcomingWorkouts(PROGRAM_DAYS, 0, 4)
    expect(workouts.map((workout) => workout.day.id)).toEqual(['A1', 'B1', 'A2', 'B2'])
    expect(workouts.map((workout) => workout.offset)).toEqual([0, 1, 2, 3])
  })

  it('wraps around the end of the rotation', () => {
    const workouts = upcomingWorkouts(PROGRAM_DAYS, 2, 4)
    expect(workouts.map((workout) => workout.day.id)).toEqual(['A2', 'B2', 'A1', 'B1'])
    expect(workouts.map((workout) => workout.index)).toEqual([2, 3, 0, 1])
  })

  it('normalizes negative and out-of-range indices', () => {
    expect(upcomingWorkouts(PROGRAM_DAYS, -1, 1)[0].day.id).toBe('B2')
    expect(upcomingWorkouts(PROGRAM_DAYS, 9, 1)[0].day.id).toBe('B1')
    expect(upcomingWorkouts(PROGRAM_DAYS, Number.NaN, 1)[0].day.id).toBe('A1')
  })

  it('returns an empty list when there is nothing to show', () => {
    expect(upcomingWorkouts(PROGRAM_DAYS, 0, 0)).toEqual([])
    expect(upcomingWorkouts([], 0, 4)).toEqual([])
  })
})

describe('workoutTimeEstimate', () => {
  const restByTier: RestByTier = {
    T1: { min: 180, max: 300 },
    T2: { min: 120, max: 180 },
    T3: { min: 60, max: 90 },
  }

  function tracksAtStage(stage: number): Record<TrackKey, TrackState> {
    const tracks: Record<TrackKey, TrackState> = {}
    for (const day of PROGRAM_DAYS) {
      for (const slot of day.slots) {
        tracks[trackKey(slot.liftId, slot.tier)] = { weight: 100, stage }
      }
    }
    return tracks
  }

  it('uses 45 seconds per set, includes warmups, and adds every tier min/max rest', () => {
    const a1 = PROGRAM_DAYS[0]
    // 11 work sets (5 T1, 3 T2, 3 T3) plus 8 warmup sets for squat and bench.
    const setSeconds = (11 + 8) * 45
    const minRest = 5 * 180 + 3 * 120 + 3 * 60
    const maxRest = 5 * 300 + 3 * 180 + 3 * 90

    expect(workoutTimeEstimate(a1, tracksAtStage(0), restByTier, 45)).toEqual({
      minSeconds: setSeconds + minRest,
      maxSeconds: setSeconds + maxRest,
    })
  })

  it('follows the current stage set count and adds extra T3 slots', () => {
    const day = {
      ...PROGRAM_DAYS[0],
      slots: [...PROGRAM_DAYS[0].slots, { liftId: 'row', tier: 'T3' as const }],
    }
    const tracks = tracksAtStage(2)
    tracks[trackKey('squat', 'T1')] = { weight: 100, stage: 2 }

    const estimate = workoutTimeEstimate(day, tracks, restByTier, 45)
    // T1 stage 3 has 10 sets, T2 has 3, and two T3 slots have 6; plus 8 warmups.
    const setSeconds = (19 + 8) * 45
    const minRest = 10 * 180 + 3 * 120 + 6 * 60
    const maxRest = 10 * 300 + 3 * 180 + 6 * 90
    expect(estimate).toEqual({
      minSeconds: setSeconds + minRest,
      maxSeconds: setSeconds + maxRest,
    })
  })
})
