import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createPlannerApp } from '../server/app';
import { PlannerDatabase } from '../server/db';
import { calculateProgressMetrics } from '../shared/scheduler';
import { dispatchToExpressApp } from './test-helpers';

const tempPaths: string[] = [];

function createTempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dayflow-test-'));
  tempPaths.push(dir);
  return path.join(dir, 'dayflow-test.db');
}

afterEach(() => {
  while (tempPaths.length > 0) {
    const dir = tempPaths.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('DAYFLOW SQLite Persistence & API Integration', () => {
  it('persists tasks, weekday availability, schedules, and completion history across DB restarts (refresh)', () => {
    const dbPath = createTempDbPath();
    let db1: PlannerDatabase | null = new PlannerDatabase(dbPath);
    let db2: PlannerDatabase | null = null;

    try {
      const t1 = db1.createTask({
        title: 'Calculus Practice',
        category: 'Mathematics',
        estimatedMinutes: 60,
        priority: 'High',
        deadline: '2026-12-21',
        preferredTime: 'Morning',
        difficulty: 'Medium',
      });

      const t2 = db1.createTask({
        title: 'Systems Reading',
        category: 'Reading & Notes',
        estimatedMinutes: 45,
        priority: 'Medium',
        deadline: '2026-12-21',
        preferredTime: 'Afternoon',
      });

      db1.upsertAvailability(1, {
        startTime: '09:00',
        endTime: '17:00',
        dailyStudyLimitMinutes: 300,
        preferredBreakMinutes: 10,
        preferredPeriods: ['Morning', 'Afternoon'],
      });

      db1.createCommitment({
        title: 'Lunch Break',
        date: '2026-12-21',
        startTime: '12:00',
        endTime: '13:00',
      });

      const plan = db1.generateActiveSchedule({
        planningDate: '2026-12-21',
        mode: 'daily',
      });

      const studySessions = plan.sessions.filter((s) => s.kind === 'study');
      expect(studySessions).toHaveLength(2);

      // Mark first session completed and save a schedule snapshot
      db1.updateSession(studySessions[0].id, { status: 'completed' });
      const snapshot = db1.saveScheduleSnapshot('Monday Baseline');
      expect(snapshot.isSaved).toBe(true);
      db1.close();
      db1 = null;

      // Reopen database from disk to verify full persistence across page refresh / server restart
      db2 = new PlannerDatabase(dbPath);
      const state = db2.getBootstrapState();

      expect(state.tasks.map((t) => t.id)).toEqual([t1.id, t2.id]);
      expect(state.availability.find((a) => a.weekday === 1)?.startTime).toBe('09:00');
      expect(state.commitments).toHaveLength(1);
      expect(state.savedSchedules).toHaveLength(1);
      expect(state.savedSchedules[0].name).toBe('Monday Baseline');
      expect(state.completionHistory).toHaveLength(1);
      expect(state.completionHistory[0].action).toBe('completed');

      const progress = calculateProgressMetrics(state.activeSchedule.sessions, '2026-12-21');
      expect(progress.totalPlannedMinutes).toBe(105);
      expect(progress.completedMinutes).toBe(60);
      expect(progress.remainingMinutes).toBe(45);
      expect(progress.completedSessions).toBe(1);
      expect(progress.completionPercentage).toBe(57);
    } finally {
      db1?.close();
      db2?.close();
    }
  });

  it('supports editing, moving, rescheduling, and deleting a session without deleting original task', () => {
    const db = new PlannerDatabase(':memory:');
    try {
      const task = db.createTask({
        title: 'Organic Chemistry',
        category: 'Physics',
        estimatedMinutes: 60,
        priority: 'Urgent',
        deadline: '2026-12-21',
      });

      db.createCommitment({
        title: 'Lab',
        date: '2026-12-21',
        startTime: '10:00',
        endTime: '11:00',
      });

      const plan = db.generateActiveSchedule({
        planningDate: '2026-12-21',
        mode: 'daily',
      });
      const session = plan.sessions.find((s) => s.kind === 'study')!;

      // Trying to move into commitment fails validation cleanly
      expect(() =>
        db.updateSession(session.id, { startTime: '10:15', endTime: '11:15' })
      ).toThrow(/Overlaps fixed commitment/);

      // Moving to open afternoon slot succeeds
      const moved = db.updateSession(session.id, {
        startTime: '14:00',
        endTime: '15:00',
        notes: 'Moved to afternoon',
      });
      expect(moved.sessions.find((s) => s.id === session.id)?.startTime).toBe('14:00');

      // Deleting session preserves original task and surfaces it in unscheduledTasks
      const afterDelete = db.deleteSession(session.id);
      expect(afterDelete.sessions.filter((s) => s.kind === 'study')).toHaveLength(0);
      expect(db.getTaskById(task.id)).not.toBeNull();
      expect(afterDelete.unscheduledTasks).toHaveLength(1);
      expect(afterDelete.unscheduledTasks[0].taskId).toBe(task.id);

      // Re-adding unscheduled task places it back cleanly
      const reAdded = db.rescheduleTaskOrSession({ taskId: task.id });
      expect(reAdded.sessions.filter((s) => s.kind === 'study')).toHaveLength(1);
      expect(reAdded.unscheduledTasks).toHaveLength(0);
    } finally {
      db.close();
    }
  });

  it('serves REST API routes cleanly via Express app', async () => {
    const db = new PlannerDatabase(':memory:');
    const app = createPlannerApp(db);

    try {
      const createRes = await dispatchToExpressApp(app, 'POST', '/api/tasks', {
        title: 'HTTP Test Task',
        estimatedMinutes: 60,
        priority: 'High',
      });
      expect(createRes.status).toBe(201);

      const genRes = await dispatchToExpressApp(app, 'POST', '/api/schedule/generate', {
        planningDate: '2026-12-21',
        mode: 'daily',
      });
      expect(genRes.status).toBe(200);
      const genData = (await genRes.json()) as {
        state: { activeSchedule: { sessions: unknown[] } };
      };
      expect(genData.state.activeSchedule.sessions.length).toBe(1);
    } finally {
      db.close();
    }
  });

  it('serves index.html with no-store cache headers so updated sidebar bundles load immediately', async () => {
    const db = new PlannerDatabase(':memory:');
    const staticDir = createTempDbPath().replace(/dayflow-test\.db$/, 'public');
    fs.mkdirSync(staticDir, { recursive: true });
    fs.writeFileSync(path.join(staticDir, 'index.html'), '<html><body>DAYFLOW</body></html>');
    const app = createPlannerApp(db, staticDir);

    try {
      const rootRes = await dispatchToExpressApp(app, 'GET', '/');
      expect(rootRes.status).toBe(200);
      expect(rootRes.headers.get('cache-control')).toContain('no-store');

      const routeRes = await dispatchToExpressApp(app, 'GET', '/my-timetable');
      expect(routeRes.status).toBe(200);
      expect(routeRes.headers.get('cache-control')).toContain('no-store');
    } finally {
      db.close();
    }
  });

  it('prevents duplicate sessions on repeated regeneration, preserves completion_history FK, cleans stale breaks on move, and handles skipped rescheduling', () => {
    const db = new PlannerDatabase(':memory:');
    try {
      const t1 = db.createTask({
        title: 'Task One',
        estimatedMinutes: 60,
        priority: 'Urgent',
        deadline: '2026-12-21',
      });
      const t2 = db.createTask({
        title: 'Task Two',
        estimatedMinutes: 60,
        priority: 'High',
        deadline: '2026-12-21',
      });

      const first = db.generateActiveSchedule({ planningDate: '2026-12-21', mode: 'daily' });
      const studies1 = first.sessions.filter((s) => s.kind === 'study');
      expect(studies1).toHaveLength(2);
      expect(first.sessions.filter((s) => s.kind === 'break')).toHaveLength(1);

      // Complete Task One and verify completion_history link stays intact across regeneration
      db.updateSession(studies1[0].id, { status: 'completed' });
      const regen1 = db.generateActiveSchedule({ planningDate: '2026-12-21', mode: 'daily' });
      const regen2 = db.generateActiveSchedule({ planningDate: '2026-12-21', mode: 'daily' });

      expect(regen1.sessions.filter((s) => s.kind === 'study')).toHaveLength(2);
      expect(regen2.sessions.filter((s) => s.kind === 'study')).toHaveLength(2);
      const historyAfterRegen = db.listCompletionHistory();
      expect(historyAfterRegen).toHaveLength(1);
      expect(historyAfterRegen[0].sessionId).toBe(studies1[0].id);

      // Moving Task Two onto the break slot cleans up the stale overlapping break
      const s2 = regen2.sessions.find((s) => s.taskId === t2.id)!;
      const brk = regen2.sessions.find((s) => s.kind === 'break')!;
      const movedOntoBreak = db.updateSession(s2.id, {
        startTime: brk.startTime,
        endTime: '10:00',
      });
      expect(movedOntoBreak.sessions.filter((s) => s.kind === 'break')).toHaveLength(0);

      // Skipping Task Two records completion_history and surfaces it in unscheduledTasks
      const afterSkip = db.updateSession(s2.id, { status: 'skipped' });
      expect(db.listCompletionHistory().some((h) => h.action === 'skipped')).toBe(true);
      const skippedReason = afterSkip.unscheduledTasks.find((u) => u.taskId === t2.id);
      expect(skippedReason).toBeDefined();
      expect(skippedReason?.unscheduledMinutes).toBe(60);

      // Updating Task One duration refreshes unscheduledTasks immediately
      db.updateTask(t1.id, { estimatedMinutes: 120 });
      const updatedState = db.getBootstrapState();
      expect(updatedState.activeSchedule.unscheduledTasks.find((u) => u.taskId === t1.id)?.unscheduledMinutes).toBe(60);
    } finally {
      db.close();
    }
  });

  it('completes and reopens unscheduled tasks cleanly without duplicating task records', () => {
    const db = new PlannerDatabase(':memory:');
    try {
      const task = db.createTask({
        title: 'Standalone Task',
        estimatedMinutes: 40,
        priority: 'High',
      });

      db.setTaskCompletion(task.id, { date: '2026-12-20', completed: true });
      let state = db.getBootstrapState();
      expect(state.tasks).toHaveLength(1);
      expect(state.activeSchedule.sessions.filter((s) => s.status === 'completed')).toHaveLength(1);
      expect(state.completionHistory[0].action).toBe('completed');

      db.setTaskCompletion(task.id, { date: '2026-12-20', completed: false });
      state = db.getBootstrapState();
      expect(state.tasks).toHaveLength(1);
      expect(state.activeSchedule.sessions.filter((s) => s.status === 'completed')).toHaveLength(0);
      expect(state.completionHistory[0].action).toBe('reopened');
    } finally {
      db.close();
    }
  });

  it('persists Ambient Theme Studio preferences across DB restarts and validates invalid theme inputs', async () => {
    const dbPath = createTempDbPath();
    let db1: PlannerDatabase | null = new PlannerDatabase(dbPath);
    let db2: PlannerDatabase | null = null;

    try {
      const defaults = db1.getBootstrapState().themePreferences;
      expect(defaults).toEqual({
        themeId: 'emerald-galaxy',
        glowIntensity: 'medium',
        animationEnabled: true,
        effectsEnabled: true,
      });

      const app = createPlannerApp(db1);
      const patchRes = await dispatchToExpressApp(app, 'PATCH', '/api/preferences', {
        themePreferences: {
          themeId: 'aurora',
          glowIntensity: 'high',
          animationEnabled: false,
          effectsEnabled: false,
        },
      });
      expect(patchRes.status).toBe(200);

      // Invalid theme ID / glow intensity fall back cleanly to current persisted values
      await dispatchToExpressApp(app, 'PATCH', '/api/preferences', {
        themePreferences: {
          themeId: 'unknown-theme',
          glowIntensity: 'extreme',
        },
      });

      db1.close();
      db1 = null;

      db2 = new PlannerDatabase(dbPath);
      const restored = db2.getBootstrapState().themePreferences;
      expect(restored).toEqual({
        themeId: 'aurora',
        glowIntensity: 'high',
        animationEnabled: false,
        effectsEnabled: false,
      });
    } finally {
      db1?.close();
      db2?.close();
    }
  });

  it('persists custom time slots, arbitrary windows, task moves, permanent deletes without ghosts, and Dream Corner milestones across restarts', async () => {
    const dbPath = createTempDbPath();
    let db1: PlannerDatabase | null = new PlannerDatabase(dbPath);
    let db2: PlannerDatabase | null = null;

    try {
      const slotA = db1.createSlot({
        date: '2026-12-21',
        name: 'Morning Deep Focus',
        startTime: '07:00',
        endTime: '08:15',
        category: 'Algorithms',
      });
      const slotB = db1.createSlot({
        date: '2026-12-21',
        name: 'Midday Sprint',
        startTime: '12:15',
        endTime: '12:50',
        category: 'General',
      });

      // Overlap validation rejects conflicting slots clearly
      expect(() =>
        db1!.createSlot({
          date: '2026-12-21',
          name: 'Conflicting Block',
          startTime: '08:00',
          endTime: '09:00',
        })
      ).toThrow(/Overlaps existing slot/);

      const task = db1.createTask({
        title: 'Write system spec',
        slotId: slotA.id,
        priority: 'High',
      });
      expect(task.status).toBe('pending');
      expect(task.slotId).toBe(slotA.id);
      expect(task.scheduledDate).toBe('2026-12-21');

      // Moving a task to another slot updates scheduledDate; editing slot startTime sorts chronologically
      db1.moveTaskToSlot(task.id, { slotId: slotB.id });
      db1.setTaskCompletion(task.id, { date: '2026-12-21', completed: true });
      db1.updateSlot(slotB.id, { startTime: '06:10', endTime: '06:45' });
      expect(db1.listSlots('2026-12-21').map((s) => s.id)).toEqual([slotB.id, slotA.id]);

      // Manual reorder API remains intact
      db1.moveSlot(slotA.id, 'up');
      expect(db1.listSlots('2026-12-21')[0].id).toBe(slotA.id);

      // Changing task scheduledDate to a different day unassigns from old slot without losing the task
      const movedDayTask = db1.updateTask(task.id, { scheduledDate: '2026-12-22' });
      expect(movedDayTask.slotId).toBeNull();
      expect(movedDayTask.scheduledDate).toBe('2026-12-22');

      // Dream Corner CRUD + motivation + detailed milestone CRUD + history + auto-progress
      const dream = db1.createDream({
        title: 'Launch Dayflow v2',
        description: 'Build an inspiring study & vision workspace.',
        motivation: 'Help students own their daily rhythm.',
        category: 'Creative Projects',
        targetDate: '2027-03-01',
      });
      expect(dream.motivation).toBe('Help students own their daily rhythm.');
      expect(dream.history.some((h) => h.action === 'dream_created')).toBe(true);

      const m1 = db1.createMilestone(dream.id, {
        title: 'Design flexible timetable',
        description: 'Support arbitrary time slots',
        targetDate: '2027-01-15',
      });
      const m2 = db1.createMilestone(dream.id, 'Ship to early users');
      db1.updateMilestone(m2.id, {
        description: 'Invite 20 beta testers',
        targetDate: '2027-02-20',
      });
      db1.updateMilestone(m1.id, { completed: true });
      expect(db1.getDreamById(dream.id)?.progressPercentage).toBe(50);

      // Reject unsafe image URLs
      expect(() =>
        db1!.createDream({ title: 'Bad URL', coverImageUrl: 'javascript:alert(1)' })
      ).toThrow(/valid http/i);

      // Put task back on slotB and move slotB to 2026-12-23 -> task scheduledDate follows slot
      db1.moveTaskToSlot(task.id, { slotId: slotB.id });
      db1.updateSlot(slotB.id, { date: '2026-12-23' });
      expect(db1.getTaskById(task.id)?.scheduledDate).toBe('2026-12-23');

      // Delete slotB while keeping task unassigned (no lost task, preserves scheduledDate)
      db1.deleteSlot(slotB.id, 'unassign');
      expect(db1.getTaskById(task.id)?.slotId).toBeNull();
      expect(db1.getTaskById(task.id)?.scheduledDate).toBe('2026-12-23');

      // Reopen DB from disk to prove full persistence
      db1.close();
      db1 = null;
      db2 = new PlannerDatabase(dbPath);
      const state = db2.getBootstrapState();
      expect(state.slots.map((s) => s.id)).toEqual([slotA.id]);
      expect(state.tasks).toHaveLength(1);
      expect(state.tasks[0].status).toBe('completed');
      expect(state.tasks[0].scheduledDate).toBe('2026-12-23');
      expect(state.dreams).toHaveLength(1);
      expect(state.dreams[0].motivation).toBe('Help students own their daily rhythm.');
      expect(state.dreams[0].progressPercentage).toBe(50);
      expect(state.dreams[0].milestones.filter((m) => m.completed)).toHaveLength(1);
      expect(state.dreams[0].milestones[0].targetDate).toBe('2027-01-15');
      expect(state.dreams[0].milestones[1].description).toBe('Invite 20 beta testers');
      expect(state.dreams[0].history.some((h) => h.action === 'milestone_completed')).toBe(true);

      // Mark dream achieved and verify 100% + preserved history
      const achieved = db2.setDreamAchieved(dream.id, true);
      expect(achieved.status).toBe('achieved');
      expect(achieved.progressPercentage).toBe(100);
      expect(achieved.achievedAt).toBeTruthy();
      expect(achieved.history.some((h) => h.action === 'dream_achieved')).toBe(true);

      // Delete task permanently leaves zero ghost entries in active sessions
      db2.deleteTask(task.id);
      const afterDelete = db2.getBootstrapState();
      expect(afterDelete.tasks).toHaveLength(0);
      expect(afterDelete.activeSchedule.sessions.filter((s) => s.taskId === task.id)).toHaveLength(0);
      expect(afterDelete.completionHistory.length).toBeGreaterThanOrEqual(1);
    } finally {
      db1?.close();
      db2?.close();
    }
  });
});
