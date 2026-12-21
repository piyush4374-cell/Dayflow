import { describe, expect, it } from 'vitest';
import {
  calculateProgressMetrics,
  createDefaultAvailability,
  findNextOpenSlotForTask,
  generateSchedule,
} from '../shared/scheduler';
import { timeToMinutes } from '../shared/time';
import type { FixedCommitment, StudyTask, WeekdayAvailability } from '../shared/types';

function makeTask(overrides: Partial<StudyTask> & { id: string; title: string }): StudyTask {
  return {
    description: '',
    category: 'Algorithms',
    estimatedMinutes: 60,
    priority: 'Medium',
    deadline: null,
    preferredTime: 'Any time',
    difficulty: 'Medium',
    fixedStartTime: null,
    fixedDate: null,
    allowSplit: false,
    breakDurationMinutes: null,
    slotId: null,
    scheduledDate: null,
    status: 'pending',
    completedAt: null,
    sortOrder: 0,
    createdAt: '2026-12-20T08:00:00.000Z',
    updatedAt: '2026-12-20T08:00:00.000Z',
    ...overrides,
  };
}

function makeAvailability(
  overrides?: Partial<WeekdayAvailability>
): WeekdayAvailability[] {
  return createDefaultAvailability('2026-12-20T08:00:00.000Z').map((day) => ({
    ...day,
    startTime: '08:00',
    endTime: '18:00',
    dailyStudyLimitMinutes: 360,
    preferredBreakMinutes: 15,
    preferredPeriods: ['Morning', 'Afternoon', 'Evening'],
    ...overrides,
  }));
}

