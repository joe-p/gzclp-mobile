import { useState } from 'react'
import { View, StyleSheet } from 'react-native'
import { computePlateLoadSequence, isBarbellLift } from '../domain/plates'
import { resolveLift } from '../domain/program'
import { finishesWarmupRamp, isSetLogged, nextOpenSet, repsToCatchUp } from '../domain/session'
import { hapticSuccess, hapticTap } from '../platform/haptics'
import { useApp } from '../store/context'
import { useRest } from '../store/RestProvider'
import { spacing, useStyles, useTheme } from '../theme'
import type { Colors } from '../theme'
import { CheckIcon } from './icons'
import { PlateBreakdown } from './PlateBreakdown'
import { RestTimerBar } from './RestTimerBar'
import { Button } from './ui/Button'
import { RepStepper } from './ui/Steppers'

/**
 * The "Up next" card, pinned above the scrolling workout so the plate math
 * for the lift you're working stays visible. It follows the next set in session
 * order and logs it without making you scroll down to its row.
 */
export function BarPanel() {
  const { data, dispatch } = useApp()
  const { rest, startRest, dismissRest, minimized, expandRest } = useRest()
  const styles = useStyles(createStyles)
  const { colors } = useTheme()
  const session = data.activeSession
  if (!session) return null

  const openSet = nextOpenSet(session)
  if (!openSet) return null
  const index = openSet.exerciseIndex
  const exercise = session.exercises[index]
  if (!exercise) return null

  const lift = resolveLift(data.lifts, exercise.liftId)
  const firstOpen = exercise.sets.findIndex((set) => !isSetLogged(set))
  const workIndex = exercise.warmups.length
  const plateLoads = isBarbellLift(lift)
    ? computePlateLoadSequence(
        [...exercise.warmups.map((warmup) => warmup.weight), exercise.weight],
        data.settings.plates,
        { resetAt: workIndex },
      )
    : null
  const nextWarmupIndex =
    firstOpen === 0 ? exercise.warmups.findIndex((warmup) => !warmup.completed) : -1
  const nextIsWarmup = nextWarmupIndex !== -1
  const nextSetIndex = firstOpen === -1 ? exercise.sets.length - 1 : firstOpen
  const nextSet = exercise.sets[nextSetIndex]
  const need = repsToCatchUp(exercise.sets, nextSetIndex, exercise.tier)
  const nextTarget = nextSet?.amrap ? Math.max(nextSet.target, need) : nextSet?.target
  const nextWeight = nextIsWarmup ? exercise.warmups[nextWarmupIndex].weight : exercise.weight
  const repsLabel = nextIsWarmup
    ? `${exercise.warmups[nextWarmupIndex].reps} reps`
    : nextTarget !== undefined
      ? `${nextTarget}${nextSet?.amrap ? '+' : ''} reps`
      : undefined
  const catchingUp = nextSet?.amrap === true && need > nextSet.target
  const setLabel = nextIsWarmup
    ? `Warmup ${nextWarmupIndex + 1}/${exercise.warmups.length}`
    : nextSet
      ? `Set ${nextSetIndex + 1}/${exercise.sets.length}${catchingUp ? ' · catch-up' : ''}`
      : undefined
  const previousIndex = nextIsWarmup ? nextWarmupIndex - 1 : -1
  const previousPlates =
    plateLoads && previousIndex >= 0 ? plateLoads[previousIndex].perSide : []

  const logSet = (reps: number) => {
    dispatch({ type: 'recordSet', exerciseIndex: index, setIndex: nextSetIndex, reps })
    hapticTap()
    startRest(exercise.tier)
  }

  const completeWarmup = () => {
    dispatch({
      type: 'recordWarmup',
      exerciseIndex: index,
      warmupIndex: nextWarmupIndex,
      completed: true,
    })
    hapticSuccess()
    if (
      exercise.sets.some((set) => !isSetLogged(set)) &&
      finishesWarmupRamp(exercise.warmups, nextWarmupIndex)
    ) {
      startRest(exercise.tier)
    }
  }

  let actions = null
  if (rest) {
    const fullScreen = data.settings.restFullScreen && !minimized
    actions = fullScreen ? null : (
      <RestTimerBar
        key={rest.startedAt}
        startedAt={rest.startedAt}
        min={rest.min}
        max={rest.max}
        haptics={data.settings.haptics}
        onDismiss={dismissRest}
        onExpand={data.settings.restFullScreen ? expandRest : undefined}
      />
    )
  } else if (nextIsWarmup) {
    actions = (
      <Button
        variant="ghost"
        compact
        icon={<CheckIcon size={18} color={colors.ok} />}
        accessibilityLabel={`Mark warmup ${nextWarmupIndex + 1} complete`}
        onPress={completeWarmup}
        style={styles.mark}
      />
    )
  } else if (nextSet && firstOpen !== -1) {
    actions = (
      <RepLog
        key={`${exercise.liftId}:${nextSetIndex}`}
        defaultReps={nextTarget ?? nextSet.target}
        onLog={logSet}
      />
    )
  }

  return (
    <View style={styles.wrap}>
      <PlateBreakdown
        liftId={exercise.liftId}
        weight={nextWeight}
        loaded={previousPlates}
        liftName={lift.name}
        repsLabel={repsLabel}
        setLabel={setLabel}
        actions={actions}
      />
    </View>
  )
}

interface RepLogProps {
  defaultReps: number
  onLog: (reps: number) => void
}

/** Compact rep entry for the pinned card: every set records its actual reps. */
function RepLog({ defaultReps, onLog }: RepLogProps) {
  const [reps, setReps] = useState(defaultReps)
  const styles = useStyles(createStyles)

  return (
    <>
      <View style={styles.repLog}>
        <RepStepper value={reps} onChange={setReps} compact accessibilityLabel="AMRAP reps" />
        <Button
          label="Log"
          variant="ghost"
          compact
          onPress={() => onLog(reps)}
          style={styles.logButton}
        />
      </View>
    </>
  )
}

const createStyles = (colors: Colors) => StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: 2,
    paddingBottom: 10,
    backgroundColor: colors.bg,
  },
  mark: {
    width: 46,
    minHeight: 38,
    paddingHorizontal: 0,
  },
  repLog: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  logButton: {
    minWidth: 64,
    minHeight: 38,
  },
})
