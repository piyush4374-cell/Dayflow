import {
  WEEKDAY_NAMES,
  addDaysIso,
  getPeriodForRange,
  getWeekDatesMondayStart,
  getWeekdayFromIso,
  minutesToTime,
  timeToMinutes,
} from './time';
import type {
  Difficulty,
  FixedCommitment,
  PlanningMode,
  Priority,
  ProgressMetrics,
  ScheduledSession,
  StudyTask,
  UnscheduledReasonCode,
  UnscheduledTaskReason,
  Weekday,
  WeekdayAvailability,
} from './types';

export interface GenerateScheduleInput {
  scheduleId: string;
  planningDate: string;
  mode: PlanningMode;
  tasks: StudyTask[];
  availability: WeekdayAvailability[];
  commitments: FixedCommitment[];
  preserveCompletedSessions?: ScheduledSession[];
  nowIso?: string;
}

export interface GenerateScheduleResult {
  sessions: ScheduledSession[];
  unscheduledTasks: UnscheduledTaskReason[];
}

interface Interval {
  start: number;
  end: number;
}

interface PlacedStudyBlock {
  id: string;
  taskId: string;
  title: string;
  category: string;
  priority: Priority;
  date: string;
  startMin: number;
  endMin: number;
  status: 'planned' | 'completed';
  matchedPreferredTime: boolean;
  breakAfterMinutes: number;
  notes: string;
  completedAt: string | null;
}

interface DayState {
  date: string;
  weekday: Weekday;
  setting: WeekdayAvailability;
  dayStartMin: number;
  dayEndMin: number;
  commitments: Array<{ commitment: FixedCommitment; startMin: number; endMin: number }>;
  freeIntervals: Interval[];
  placedStudies: PlacedStudyBlock[];
  remainingDailyLimit: number;
}

