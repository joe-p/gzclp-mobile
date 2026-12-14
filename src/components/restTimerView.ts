import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { restStatus } from '../domain/rest'
import type { RestPhase, RestStatus } from '../domain/rest'
import { formatDuration } from '../domain/units'
import { confirmAction } from '../platform/confirm'
import { hapticSuccess, hapticWarning } from '../platform/haptics'

export const REST_PHASE_LABELS: Record<RestPhase, string> = {
  blocked: 'Resting',
  ready: 'Rest ready',
  max: 'Max rest',
}

/**
 * Ticks while rest runs and fires the ready/max haptic once per phase. The
 * compact bar and the full-screen view share it so their numbers agree.
 */
export function useRestClock(
  startedAt: number,
  min: number,
  max: number,
  haptics: boolean,
): RestStatus {
  const [now, setNow] = useState(() => Date.now())
  const lastPhaseRef = useRef<RestPhase | null>(null)

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const id = setInterval(tick, 250)
    // Backgrounded timers are throttled, so resync the moment the app returns.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick()
    })
    return () => {
      clearInterval(id)
      subscription.remove()
    }
  }, [])

  const elapsed = Math.max(0, (now - startedAt) / 1000)
  const status = restStatus(min, max, elapsed)

  useEffect(() => {
    const previous = lastPhaseRef.current
    lastPhaseRef.current = status.phase
    if (!haptics || previous === null || previous === status.phase) return
    if (status.phase === 'blocked') return
    if (status.phase === 'max') hapticWarning()
    else hapticSuccess()
  }, [status.phase, haptics])

  return status
}

/** Ending rest before the minimum asks for confirmation; after it, skip freely. */
export async function confirmEndRest(min: number, toMin: number): Promise<boolean> {
  if (toMin <= 0) return true
  return confirmAction({
    title: 'End rest early?',
    message: `The minimum is ${formatDuration(min)}. You have ${formatDuration(toMin)} left.`,
    confirmLabel: 'End rest',
  })
}
