import { Pressable, StyleSheet, View } from 'react-native'
import { formatDuration } from '../domain/units'
import { radius, spacing, useStyles, useTheme } from '../theme'
import type { Colors } from '../theme'
import { AppText } from './ui/AppText'
import { Button } from './ui/Button'
import { REST_PHASE_LABELS, confirmEndRest, useRestClock } from './restTimerView'

interface RestTimerBarProps {
  startedAt: number
  min: number
  max: number
  haptics: boolean
  onDismiss: () => void
  /** When set, tapping the timer opens the full-screen countdown. */
  onExpand?: () => void
}

export function RestTimerBar({
  startedAt,
  min,
  max,
  haptics,
  onDismiss,
  onExpand,
}: RestTimerBarProps) {
  const status = useRestClock(startedAt, min, max, haptics)
  const styles = useStyles(createStyles)
  const { colors } = useTheme()

  const blocked = status.phase === 'blocked'
  const maxed = status.phase === 'max'
  const timeLabel = blocked ? formatDuration(status.toMin) : `+${formatDuration(status.overtime)}`
  const label = `${REST_PHASE_LABELS[status.phase]}, ${timeLabel}`

  const skip = async () => {
    if (!(await confirmEndRest(min, status.toMin))) return
    onDismiss()
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole={onExpand ? 'button' : 'timer'}
        accessibilityLabel={onExpand ? `${label}. Open full-screen timer` : label}
        accessibilityHint={
          onExpand ? 'Shows a large countdown you can read from a distance' : undefined
        }
        disabled={!onExpand}
        onPress={onExpand}
        style={[styles.timer, status.phase === 'ready' && styles.ready, maxed && styles.maxed]}
      >
        <View
          style={[
            styles.progress,
            {
              width: `${status.progress * 100}%`,
              backgroundColor: maxed ? colors.miss : colors.accent,
            },
          ]}
        />
        <View style={styles.body}>
          <AppText
            variant="caption"
            style={[
              styles.label,
              status.phase === 'ready' && styles.accentText,
              maxed && styles.missText,
            ]}
          >
            {REST_PHASE_LABELS[status.phase]}
          </AppText>
          <View style={styles.line}>
            <AppText
              variant="number"
              style={[
                styles.time,
                status.phase === 'ready' && styles.accentText,
                maxed && styles.missText,
              ]}
            >
              {timeLabel}
            </AppText>
            {!maxed && (
              <AppText variant="caption" tone="muted" style={styles.max}>
                max {formatDuration(status.toMax)}
              </AppText>
            )}
          </View>
        </View>
      </Pressable>
      <Button
        label={blocked ? 'Skip' : 'Done'}
        variant="ghost"
        compact
        onPress={() => void skip()}
        accessibilityLabel={blocked ? 'Skip rest' : 'Finish rest'}
        style={styles.button}
      />
    </View>
  )
}

const createStyles = (colors: Colors) => StyleSheet.create({
  wrap: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
  timer: {
    position: 'relative' as const,
    overflow: 'hidden' as const,
    minWidth: 128,
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center' as const,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
  },
  ready: {
    backgroundColor: colors.accentSoft,
  },
  maxed: {
    backgroundColor: colors.missSoft,
  },
  progress: {
    position: 'absolute' as const,
    left: 0,
    bottom: 0,
    height: 2,
  },
  progressReady: {
    backgroundColor: colors.accent,
  },
  progressMax: {
    backgroundColor: colors.miss,
  },
  body: {
    gap: 1,
  },
  label: {
    fontWeight: '500' as const,
  },
  line: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: 6,
  },
  time: {
    fontSize: 16,
    lineHeight: 20,
  },
  max: {
    fontWeight: '500' as const,
  },
  accentText: {
    color: colors.accent,
  },
  missText: {
    color: colors.miss,
  },
  button: {
    minWidth: 66,
    minHeight: 44,
  },
})