const PRIORITY_WEIGHT: Record<Priority, number> = {
  Urgent: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

const DIFFICULTY_WEIGHT: Record<Difficulty, number> = {
  Hard: 3,
  Medium: 2,
  Easy: 1,
};

const MIN_SPLIT_MINUTES = 25;

/** Default weekday availability profile (Mon-Sun). */
export function createDefaultAvailability(nowIso = new Date().toISOString()): WeekdayAvailability[] {
  return ([0, 1, 2, 3, 4, 5, 6] as Weekday[]).map((weekday) => {
    const isWeekend = weekday === 0 || weekday === 6;
    return {
      weekday,
      enabled: true,
      startTime: isWeekend ? '09:00' : '08:00',
      endTime: isWeekend ? '19:00' : '21:00',
      dailyStudyLimitMinutes: isWeekend ? 240 : 360,
      preferredBreakMinutes: 15,
      preferredPeriods: isWeekend ? ['Morning', 'Afternoon'] : ['Morning', 'Afternoon', 'Evening'],
      updatedAt: nowIso,
    };
  });
}

function getPlanningDates(planningDate: string, mode: PlanningMode): string[] {
  if (mode === 'daily') {
    return [planningDate];
  }
  return getWeekDatesMondayStart(planningDate);
}

function subtractInterval(intervals: Interval[], cutStart: number, cutEnd: number): Interval[] {
  if (cutEnd <= cutStart) return intervals;
  const result: Interval[] = [];
  for (const iv of intervals) {
    if (cutEnd <= iv.start || cutStart >= iv.end) {
      result.push(iv);
      continue;
    }
    if (cutStart > iv.start) {
      result.push({ start: iv.start, end: cutStart });
    }
    if (cutEnd < iv.end) {
      result.push({ start: cutEnd, end: iv.end });
    }
  }
  return result;
}

function hasCommitmentBetween(
  commitments: Array<{ startMin: number; endMin: number }>,
  gapStart: number,
  gapEnd: number
): boolean {
  if (gapEnd <= gapStart) return false;
  return commitments.some((c) => c.startMin < gapEnd && c.endMin > gapStart);
}

function getEffectivePlacementBounds(
  day: DayState,
  interval: Interval,
  preferredTaskBreak: number
): Interval | null {
  let effStart = interval.start;
  let effEnd = interval.end;

  // Find nearest preceding study session ending at or before interval.start
  let prevStudy: PlacedStudyBlock | undefined;
  for (const s of day.placedStudies) {
    if (s.endMin <= interval.start && (!prevStudy || s.endMin > prevStudy.endMin)) {
      prevStudy = s;
    }
  }
  if (prevStudy && !hasCommitmentBetween(day.commitments, prevStudy.endMin, interval.start)) {
    const minStart = prevStudy.endMin + prevStudy.breakAfterMinutes;
    if (minStart > effStart) {
      effStart = minStart;
    }
  }

  // Find nearest following study session starting at or after interval.end
  let nextStudy: PlacedStudyBlock | undefined;
  for (const s of day.placedStudies) {
    if (s.startMin >= interval.end && (!nextStudy || s.startMin < nextStudy.startMin)) {
      nextStudy = s;
    }
  }
  if (nextStudy && !hasCommitmentBetween(day.commitments, interval.end, nextStudy.startMin)) {
    const maxEnd = nextStudy.startMin - preferredTaskBreak;
    if (maxEnd < effEnd) {
      effEnd = maxEnd;
    }
  }

  if (effEnd <= effStart) return null;
  return { start: effStart, end: effEnd };
}

function matchesTaskPreferredTime(task: StudyTask, startMin: number, endMin: number): boolean {
  if (task.preferredTime === 'Any time') return true;
  return getPeriodForRange(startMin, endMin) === task.preferredTime;
}

function matchesDayPreferredPeriods(
  setting: WeekdayAvailability,
  startMin: number,
  endMin: number
): boolean {
  if (setting.preferredPeriods.length === 0) return true;
  return setting.preferredPeriods.includes(getPeriodForRange(startMin, endMin));
}

function computeCandidateTier(
  task: StudyTask,
  setting: WeekdayAvailability,
  startMin: number,
  endMin: number
): number {
  const matchesTask = matchesTaskPreferredTime(task, startMin, endMin);
  const matchesDay = matchesDayPreferredPeriods(setting, startMin, endMin);
  if (matchesTask && matchesDay) return 0;
  if (matchesTask) return 1;
  if (matchesDay) return 2;
  return 3;
}

function compareFlexibleTasks(a: StudyTask, b: StudyTask, horizonEnd: string): number {
  const aWithinHorizon = a.deadline !== null && a.deadline <= horizonEnd;
  const bWithinHorizon = b.deadline !== null && b.deadline <= horizonEnd;

  // Imminent deadlines (within current planning horizon) always come before non-imminent tasks.
  if (aWithinHorizon !== bWithinHorizon) {
    return aWithinHorizon ? -1 : 1;
  }

  if (aWithinHorizon && bWithinHorizon && a.deadline !== b.deadline) {
    return a.deadline! < b.deadline! ? -1 : 1;
  }

  // Next compare explicit priority weight.
  const priorityDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
  if (priorityDiff !== 0) return priorityDiff;

  // Then compare remaining deadline ordering for tasks outside horizon.
  if (a.deadline !== b.deadline) {
    if (a.deadline === null) return 1;
    if (b.deadline === null) return -1;
    return a.deadline < b.deadline ? -1 : 1;
  }

  // Then higher difficulty first, then creation timestamp, then id.
  const diffDiff = DIFFICULTY_WEIGHT[b.difficulty] - DIFFICULTY_WEIGHT[a.difficulty];
  if (diffDiff !== 0) return diffDiff;

  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

interface CandidateSlot {
  dayIndex: number;
  startMin: number;
  endMin: number;
  tier: number;
  matchedPreferredTime: boolean;
}

function findBestCandidateSlot(
  task: StudyTask,
  durationMinutes: number,
  days: DayState[],
  eligibleDayIndices: number[]
): CandidateSlot | null {
  let best: CandidateSlot | null = null;
  const periodStarts = [5 * 60, 12 * 60, 17 * 60];

  for (const dayIndex of eligibleDayIndices) {
    const day = days[dayIndex];
    if (!day.setting.enabled || day.remainingDailyLimit < durationMinutes) {
      continue;
    }

    const breakPref = task.breakDurationMinutes ?? day.setting.preferredBreakMinutes;
    const sortedIntervals = [...day.freeIntervals].sort((a, b) => a.start - b.start);

    for (const iv of sortedIntervals) {
      const bounds = getEffectivePlacementBounds(day, iv, breakPref);
      if (!bounds || bounds.end - bounds.start < durationMinutes) continue;

      const startCandidates = new Set<number>([bounds.start]);
      for (const boundary of periodStarts) {
        if (boundary > bounds.start && boundary + durationMinutes <= bounds.end) {
          startCandidates.add(boundary);
        }
      }

      const orderedStarts = Array.from(startCandidates).sort((a, b) => a - b);
      for (const startMin of orderedStarts) {
        const endMin = startMin + durationMinutes;
        const tier = computeCandidateTier(task, day.setting, startMin, endMin);
        const candidate: CandidateSlot = {
          dayIndex,
          startMin,
          endMin,
          tier,
          matchedPreferredTime: matchesTaskPreferredTime(task, startMin, endMin),
        };

        if (
          !best ||
          candidate.tier < best.tier ||
          (candidate.tier === best.tier && candidate.dayIndex < best.dayIndex) ||
          (candidate.tier === best.tier &&
            candidate.dayIndex === best.dayIndex &&
            candidate.startMin < best.startMin)
        ) {
          best = candidate;
        }
      }
    }
  }

  return best;
}

function findBestSplitChunk(
  task: StudyTask,
  remainingMinutes: number,
  days: DayState[],
  eligibleDayIndices: number[]
): CandidateSlot | null {
  let best: CandidateSlot | null = null;
  const periodStarts = [5 * 60, 12 * 60, 17 * 60];

  for (const dayIndex of eligibleDayIndices) {
    const day = days[dayIndex];
    if (!day.setting.enabled || day.remainingDailyLimit <= 0) continue;

    const minUseful = Math.min(MIN_SPLIT_MINUTES, remainingMinutes);
    if (day.remainingDailyLimit < minUseful) continue;

    const breakPref = task.breakDurationMinutes ?? day.setting.preferredBreakMinutes;
    const sortedIntervals = [...day.freeIntervals].sort((a, b) => a.start - b.start);

    for (const iv of sortedIntervals) {
      const bounds = getEffectivePlacementBounds(day, iv, breakPref);
      if (!bounds) continue;

      const startCandidates = new Set<number>([bounds.start]);
      for (const boundary of periodStarts) {
        if (boundary > bounds.start && boundary + minUseful <= bounds.end) {
          startCandidates.add(boundary);
        }
      }

      const orderedStarts = Array.from(startCandidates).sort((a, b) => a - b);
      for (const startMin of orderedStarts) {
        const maxInWindow = bounds.end - startMin;
        const maxAllowed = Math.min(remainingMinutes, day.remainingDailyLimit, maxInWindow);
        if (maxAllowed < minUseful) continue;

        let chunkDuration = maxAllowed;
        const leftover = remainingMinutes - chunkDuration;
        if (leftover > 0 && leftover < 15 && chunkDuration - (15 - leftover) >= minUseful) {
          chunkDuration -= 15 - leftover;
        }

        const endMin = startMin + chunkDuration;
        const tier = computeCandidateTier(task, day.setting, startMin, endMin);
        const candidate: CandidateSlot = {
          dayIndex,
          startMin,
          endMin,
          tier,
          matchedPreferredTime: matchesTaskPreferredTime(task, startMin, endMin),
        };

        if (
          !best ||
          candidate.tier < best.tier ||
          (candidate.tier === best.tier && candidate.dayIndex < best.dayIndex) ||
          (candidate.tier === best.tier &&
            candidate.dayIndex === best.dayIndex &&
            candidate.startMin < best.startMin)
        ) {
          best = candidate;
        }
      }
    }
  }

  return best;
}

function diagnoseUnscheduledTask(
  task: StudyTask,
  remainingMinutes: number,
  scheduledMinutes: number,
  days: DayState[]
): { code: UnscheduledReasonCode; message: string } {
  const daysBeforeDeadline = days.filter((d) => !task.deadline || d.date <= task.deadline);

  if (daysBeforeDeadline.length === 0) {
    return {
      code: 'PAST_DEADLINE',
      message: `All days in the current plan are past deadline ${task.deadline}.`,
    };
  }

  const enabledDays = daysBeforeDeadline.filter((d) => d.setting.enabled && d.dayEndMin > d.dayStartMin);
  if (enabledDays.length === 0) {
    return {
      code: 'NO_AVAILABLE_DAYS',
      message: 'No study days are enabled before the task deadline.',
    };
  }

  const totalRemainingLimit = enabledDays.reduce((acc, d) => acc + Math.max(0, d.remainingDailyLimit), 0);
  const maxRemainingLimit = Math.max(...enabledDays.map((d) => Math.max(0, d.remainingDailyLimit)));

  const breakAwareMaxSlot = enabledDays.reduce((maxSlot, day) => {
    if (day.remainingDailyLimit <= 0) return maxSlot;
    const breakPref = task.breakDurationMinutes ?? day.setting.preferredBreakMinutes;
    for (const iv of day.freeIntervals) {
      const bounds = getEffectivePlacementBounds(day, iv, breakPref);
      if (bounds) {
        maxSlot = Math.max(maxSlot, Math.min(bounds.end - bounds.start, day.remainingDailyLimit));
      }
    }
    return maxSlot;
  }, 0);

  if (maxRemainingLimit < Math.min(MIN_SPLIT_MINUTES, remainingMinutes) || totalRemainingLimit < remainingMinutes) {
    const prefix = scheduledMinutes > 0 ? `Partially scheduled (${scheduledMinutes}/${task.estimatedMinutes}m). ` : '';
    return {
      code: 'DAILY_LIMIT_REACHED',
      message: `${prefix}Remaining ${remainingMinutes}m exceeds remaining daily study limit.`,
    };
  }

  if (!task.allowSplit && breakAwareMaxSlot > 0 && breakAwareMaxSlot < remainingMinutes) {
    return {
      code: 'NO_CONTIGUOUS_SLOT',
      message: `Requires ${remainingMinutes}m uninterrupted (splitting off), but largest open slot is ${breakAwareMaxSlot}m.`,
    };
  }

  const prefix = scheduledMinutes > 0 ? `Partially scheduled (${scheduledMinutes}/${task.estimatedMinutes}m). ` : '';
  return {
    code: 'INSUFFICIENT_AVAILABLE_TIME',
    message: `${prefix}Not enough open study time remains before ${task.deadline ?? 'the end of the planning window'}.`,
  };
}

/** Deterministic schedule generation engine for daily or weekly planning horizons. */
export function generateSchedule(input: GenerateScheduleInput): GenerateScheduleResult {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const planningDates = getPlanningDates(input.planningDate, input.mode);
  const horizonEnd = planningDates[planningDates.length - 1];
  const availabilityByWeekday = new Map<Weekday, WeekdayAvailability>();

  for (const item of input.availability) {
    availabilityByWeekday.set(item.weekday, item);
  }
  for (const fallback of createDefaultAvailability(nowIso)) {
    if (!availabilityByWeekday.has(fallback.weekday)) {
      availabilityByWeekday.set(fallback.weekday, fallback);
    }
  }

  // Track minutes already completed (if preserving completed sessions on regeneration)
  const completedByTaskId = new Map<string, number>();
  const preservedByDate = new Map<string, ScheduledSession[]>();

  for (const session of input.preserveCompletedSessions ?? []) {
    if (session.kind !== 'study' || session.status !== 'completed') continue;
    if (!planningDates.includes(session.date)) continue;
    if (session.taskId) {
      completedByTaskId.set(
        session.taskId,
        (completedByTaskId.get(session.taskId) ?? 0) + session.durationMinutes
      );
    }
    const list = preservedByDate.get(session.date) ?? [];
    list.push(session);
    preservedByDate.set(session.date, list);
  }

  // Step 1: Initialize day states with availability, commitments, and preserved completed sessions
  const days: DayState[] = planningDates.map((date) => {
    const weekday = getWeekdayFromIso(date);
    const setting = availabilityByWeekday.get(weekday)!;
    const dayStartMin = timeToMinutes(setting.startTime);
    const dayEndMin = timeToMinutes(setting.endTime);

    const dayCommitments = input.commitments
      .filter((c) => c.date === date || (c.date === null && c.weekday === weekday))
      .map((commitment) => ({
        commitment,
        startMin: timeToMinutes(commitment.startTime),
        endMin: timeToMinutes(commitment.endTime),
      }))
      .filter((c) => c.endMin > c.startMin)
      .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin || a.commitment.id.localeCompare(b.commitment.id));

    let freeIntervals: Interval[] =
      setting.enabled && dayEndMin > dayStartMin ? [{ start: dayStartMin, end: dayEndMin }] : [];

    for (const c of dayCommitments) {
      freeIntervals = subtractInterval(freeIntervals, c.startMin, c.endMin);
    }

    const placedStudies: PlacedStudyBlock[] = [];
    let completedMinutesToday = 0;

    for (const preserved of preservedByDate.get(date) ?? []) {
      const startMin = timeToMinutes(preserved.startTime);
      const endMin = timeToMinutes(preserved.endTime);
      freeIntervals = subtractInterval(freeIntervals, startMin, endMin);
      completedMinutesToday += preserved.durationMinutes;
      placedStudies.push({
        id: preserved.id,
        taskId: preserved.taskId ?? '',
        title: preserved.title,
        category: preserved.category,
        priority: preserved.priority ?? 'Medium',
        date,
        startMin,
        endMin,
        status: 'completed',
        matchedPreferredTime: preserved.matchedPreferredTime,
        breakAfterMinutes: setting.preferredBreakMinutes,
        notes: preserved.notes,
        completedAt: preserved.completedAt,
      });
    }

    return {
      date,
      weekday,
      setting,
      dayStartMin,
      dayEndMin,
      commitments: dayCommitments,
      freeIntervals,
      placedStudies,
      remainingDailyLimit: Math.max(0, setting.dailyStudyLimitMinutes - completedMinutesToday),
    };
  });

  const dayIndexByDate = new Map<string, number>();
  days.forEach((d, idx) => dayIndexByDate.set(d.date, idx));

  const unscheduledTasks: UnscheduledTaskReason[] = [];
  const scheduledMinutesByTaskId = new Map<string, number>(completedByTaskId);

  const activeTasks = input.tasks.filter((task) => {
    const alreadyDone = completedByTaskId.get(task.id) ?? 0;
    return task.estimatedMinutes - alreadyDone > 0;
  });

  const fixedTasks = activeTasks
    .filter((t) => t.fixedStartTime !== null)
    .sort((a, b) => {
      const dateA = a.fixedDate ?? input.planningDate;
      const dateB = b.fixedDate ?? input.planningDate;
      if (dateA !== dateB) return dateA < dateB ? -1 : 1;
      const startDiff = timeToMinutes(a.fixedStartTime!) - timeToMinutes(b.fixedStartTime!);
      if (startDiff !== 0) return startDiff;
      const priorityDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      if (priorityDiff !== 0) return priorityDiff;
      return a.id.localeCompare(b.id);
    });

  const flexibleTasks = activeTasks
    .filter((t) => t.fixedStartTime === null)
    .sort((a, b) => compareFlexibleTasks(a, b, horizonEnd));

  // Step 2: Place fixed-start tasks first
  for (const task of fixedTasks) {
    const targetDate = task.fixedDate ?? input.planningDate;
    const alreadyCompleted = completedByTaskId.get(task.id) ?? 0;
    const remaining = task.estimatedMinutes - alreadyCompleted;
    const dayIdx = dayIndexByDate.get(targetDate);

    if (dayIdx === undefined) {
      unscheduledTasks.push({
        taskId: task.id,
        title: task.title,
        category: task.category,
        priority: task.priority,
        deadline: task.deadline,
        estimatedMinutes: task.estimatedMinutes,
        scheduledMinutes: alreadyCompleted,
        unscheduledMinutes: remaining,
        allowSplit: task.allowSplit,
        reasonCode: 'INSUFFICIENT_AVAILABLE_TIME',
        reasonMessage: `Fixed date ${targetDate} is outside the current planning window.`,
      });
      continue;
    }

    if (task.deadline && targetDate > task.deadline) {
      unscheduledTasks.push({
        taskId: task.id,
        title: task.title,
        category: task.category,
        priority: task.priority,
        deadline: task.deadline,
        estimatedMinutes: task.estimatedMinutes,
        scheduledMinutes: alreadyCompleted,
        unscheduledMinutes: remaining,
        allowSplit: task.allowSplit,
        reasonCode: 'PAST_DEADLINE',
        reasonMessage: `Fixed date ${targetDate} is after task deadline ${task.deadline}.`,
      });
      continue;
    }

    const day = days[dayIdx];
    if (!day.setting.enabled || day.dayEndMin <= day.dayStartMin) {
      unscheduledTasks.push({
        taskId: task.id,
        title: task.title,
        category: task.category,
        priority: task.priority,
        deadline: task.deadline,
        estimatedMinutes: task.estimatedMinutes,
        scheduledMinutes: alreadyCompleted,
        unscheduledMinutes: remaining,
        allowSplit: task.allowSplit,
        reasonCode: 'NO_AVAILABLE_DAYS',
        reasonMessage: `${WEEKDAY_NAMES[day.weekday]} (${targetDate}) is marked unavailable.`,
      });
      continue;
    }

    const fixedStartMin = timeToMinutes(task.fixedStartTime!);
    const fixedEndMin = fixedStartMin + remaining;

    if (fixedStartMin < day.dayStartMin || fixedEndMin > day.dayEndMin) {
      unscheduledTasks.push({
        taskId: task.id,
        title: task.title,
        category: task.category,
        priority: task.priority,
        deadline: task.deadline,
        estimatedMinutes: task.estimatedMinutes,
        scheduledMinutes: alreadyCompleted,
        unscheduledMinutes: remaining,
        allowSplit: task.allowSplit,
        reasonCode: 'FIXED_TIME_OUTSIDE_HOURS',
        reasonMessage: `Fixed slot ${minutesToTime(fixedStartMin)}–${minutesToTime(fixedEndMin)} falls outside available hours (${day.setting.startTime}–${day.setting.endTime}).`,
      });
      continue;
    }

    const conflictingCommitment = day.commitments.find(
      (c) => fixedStartMin < c.endMin && fixedEndMin > c.startMin
    );
    if (conflictingCommitment) {
      unscheduledTasks.push({
        taskId: task.id,
        title: task.title,
        category: task.category,
        priority: task.priority,
        deadline: task.deadline,
        estimatedMinutes: task.estimatedMinutes,
        scheduledMinutes: alreadyCompleted,
        unscheduledMinutes: remaining,
        allowSplit: task.allowSplit,
        reasonCode: 'FIXED_TIME_CONFLICT',
        reasonMessage: `Fixed slot ${minutesToTime(fixedStartMin)}–${minutesToTime(fixedEndMin)} overlaps fixed commitment "${conflictingCommitment.commitment.title}" (${conflictingCommitment.commitment.startTime}–${conflictingCommitment.commitment.endTime}).`,
      });
      continue;
    }

    const conflictingStudy = day.placedStudies.find(
      (s) => fixedStartMin < s.endMin && fixedEndMin > s.startMin
    );
    if (conflictingStudy) {
      unscheduledTasks.push({
        taskId: task.id,
        title: task.title,
        category: task.category,
        priority: task.priority,
        deadline: task.deadline,
        estimatedMinutes: task.estimatedMinutes,
        scheduledMinutes: alreadyCompleted,
        unscheduledMinutes: remaining,
        allowSplit: task.allowSplit,
        reasonCode: 'FIXED_TIME_CONFLICT',
        reasonMessage: `Fixed slot ${minutesToTime(fixedStartMin)}–${minutesToTime(fixedEndMin)} overlaps "${conflictingStudy.title}" (${minutesToTime(conflictingStudy.startMin)}–${minutesToTime(conflictingStudy.endMin)}).`,
      });
      continue;
    }

    if (day.remainingDailyLimit < remaining) {
      unscheduledTasks.push({
        taskId: task.id,
        title: task.title,
        category: task.category,
        priority: task.priority,
        deadline: task.deadline,
        estimatedMinutes: task.estimatedMinutes,
        scheduledMinutes: alreadyCompleted,
        unscheduledMinutes: remaining,
        allowSplit: task.allowSplit,
        reasonCode: 'DAILY_LIMIT_REACHED',
        reasonMessage: `Fixed session (${remaining}m) exceeds remaining daily study limit (${day.remainingDailyLimit}m left of ${day.setting.dailyStudyLimitMinutes}m).`,
      });
      continue;
    }

    const breakAfter = task.breakDurationMinutes ?? day.setting.preferredBreakMinutes;
    day.placedStudies.push({
      id: `sess-${task.id}-${targetDate}-${minutesToTime(fixedStartMin)}`,
      taskId: task.id,
      title: task.title,
      category: task.category,
      priority: task.priority,
      date: targetDate,
      startMin: fixedStartMin,
      endMin: fixedEndMin,
      status: 'planned',
      matchedPreferredTime: matchesTaskPreferredTime(task, fixedStartMin, fixedEndMin),
      breakAfterMinutes: breakAfter,
      notes: task.description,
      completedAt: null,
    });
    day.freeIntervals = subtractInterval(day.freeIntervals, fixedStartMin, fixedEndMin);
    day.remainingDailyLimit -= remaining;
    scheduledMinutesByTaskId.set(task.id, alreadyCompleted + remaining);
  }

  // Step 3: Place flexible tasks deterministically
  for (const task of flexibleTasks) {
    const alreadyCompleted = completedByTaskId.get(task.id) ?? 0;
    let remaining = task.estimatedMinutes - alreadyCompleted;
    const eligibleDayIndices = days
      .map((d, idx) => ({ d, idx }))
      .filter(({ d }) => !task.deadline || d.date <= task.deadline)
      .map(({ idx }) => idx);

    // First try placing as a single contiguous session
    const singleSlot = findBestCandidateSlot(task, remaining, days, eligibleDayIndices);
    if (singleSlot) {
      const day = days[singleSlot.dayIndex];
      const breakAfter = task.breakDurationMinutes ?? day.setting.preferredBreakMinutes;
      day.placedStudies.push({
        id: `sess-${task.id}-${day.date}-${minutesToTime(singleSlot.startMin)}`,
        taskId: task.id,
        title: task.title,
        category: task.category,
        priority: task.priority,
        date: day.date,
        startMin: singleSlot.startMin,
        endMin: singleSlot.endMin,
        status: 'planned',
        matchedPreferredTime: singleSlot.matchedPreferredTime,
        breakAfterMinutes: breakAfter,
        notes: task.description,
        completedAt: null,
      });
      day.freeIntervals = subtractInterval(day.freeIntervals, singleSlot.startMin, singleSlot.endMin);
      day.remainingDailyLimit -= remaining;
      scheduledMinutesByTaskId.set(task.id, alreadyCompleted + remaining);
      remaining = 0;
    } else if (task.allowSplit) {
      // Split across open slots / days while respecting minimum chunk size and breaks
      let safetyCounter = 0;
      while (remaining > 0 && safetyCounter < 48) {
        safetyCounter += 1;
        const chunk = findBestSplitChunk(task, remaining, days, eligibleDayIndices);
        if (!chunk) break;
        const chunkDuration = chunk.endMin - chunk.startMin;
        const day = days[chunk.dayIndex];
        const breakAfter = task.breakDurationMinutes ?? day.setting.preferredBreakMinutes;

        day.placedStudies.push({
          id: `sess-${task.id}-${day.date}-${minutesToTime(chunk.startMin)}`,
          taskId: task.id,
          title: task.title,
          category: task.category,
          priority: task.priority,
          date: day.date,
          startMin: chunk.startMin,
          endMin: chunk.endMin,
          status: 'planned',
          matchedPreferredTime: chunk.matchedPreferredTime,
          breakAfterMinutes: breakAfter,
          notes: task.description,
          completedAt: null,
        });
        day.freeIntervals = subtractInterval(day.freeIntervals, chunk.startMin, chunk.endMin);
        day.remainingDailyLimit -= chunkDuration;
        remaining -= chunkDuration;
        scheduledMinutesByTaskId.set(
          task.id,
          (scheduledMinutesByTaskId.get(task.id) ?? 0) + chunkDuration
        );
      }
    }

    if (remaining > 0) {
      const scheduledNow = scheduledMinutesByTaskId.get(task.id) ?? 0;
      const diagnosis = diagnoseUnscheduledTask(task, remaining, scheduledNow, days);
      unscheduledTasks.push({
        taskId: task.id,
        title: task.title,
        category: task.category,
        priority: task.priority,
        deadline: task.deadline,
        estimatedMinutes: task.estimatedMinutes,
        scheduledMinutes: scheduledNow,
        unscheduledMinutes: remaining,
        allowSplit: task.allowSplit,
        reasonCode: diagnosis.code,
        reasonMessage: diagnosis.message,
      });
    }
  }

  // Step 4: Number split task parts chronologically and emit sessions (studies + breaks + commitments)
  const allPlacedByTask = new Map<string, PlacedStudyBlock[]>();
  for (const day of days) {
    day.placedStudies.sort((a, b) => a.startMin - b.startMin);
    for (const s of day.placedStudies) {
      if (!s.taskId) continue;
      const list = allPlacedByTask.get(s.taskId) ?? [];
      list.push(s);
      allPlacedByTask.set(s.taskId, list);
    }
  }

  const partInfoByBlockId = new Map<string, { partIndex: number | null; totalParts: number | null }>();
  for (const [, blocks] of allPlacedByTask.entries()) {
    blocks.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.startMin - b.startMin));
    const total = blocks.length;
    blocks.forEach((b, idx) => {
      partInfoByBlockId.set(b.id, {
        partIndex: total > 1 ? idx + 1 : null,
        totalParts: total > 1 ? total : null,
      });
    });
  }

  const sessions: ScheduledSession[] = [];

  for (const day of days) {
    // Emit fixed commitments
    for (const c of day.commitments) {
      sessions.push({
        id: `commit-${c.commitment.id}-${day.date}`,
        scheduleId: input.scheduleId,
        taskId: null,
        kind: 'commitment',
        title: c.commitment.title,
        category: c.commitment.category || 'Commitment',
        priority: null,
        date: day.date,
        startTime: minutesToTime(c.startMin),
        endTime: minutesToTime(c.endMin),
        durationMinutes: c.endMin - c.startMin,
        status: 'planned',
        partIndex: null,
        totalParts: null,
        matchedPreferredTime: true,
        notes: 'Fixed commitment',
        completedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    // Emit study sessions and breaks between consecutive study blocks
    const studies = day.placedStudies;
    for (let i = 0; i < studies.length; i += 1) {
      const s = studies[i];
      const partInfo = partInfoByBlockId.get(s.id) ?? { partIndex: null, totalParts: null };
      sessions.push({
        id: s.id,
        scheduleId: input.scheduleId,
        taskId: s.taskId || null,
        kind: 'study',
        title: s.title,
        category: s.category,
        priority: s.priority,
        date: s.date,
        startTime: minutesToTime(s.startMin),
        endTime: minutesToTime(s.endMin),
        durationMinutes: s.endMin - s.startMin,
        status: s.status,
        partIndex: partInfo.partIndex,
        totalParts: partInfo.totalParts,
        matchedPreferredTime: s.matchedPreferredTime,
        notes: s.notes,
        completedAt: s.completedAt,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      const next = studies[i + 1];
      if (next) {
        const gap = next.startMin - s.endMin;
        const hasCommitmentInGap = hasCommitmentBetween(day.commitments, s.endMin, next.startMin);
        if (gap > 0 && !hasCommitmentInGap && s.breakAfterMinutes > 0) {
          const breakDuration = gap <= 60 ? gap : Math.min(s.breakAfterMinutes, gap);
          const breakEnd = s.endMin + breakDuration;
          sessions.push({
            id: `brk-${day.date}-${minutesToTime(s.endMin)}`,
            scheduleId: input.scheduleId,
            taskId: null,
            kind: 'break',
            title: 'Rest & Recharge Break',
            category: 'Break',
            priority: null,
            date: day.date,
            startTime: minutesToTime(s.endMin),
            endTime: minutesToTime(breakEnd),
            durationMinutes: breakDuration,
            status: 'planned',
            partIndex: null,
            totalParts: null,
            matchedPreferredTime: true,
            notes: `Scheduled ${breakDuration}m recovery break`,
            completedAt: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
      }
    }
  }

  sessions.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const startDiff = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    if (startDiff !== 0) return startDiff;
    const kindOrder: Record<ScheduledSession['kind'], number> = {
      commitment: 0,
      study: 1,
      break: 2,
    };
    return kindOrder[a.kind] - kindOrder[b.kind] || a.id.localeCompare(b.id);
  });

  return { sessions, unscheduledTasks };
}

/** Calculate live progress metrics strictly from actual stored study sessions. */
export function calculateProgressMetrics(
  sessions: ScheduledSession[],
  filterDate?: string
): ProgressMetrics {
  const studySessions = sessions.filter(
    (s) => s.kind === 'study' && (!filterDate || s.date === filterDate)
  );

  let totalPlannedMinutes = 0;
  let completedMinutes = 0;
  let remainingMinutes = 0;
  let skippedMinutes = 0;
  let completedSessions = 0;
  let skippedSessions = 0;

  for (const s of studySessions) {
    totalPlannedMinutes += s.durationMinutes;
    if (s.status === 'completed') {
      completedMinutes += s.durationMinutes;
      completedSessions += 1;
    } else if (s.status === 'skipped') {
      skippedMinutes += s.durationMinutes;
      skippedSessions += 1;
    } else {
      remainingMinutes += s.durationMinutes;
    }
  }

  const completionPercentage =
    totalPlannedMinutes > 0 ? Math.round((completedMinutes / totalPlannedMinutes) * 100) : 0;

  return {
    totalPlannedMinutes,
    completedMinutes,
    remainingMinutes,
    skippedMinutes,
    totalSessions: studySessions.length,
    completedSessions,
    skippedSessions,
    completionPercentage,
  };
}

export interface SlotValidationResult {
  valid: boolean;
  reason?: string;
}

/** Validate manual session edit/move/addition against availability and existing sessions. */
export function validateSessionSlot(params: {
  date: string;
  startTime: string;
  endTime: string;
  ignoreSessionId?: string;
  availability: WeekdayAvailability[];
  commitments: FixedCommitment[];
  existingSessions: ScheduledSession[];
}): SlotValidationResult {
  const startMin = timeToMinutes(params.startTime);
  const endMin = timeToMinutes(params.endTime);

  if (endMin <= startMin) {
    return { valid: false, reason: 'End time must be after start time.' };
  }

  const weekday = getWeekdayFromIso(params.date);
  const setting = params.availability.find((a) => a.weekday === weekday);
  if (setting) {
    if (!setting.enabled) {
      return { valid: false, reason: `${WEEKDAY_NAMES[weekday]} is marked unavailable.` };
    }
    const dayStart = timeToMinutes(setting.startTime);
    const dayEnd = timeToMinutes(setting.endTime);
    if (startMin < dayStart || endMin > dayEnd) {
      return {
        valid: false,
        reason: `Slot ${params.startTime}–${params.endTime} is outside ${WEEKDAY_NAMES[weekday]} hours (${setting.startTime}–${setting.endTime}).`,
      };
    }
  }

  for (const c of params.commitments) {
    const applies = c.date === params.date || (c.date === null && c.weekday === weekday);
    if (!applies) continue;
    const cStart = timeToMinutes(c.startTime);
    const cEnd = timeToMinutes(c.endTime);
    if (startMin < cEnd && endMin > cStart) {
      return {
        valid: false,
        reason: `Overlaps fixed commitment "${c.title}" (${c.startTime}–${c.endTime}).`,
      };
    }
  }

  for (const s of params.existingSessions) {
    if (s.id === params.ignoreSessionId || s.kind === 'break' || s.date !== params.date) continue;
    const sStart = timeToMinutes(s.startTime);
    const sEnd = timeToMinutes(s.endTime);
    if (startMin < sEnd && endMin > sStart) {
      return {
        valid: false,
        reason: `Overlaps "${s.title}" (${s.startTime}–${s.endTime}).`,
      };
    }
  }

  return { valid: true };
}

/** Find the earliest valid slot for manually rescheduling or adding an unscheduled task. */
export function findNextOpenSlotForTask(params: {
  task: StudyTask;
  startDate: string;
  availability: WeekdayAvailability[];
  commitments: FixedCommitment[];
  existingSessions: ScheduledSession[];
  durationMinutes?: number;
  searchDays?: number;
}): { date: string; startTime: string; endTime: string; matchedPreferredTime: boolean } | null {
  const duration = params.durationMinutes ?? params.task.estimatedMinutes;
  const searchDays = params.searchDays ?? 14;
  const dates = Array.from({ length: searchDays }, (_, idx) => addDaysIso(params.startDate, idx));

  const fallbackAvailability = createDefaultAvailability();
  const days: DayState[] = dates.map((date) => {
    const weekday = getWeekdayFromIso(date);
    const setting =
      params.availability.find((a) => a.weekday === weekday) ??
      fallbackAvailability.find((a) => a.weekday === weekday)!;
    const dayStartMin = timeToMinutes(setting.startTime);
    const dayEndMin = timeToMinutes(setting.endTime);

    const dayCommitments = params.commitments
      .filter((c) => c.date === date || (c.date === null && c.weekday === weekday))
      .map((commitment) => ({
        commitment,
        startMin: timeToMinutes(commitment.startTime),
        endMin: timeToMinutes(commitment.endTime),
      }));

    let freeIntervals: Interval[] =
      setting.enabled && dayEndMin > dayStartMin ? [{ start: dayStartMin, end: dayEndMin }] : [];
    for (const c of dayCommitments) {
      freeIntervals = subtractInterval(freeIntervals, c.startMin, c.endMin);
    }

    const placedStudies: PlacedStudyBlock[] = [];
    let usedMinutes = 0;

    for (const s of params.existingSessions) {
      if (s.date !== date || s.kind !== 'study') continue;
      const sStart = timeToMinutes(s.startTime);
      const sEnd = timeToMinutes(s.endTime);
      freeIntervals = subtractInterval(freeIntervals, sStart, sEnd);
      usedMinutes += s.durationMinutes;
      placedStudies.push({
        id: s.id,
        taskId: s.taskId ?? '',
        title: s.title,
        category: s.category,
        priority: s.priority ?? 'Medium',
        date,
        startMin: sStart,
        endMin: sEnd,
        status: s.status === 'completed' ? 'completed' : 'planned',
        matchedPreferredTime: s.matchedPreferredTime,
        breakAfterMinutes: setting.preferredBreakMinutes,
        notes: s.notes,
        completedAt: s.completedAt,
      });
    }

    return {
      date,
      weekday,
      setting,
      dayStartMin,
      dayEndMin,
      commitments: dayCommitments,
      freeIntervals,
      placedStudies,
      remainingDailyLimit: Math.max(0, setting.dailyStudyLimitMinutes - usedMinutes),
    };
  });

  const eligibleIndices = days
    .map((d, idx) => ({ d, idx }))
    .filter(({ d }) => !params.task.deadline || d.date <= params.task.deadline)
    .map(({ idx }) => idx);

  const slot = findBestCandidateSlot(params.task, duration, days, eligibleIndices);
  if (!slot) return null;

  return {
    date: days[slot.dayIndex].date,
    startTime: minutesToTime(slot.startMin),
    endTime: minutesToTime(slot.endMin),
    matchedPreferredTime: slot.matchedPreferredTime,
  };
}
