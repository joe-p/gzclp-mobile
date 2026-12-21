import { View, StyleSheet } from 'react-native'
import { e1rmForStage, weightFor1rm } from '../domain/onerm'
import { workoutTimeEstimate } from '../domain/overview'
import { resolveLift, schemeLabel, stageSpec, trackKey } from '../domain/program'
import { levelForLift } from '../domain/standards'
import type { ProgramDay } from '../domain/types'
import { formatWeight, roundUpToIncrement } from '../domain/units'
import { warmupSets } from '../domain/warmup'
import { useApp } from '../store/context'
import { radius, useStyles } from '../theme'
import type { Colors } from '../theme'
import { LevelBadge } from './StrengthStandards'
import { PlateChips } from './PlateChips'
import { AppText } from './ui/AppText'
import { TierDot } from './ui/TierDot'

/**
 * The lift list shared by the "up next" card and the overview: tier, name,
 * scheme, working weight, plates per side, warmup ramp, and strength level.
 */
export function DayPreview({ day }: { day: ProgramDay }) {
  const { data } = useApp()
  const styles = useStyles(createStyles)
  const estimate = workoutTimeEstimate(
    day,
    data.tracks,
    data.settings.restByTier,
    data.settings.plates.bar,
  )
  const minMinutes = Math.round(estimate.minSeconds / 60)
  const maxMinutes = Math.max(minMinutes, Math.round(estimate.maxSeconds / 60))
  const estimateLabel =
    minMinutes === maxMinutes ? `~${minMinutes} min` : `~${minMinutes}–${maxMinutes} min`

  return (
    <View style={styles.list}>
      {day.slots.map((slot, slotIndex) => {
        const key = trackKey(slot.liftId, slot.tier)
        const track = data.tracks[key]
        const spec = stageSpec(slot.tier, track.stage)
        const lift = resolveLift(data.lifts, slot.liftId)
        const e1rm = slot.tier === 'T3' ? null : e1rmForStage(track.weight, slot.tier, track.stage)
        const level = levelForLift(slot.liftId, e1rm, data.settings.profile)
        const nextTarget = level?.next ? roundUpToIncrement(level.next.weight) : null
        const nextWorking = nextTarget === null ? null : weightFor1rm(nextTarget, spec.reps)
        const warmups = warmupSets(
          slot.liftId,
          slot.tier,
          track.weight,
          data.settings.plates.bar,
        ).flatMap((set) =>
          Array.from({ length: set.sets }, () => ({ weight: set.weight, reps: set.reps })),
        )

        return (
          <View key={key} style={[styles.lift, slotIndex === day.slots.length - 1 && styles.last]}>
            <View style={styles.row}>
              <TierDot tier={slot.tier} />
              <View style={styles.title}>
                <View style={styles.headline}>
                  <AppText variant="tiny" tone="muted" style={styles.scheme}>
                    {schemeLabel(spec.sets, spec.reps)}
                  </AppText>
                  <AppText numberOfLines={1} style={styles.name}>
                    {lift.name}
                  </AppText>
                  {track.weight > 0 && (
                    <View style={styles.weightWrap}>
                      <AppText variant="tiny" tone="dim" style={styles.at}>
                        @
                      </AppText>
                      <AppText style={styles.weight}>
                        {formatWeight(track.weight)}
                        <AppText variant="tiny" tone="muted" style={styles.unit}>
                          {' '}
                          lb
                        </AppText>
                      </AppText>
                    </View>
                  )}
                </View>
              </View>
              <PlateChips liftId={slot.liftId} weight={track.weight} name={lift.name} />
            </View>

            {warmups.length > 0 && (
              <View style={styles.warmups}>
                <AppText variant="caption" tone="dim" style={styles.warmupLabel}>
                  Warmups
                </AppText>
                <View style={styles.warmupList}>
                  {warmups.map((warmup, index) => (
                    <View key={index} style={styles.warmupChip}>
                      <AppText style={styles.warmupText}>
                        {formatWeight(warmup.weight)}×{warmup.reps}
                      </AppText>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {level && (
              <View style={styles.level}>
                <LevelBadge level={level.level} />
                <AppText variant="tiny" tone="muted" style={styles.levelText}>
                  {e1rm !== null && (
                    <AppText style={styles.levelNow}>e1RM {formatWeight(e1rm)} lb</AppText>
                  )}
                  {e1rm !== null && (
                    <AppText tone="dim" style={styles.levelText}>
                      {' · '}
                    </AppText>
                  )}
                  {level.next && nextTarget !== null ? (
                    <>
                      {`${level.next.level} at ${formatWeight(nextTarget)} lb 1RM`}
                      {nextWorking !== null && (
                        <AppText tone="dim" style={styles.levelText}>
                          {' / '}
                          {formatWeight(nextWorking)} lb {schemeLabel(spec.sets, spec.reps)}
                        </AppText>
                      )}
                    </>
                  ) : (
                    `${level.level} · top level`
                  )}
                </AppText>
              </View>
            )}
          </View>
        )
      })}
      <View
        style={styles.estimate}
        accessible
        accessibilityLabel={`Estimated workout time ${estimateLabel}`}
      >
        <AppText variant="caption" tone="dim" style={styles.estimateLabel}>
          Estimated time
        </AppText>
        <AppText variant="caption" tone="muted" style={styles.estimateValue}>
          {estimateLabel}
        </AppText>
      </View>
    </View>
  )
}

const createStyles = (colors: Colors) => StyleSheet.create({
  list: {
    gap: 0,
  },
  lift: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  last: {
    borderBottomWidth: 0,
  },
  estimate: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  estimateLabel: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  estimateValue: {
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  title: {
    flex: 1,
    minWidth: 140,
    gap: 2,
  },
  headline: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
    minWidth: 0,
  },
  scheme: {
    fontWeight: '500',
    fontSize: 11.5,
    lineHeight: 16,
  },
  name: {
    fontWeight: '600',
    fontSize: 14.5,
    lineHeight: 19,
    flexShrink: 1,
  },
  weightWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  at: {
    fontWeight: '600',
    marginRight: 3,
  },
  weight: {
    fontWeight: '600',
    fontSize: 13.5,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontSize: 10,
    fontWeight: '500',
  },
  warmups: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  warmupLabel: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  warmupList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  warmupChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.xs,
    backgroundColor: colors.surface3,
  },
  warmupText: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '500',
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  level: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  levelText: {
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
    fontSize: 10.5,
  },
  levelNow: {
    fontWeight: '600',
    color: colors.text,
    fontSize: 10.5,
  },
})