describe('DAYFLOW Deterministic Schedule Generation Engine', () => {
  it('handles empty task lists cleanly without error', () => {
    const commitments: FixedCommitment[] = [
      {
        id: 'c1',
        title: 'Physics Lecture',
        date: '2026-12-21',
        weekday: null,
        startTime: '10:00',
        endTime: '11:00',
        category: 'Lecture',
        createdAt: '2026-12-20T08:00:00.000Z',
      },
    ];

    const result = generateSchedule({
      scheduleId: 'test-empty',
      planningDate: '2026-12-21',
      mode: 'daily',
      tasks: [],
      availability: makeAvailability(),
      commitments,
    });

    expect(result.unscheduledTasks).toEqual([]);
    expect(result.sessions.filter((s) => s.kind === 'study')).toHaveLength(0);
    expect(result.sessions.filter((s) => s.kind === 'commitment')).toHaveLength(1);
    expect(calculateProgressMetrics(result.sessions)).toEqual({
      totalPlannedMinutes: 0,
      completedMinutes: 0,
      remainingMinutes: 0,
      skippedMinutes: 0,
      totalSessions: 0,
      completedSessions: 0,
      skippedSessions: 0,
      completionPercentage: 0,
    });
  });

  it('schedules tasks fitting within available time deterministically with breaks and preferred periods', () => {
    const tasks = [
      makeTask({
        id: 't1',
        title: 'Evening Reading',
        estimatedMinutes: 60,
        preferredTime: 'Evening',
        priority: 'Medium',
      }),
      makeTask({
        id: 't2',
        title: 'Morning Algorithms',
        estimatedMinutes: 90,
        preferredTime: 'Morning',
        priority: 'High',
      }),
      makeTask({
        id: 't3',
        title: 'Afternoon Math',
        estimatedMinutes: 60,
        preferredTime: 'Afternoon',
        priority: 'Medium',
      }),
    ];

    const availability = makeAvailability({
      startTime: '08:00',
      endTime: '20:00',
      preferredBreakMinutes: 15,
    });

    const run1 = generateSchedule({
      scheduleId: 's1',
      planningDate: '2026-12-21',
      mode: 'daily',
      tasks,
      availability,
      commitments: [],
      nowIso: '2026-12-20T08:00:00.000Z',
    });

    const run2 = generateSchedule({
      scheduleId: 's1',
      planningDate: '2026-12-21',
      mode: 'daily',
      tasks,
      availability,
      commitments: [],
      nowIso: '2026-12-20T08:00:00.000Z',
    });

    expect(run1).toEqual(run2);
    expect(run1.unscheduledTasks).toHaveLength(0);

    const studySessions = run1.sessions.filter((s) => s.kind === 'study');
    expect(studySessions).toHaveLength(3);

    const morning = studySessions.find((s) => s.taskId === 't2')!;
    const afternoon = studySessions.find((s) => s.taskId === 't3')!;
    const evening = studySessions.find((s) => s.taskId === 't1')!;

    expect(timeToMinutes(morning.startTime)).toBeLessThan(12 * 60);
    expect(timeToMinutes(afternoon.startTime)).toBeGreaterThanOrEqual(12 * 60);
    expect(timeToMinutes(afternoon.startTime)).toBeLessThan(17 * 60);
    expect(timeToMinutes(evening.startTime)).toBeGreaterThanOrEqual(17 * 60);
    expect(run1.sessions.some((s) => s.kind === 'break')).toBe(true);
  });

  it('never silently discards tasks exceeding available time or daily study limit', () => {
    const tasks = [
      makeTask({
        id: 't1',
        title: 'Urgent Core Prep',
        estimatedMinutes: 120,
        priority: 'Urgent',
        deadline: '2026-12-21',
      }),
      makeTask({
        id: 't2',
        title: 'Low Priority Extra',
        estimatedMinutes: 90,
        priority: 'Low',
        deadline: '2026-12-25',
      }),
    ];

    const result = generateSchedule({
      scheduleId: 's-limit',
      planningDate: '2026-12-21',
      mode: 'daily',
      tasks,
      availability: makeAvailability({
        startTime: '09:00',
        endTime: '17:00',
        dailyStudyLimitMinutes: 150,
      }),
      commitments: [],
    });

    const studies = result.sessions.filter((s) => s.kind === 'study');
    expect(studies).toHaveLength(1);
    expect(studies[0].taskId).toBe('t1');

    expect(result.unscheduledTasks).toHaveLength(1);
    expect(result.unscheduledTasks[0].taskId).toBe('t2');
    expect(result.unscheduledTasks[0].reasonCode).toBe('DAILY_LIMIT_REACHED');
    expect(result.unscheduledTasks[0].unscheduledMinutes).toBe(90);
  });

  it('prioritises imminent deadlines before later deadlines and ties by priority', () => {
    const tasks = [
      makeTask({
        id: 'later',
        title: 'Due Next Week',
        estimatedMinutes: 60,
        priority: 'Urgent',
        deadline: '2026-12-28',
      }),
      makeTask({
        id: 'soon-low',
        title: 'Due Today Low',
        estimatedMinutes: 60,
        priority: 'Low',
        deadline: '2026-12-21',
      }),
      makeTask({
        id: 'soon-urgent',
        title: 'Due Today Urgent',
        estimatedMinutes: 60,
        priority: 'Urgent',
        deadline: '2026-12-21',
      }),
    ];

    const result = generateSchedule({
      scheduleId: 's-deadlines',
      planningDate: '2026-12-21',
      mode: 'daily',
      tasks,
      availability: makeAvailability({
        startTime: '09:00',
        endTime: '12:00',
        dailyStudyLimitMinutes: 180,
        preferredBreakMinutes: 10,
      }),
      commitments: [],
    });

    const studies = result.sessions.filter((s) => s.kind === 'study');
    expect(studies.map((s) => s.taskId)).toEqual(['soon-urgent', 'soon-low']);
    expect(result.unscheduledTasks.map((u) => u.taskId)).toEqual(['later']);
  });

  it('respects fixed commitments and avoids overlaps with them', () => {
    const commitments: FixedCommitment[] = [
      {
        id: 'c-lunch',
        title: 'Team Sync',
        date: '2026-12-21',
        weekday: null,
        startTime: '10:00',
        endTime: '11:30',
        category: 'Meeting',
        createdAt: '2026-12-20T08:00:00.000Z',
      },
    ];

    const tasks = [
      makeTask({
        id: 't1',
        title: 'Morning Block',
        estimatedMinutes: 60,
        priority: 'High',
      }),
      makeTask({
        id: 't2',
        title: 'Second Block',
        estimatedMinutes: 60,
        priority: 'Medium',
      }),
    ];

    const result = generateSchedule({
      scheduleId: 's-commit',
      planningDate: '2026-12-21',
      mode: 'daily',
      tasks,
      availability: makeAvailability({ startTime: '09:00', endTime: '13:00' }),
      commitments,
    });

    const studies = result.sessions.filter((s) => s.kind === 'study');
    expect(studies).toHaveLength(2);
    for (const s of studies) {
      const sStart = timeToMinutes(s.startTime);
      const sEnd = timeToMinutes(s.endTime);
      const overlapsCommitment = sStart < 11 * 60 + 30 && sEnd > 10 * 60;
      expect(overlapsCommitment).toBe(false);
    }
  });

  it('reports explicit conflict reasons for overlapping fixed-start time constraints', () => {
    const commitments: FixedCommitment[] = [
      {
        id: 'c-lab',
        title: 'Chemistry Lab',
        date: '2026-12-21',
        weekday: null,
        startTime: '10:00',
        endTime: '12:00',
        category: 'Lab',
        createdAt: '2026-12-20T08:00:00.000Z',
      },
    ];

    const tasks = [
      makeTask({
        id: 'overlap-commit',
        title: 'Fixed Study Overlap',
        estimatedMinutes: 60,
        fixedStartTime: '11:00',
        fixedDate: '2026-12-21',
      }),
      makeTask({
        id: 'outside-hours',
        title: 'Too Early Fixed',
        estimatedMinutes: 45,
        fixedStartTime: '06:00',
        fixedDate: '2026-12-21',
      }),
      makeTask({
        id: 'valid-fixed-a',
        title: 'Valid Fixed A',
        estimatedMinutes: 60,
        fixedStartTime: '13:00',
        fixedDate: '2026-12-21',
        priority: 'Urgent',
      }),
      makeTask({
        id: 'overlap-fixed-b',
        title: 'Overlap Fixed B',
        estimatedMinutes: 60,
        fixedStartTime: '13:30',
        fixedDate: '2026-12-21',
        priority: 'Low',
      }),
    ];

    const result = generateSchedule({
      scheduleId: 's-overlap',
      planningDate: '2026-12-21',
      mode: 'daily',
      tasks,
      availability: makeAvailability({ startTime: '08:00', endTime: '18:00' }),
      commitments,
    });

    const scheduledIds = result.sessions.filter((s) => s.kind === 'study').map((s) => s.taskId);
    expect(scheduledIds).toEqual(['valid-fixed-a']);

    const reasonById = new Map(result.unscheduledTasks.map((u) => [u.taskId, u]));
    expect(reasonById.get('overlap-commit')?.reasonCode).toBe('FIXED_TIME_CONFLICT');
    expect(reasonById.get('overlap-commit')?.reasonMessage).toContain('Chemistry Lab');
    expect(reasonById.get('outside-hours')?.reasonCode).toBe('FIXED_TIME_OUTSIDE_HOURS');
    expect(reasonById.get('overlap-fixed-b')?.reasonCode).toBe('FIXED_TIME_CONFLICT');
  });

  it('splits long tasks when allowSplit is enabled and blocks when disabled', () => {
    const commitments: FixedCommitment[] = [
      {
        id: 'c-mid',
        title: 'Midday Seminar',
        date: '2026-12-21',
        weekday: null,
        startTime: '11:00',
        endTime: '12:00',
        category: 'Seminar',
        createdAt: '2026-12-20T08:00:00.000Z',
      },
    ];

    const availability = makeAvailability({
      startTime: '09:00',
      endTime: '14:00',
      dailyStudyLimitMinutes: 240,
      preferredBreakMinutes: 15,
    });

    const unsplitResult = generateSchedule({
      scheduleId: 's-nosplit',
      planningDate: '2026-12-21',
      mode: 'daily',
      tasks: [
        makeTask({
          id: 'long-task',
          title: 'Deep Capstone Study',
          estimatedMinutes: 180,
          allowSplit: false,
        }),
      ],
      availability,
      commitments,
    });

    expect(unsplitResult.sessions.filter((s) => s.kind === 'study')).toHaveLength(0);
    expect(unsplitResult.unscheduledTasks[0].reasonCode).toBe('NO_CONTIGUOUS_SLOT');

    const splitResult = generateSchedule({
      scheduleId: 's-split',
      planningDate: '2026-12-21',
      mode: 'daily',
      tasks: [
        makeTask({
          id: 'long-task',
          title: 'Deep Capstone Study',
          estimatedMinutes: 180,
          allowSplit: true,
        }),
      ],
      availability,
      commitments,
    });

    const parts = splitResult.sessions.filter((s) => s.kind === 'study');
    expect(parts.length).toBeGreaterThanOrEqual(2);
    expect(parts.reduce((acc, s) => acc + s.durationMinutes, 0)).toBe(180);
    expect(parts[0].partIndex).toBe(1);
    expect(parts[0].totalParts).toBe(parts.length);
    expect(splitResult.unscheduledTasks).toHaveLength(0);
  });

  it('supports per-weekday availability across weekly mode and finds open rescheduling slots', () => {
    const availability = makeAvailability().map((day) =>
      day.weekday === 2 // Tuesday disabled
        ? { ...day, enabled: false }
        : day
    );

    const tasks = [
      makeTask({
        id: 'weekly-long',
        title: 'Weekly Thesis Drafting',
        estimatedMinutes: 180,
        allowSplit: true,
        deadline: '2026-12-24',
      }),
    ];

    const result = generateSchedule({
      scheduleId: 's-week',
      planningDate: '2026-12-21', // Monday
      mode: 'weekly',
      tasks,
      availability: availability.map((d) => ({ ...d, dailyStudyLimitMinutes: 120 })),
      commitments: [],
    });

    const studies = result.sessions.filter((s) => s.kind === 'study');
    // Monday gets 120m, Tuesday (2026-12-22) is disabled, Wednesday (2026-12-23) gets 60m
    expect(studies.some((s) => s.date === '2026-12-22')).toBe(false);
    expect(studies.map((s) => s.date)).toEqual(['2026-12-21', '2026-12-23']);

    const nextSlot = findNextOpenSlotForTask({
      task: makeTask({ id: 'extra', title: 'Quick Review', estimatedMinutes: 45 }),
      startDate: '2026-12-21',
      availability,
      commitments: [],
      existingSessions: result.sessions,
    });

    expect(nextSlot).not.toBeNull();
    expect(nextSlot?.date).not.toBe('2026-12-22');
  });
});
