import { Modal, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { resolveLift } from '../domain/program'
import { nextOpenSet } from '../domain/session'
import { formatDuration, formatWeight } from '../domain/units'
import { useApp } from '../store/context'
import { useRest } from '../store/RestProvider'
import { radius, spacing, useStyles, useTheme } from '../theme'
import type { Colors } from '../theme'
import { AppText } from './ui/AppText'
import { Button } from './ui/Button'
import { REST_PHASE_LABELS, confirmEndRest, useRestClock } from './restTimerView'

interface RestTimerOverlayProps {
  startedAt: number
  min: number
  max: number
  haptics: boolean
  /** What comes after this rest, e.g. `T1 · Squat · Set 3/5 · 185 lb`. */
  context: string
  onDismiss: () => void
  onMinimize: () => void
}

type ReadoutTone = 'default' | 'accent' | 'miss'

interface ReadoutProps {
  label: string
  value: string
  tone?: ReadoutTone
}

/** One "label + big number" pair in the full-screen countdown. */
function Readout({ label, value, size, tone = 'default' }: ReadoutProps & { size: number }) {
  const styles = useStyles(createStyles)
  const toneStyle =
    tone === 'accent' ? styles.accentText : tone === 'miss' ? styles.missText : null

  return (
    <View style={styles.readout}>
      <AppText variant="label" style={[styles.readoutLabel, toneStyle]}>
        {label}
      </AppText>
      <AppText
        variant="number"
        style={[styles.time, { fontSize: size, lineHeight: size * 1.06 }, toneStyle]}
      >
        {value}
      </AppText>
    </View>
  )
}

/**
 * Rest countdown that fills the screen so the remaining seconds are legible
 * from across the room. Optional: the compact bar stays the default.
 */
export function RestTimerOverlay({
  startedAt,
  min,
  max,
  haptics,
  context,
  onDismiss,
  onMinimize,
}: RestTimerOverlayProps) {
  const status = useRestClock(startedAt, min, max, haptics)
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const { width, height } = useWindowDimensions()
  const styles = useStyles(createStyles)

  const blocked = status.phase === 'blocked'
  const maxed = status.phase === 'max'
  // Seconds rested past the max-rest warning.
  const pastMax = Math.max(0, status.overtime - (max - min))
  const maxValue = maxed ? `+${formatDuration(pastMax)}` : formatDuration(status.toMax)
  const readyValue = `+${formatDuration(status.overtime)}`

  // Max rest is always the top readout so the layout never moves; the minimum /
  // ready countdown sits underneath it.
  const primary: ReadoutProps = maxed
    ? { label: 'Past max', value: maxValue, tone: 'miss' }
    : { label: 'Max in', value: maxValue }
  const secondary: ReadoutProps = blocked
    ? { label: 'Ready in', value: formatDuration(status.toMin) }
    : { label: 'Rest ready', value: readyValue, tone: 'accent' }
  const label = `${REST_PHASE_LABELS[status.phase]}, ${primary.label.toLowerCase()} ${
    primary.value
  }, ${secondary.label.toLowerCase()} ${secondary.value}`
  // Fit the widest readout without wrapping on narrow or landscape screens. The
  // ratio is generous because system fonts differ per platform.
  const widest = Math.max(primary.value.length, secondary.value.length)
  const primarySize = Math.max(
    56,
    Math.min((width - spacing.xl * 2) / (widest * 0.68), height * 0.19, 188),
  )
  const secondarySize = Math.round(primarySize * 0.62)

  const skip = async () => {
    if (!(await confirmEndRest(min, status.toMin))) return
    onDismiss()
  }

  return (
    <Modal
      visible
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onMinimize}
    >
      <View
        style={[
          styles.wrap,
          {
            paddingTop: insets.top + spacing.md,
            paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.lg,
          },
        ]}
      >
        <View style={styles.head}>
          <AppText variant="eyebrow">Rest timer</AppText>
          <Button
            label="Minimize"
            variant="text"
            compact
            onPress={onMinimize}
            accessibilityLabel="Minimize rest timer"
          />
        </View>

        <View style={styles.center} accessible accessibilityRole="timer" accessibilityLabel={label}>
          <Readout {...primary} size={primarySize} />
          <Readout {...secondary} size={secondarySize} />
          <AppText variant="small" tone="muted" style={styles.detail}>
            {`min ${formatDuration(min)} · max ${formatDuration(max)}`}
          </AppText>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${status.progress * 100}%`,
                backgroundColor: maxed ? colors.miss : colors.accent,
              },
            ]}
          />
        </View>

        <View style={styles.footer}>
          <View style={styles.next}>
            <AppText variant="eyebrow">Up next</AppText>
            <AppText variant="cardTitle" style={styles.nextText}>
              {context}
            </AppText>
          </View>
          <Button
            label={blocked ? 'Skip rest' : 'Done'}
            variant={blocked ? 'ghost' : 'primary'}
            block
            onPress={() => void skip()}
            accessibilityLabel={blocked ? 'Skip rest' : 'Finish rest'}
            style={styles.action}
          />
        </View>
      </View>
    </Modal>
  )
}

/** Mounts the full-screen countdown whenever the setting is on and rest runs. */
export function RestTimerHost() {
  const { data } = useApp()
  const { rest, minimized, dismissRest, minimizeRest } = useRest()
  if (!rest || !data.settings.restFullScreen || minimized) return null

  const session = data.activeSession
  const next = session ? nextOpenSet(session) : null
  const exercise = next && session ? session.exercises[next.exerciseIndex] : null
  const lift = exercise ? resolveLift(data.lifts, exercise.liftId) : null
  const context =
    exercise && next && lift
      ? `${exercise.tier} · ${lift.name} · Set ${next.setIndex + 1}/${
          exercise.sets.length
        } · ${formatWeight(exercise.weight)} lb`
      : 'Workout complete'

  return (
    <RestTimerOverlay
      startedAt={rest.startedAt}
      min={rest.min}
      max={rest.max}
      haptics={data.settings.haptics}
      context={context}
      onDismiss={dismissRest}
      onMinimize={minimizeRest}
    />
  )
}

const createStyles = (colors: Colors) => StyleSheet.create({
  wrap: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.bg,
  },
  head: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  center: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: spacing.lg,
  },
  readout: {
    alignItems: 'center' as const,
    gap: 2,
  },
  readoutLabel: {
    letterSpacing: 1.2,
  },
  time: {
    fontWeight: '700' as const,
    fontVariant: ['tabular-nums'],
    letterSpacing: -2,
  },
  detail: {
    fontWeight: '500' as const,
  },
  progressTrack: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface3,
    overflow: 'hidden' as const,
  },
  progressFill: {
    height: '100%' as const,
    borderRadius: radius.pill,
  },
  footer: {
    gap: spacing.lg,
    paddingTop: spacing.xl,
  },
  next: {
    gap: 2,
  },
  nextText: {
    lineHeight: 22,
  },
  action: {
    minHeight: 60,
  },
  accentText: {
    color: colors.accent,
  },
  missText: {
    color: colors.miss,
  },
})
