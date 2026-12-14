import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AppState } from 'react-native'
import type { Tier } from '../domain/types'
import {
  configureNotifications,
  cancelRestAlerts,
  clearScheduledRestAlerts,
  scheduleRestAlerts,
} from '../platform/notifications'
import { clearRestTimer, loadRestTimer, saveRestTimer } from '../platform/restTimerStorage'
import { useApp } from './context'
import type { RestTimerState } from './restTimer'

export interface RestContextValue {
  /** The timer for the active session only. */
  rest: RestTimerState | null
  resting: boolean
  /** The full-screen countdown is tucked away for the current rest. */
  minimized: boolean
  startRest: (tier: Tier) => void
  dismissRest: () => void
  minimizeRest: () => void
  expandRest: () => void
}

const RestContext = createContext<RestContextValue | null>(null)

export function useRest(): RestContextValue {
  const context = useContext(RestContext)
  if (!context) throw new Error('useRest must be used inside RestProvider')
  return context
}

export function RestProvider({ children }: { children: ReactNode }) {
  const { data } = useApp()
  const [rest, setRest] = useState<RestTimerState | null>(() => loadRestTimer())
  // Keyed by the rest start so a new rest opens the full-screen view again.
  const [minimizedFor, setMinimizedFor] = useState<number | null>(null)
  const [notificationsReady, setNotificationsReady] = useState(false)
  const notificationIds = useRef<string[]>([])
  const scheduledFor = useRef<number | null>(null)

  const activeRest = rest && rest.sessionId === data.activeSession?.id ? rest : null

  const startRest = useCallback(
    (tier: Tier) => {
      const range = data.settings.restByTier[tier]
      const sessionId = data.activeSession?.id
      if (!range || range.max <= 0 || !sessionId) return
      setRest({
        startedAt: Date.now(),
        min: range.min,
        max: range.max,
        sessionId,
        blocked: range.min > 0,
      })
    },
    [data.settings.restByTier, data.activeSession?.id],
  )

  const dismissRest = useCallback(() => setRest(null), [])
  const minimizeRest = useCallback(
    () => setMinimizedFor(activeRest?.startedAt ?? null),
    [activeRest?.startedAt],
  )
  const expandRest = useCallback(() => setMinimizedFor(null), [])
  const minimized = activeRest !== null && minimizedFor === activeRest.startedAt

  // Prepare the notification channel and clear alerts left over from a prior
  // process before we reschedule the restored timer.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      await configureNotifications()
      await clearScheduledRestAlerts()
      if (!cancelled) setNotificationsReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Mirror the timer to storage; a finished or discarded session leaves a
  // stale timer behind, so clear the saved copy too.
  useEffect(() => {
    if (activeRest) saveRestTimer(activeRest)
    else clearRestTimer()
  }, [activeRest])

  // Rest unlocks itself once the minimum rest time has passed. The timer bar's
  // own ticker only drives the countdown display.
  useEffect(() => {
    if (!activeRest?.blocked) return
    const remaining = activeRest.startedAt + activeRest.min * 1000 - Date.now()
    const id = setTimeout(
      () =>
        setRest((current) =>
          current?.startedAt === activeRest.startedAt ? { ...current, blocked: false } : current,
        ),
      Math.max(0, remaining),
    )
    return () => clearTimeout(id)
  }, [activeRest?.blocked, activeRest?.startedAt, activeRest?.min])

  // Backgrounded JS timers are throttled or paused, so recompute the block the
  // moment the app is active again.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return
      setRest((current) => {
        if (!current) return current
        const elapsed = (Date.now() - current.startedAt) / 1000
        if (elapsed >= current.min && current.blocked) return { ...current, blocked: false }
        return current
      })
    })
    return () => subscription.remove()
  }, [])

  // Schedule the local "rest ready" / "max rest" notifications. They survive
  // the app being backgrounded or locked, which foreground JS timers do not.
  useEffect(() => {
    if (!notificationsReady) return

    const cancel = () => {
      if (notificationIds.current.length > 0) {
        void cancelRestAlerts(notificationIds.current)
        notificationIds.current = []
      }
      scheduledFor.current = null
    }

    if (!activeRest || !data.settings.restAlerts) {
      cancel()
      return
    }

    if (scheduledFor.current === activeRest.startedAt) return
    scheduledFor.current = activeRest.startedAt

    const current = activeRest
    void (async () => {
      const ids = await scheduleRestAlerts(current)
      // A newer rest may have started while permission/scheduling was pending.
      if (scheduledFor.current !== current.startedAt) {
        await cancelRestAlerts(ids)
        return
      }
      if (notificationIds.current.length > 0) await cancelRestAlerts(notificationIds.current)
      notificationIds.current = ids
    })()
  }, [notificationsReady, activeRest, data.settings.restAlerts])

  useEffect(() => {
    return () => {
      if (notificationIds.current.length > 0) void cancelRestAlerts(notificationIds.current)
    }
  }, [])

  return (
    <RestContext.Provider
      value={{
        rest: activeRest,
        resting: activeRest?.blocked ?? false,
        minimized,
        startRest,
        dismissRest,
        minimizeRest,
        expandRest,
      }}
    >
      {children}
    </RestContext.Provider>
  )
}
