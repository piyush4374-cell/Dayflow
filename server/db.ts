import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  createDefaultAvailability,
  findNextOpenSlotForTask,
  generateSchedule,
  validateSessionSlot,
} from '../shared/scheduler';
import { DEFAULT_THEME_PREFERENCES, normalizeThemePreferences } from '../shared/themes';
import { getTodayIsoDate, minutesToTime, timeToMinutes } from '../shared/time';
import type {
  CompletionHistoryEntry,
  CreateFixedCommitmentInput,
  CreateStudyTaskInput,
  FixedCommitment,
  PlannerBootstrapState,
  PlanningMode,
  Priority,
  SchedulePlan,
  ScheduledSession,
  StudyPeriod,
  StudyTask,
  ThemePreferences,
  UnscheduledTaskReason,
  Weekday,
  WeekdayAvailability,
} from '../shared/types';

interface TaskRow {
  id: string;
  title: string;
  description: string;
  category: string;
  estimated_minutes: number;
  priority: Priority;
  deadline: string | null;
  preferred_time: StudyTask['preferredTime'];
  difficulty: StudyTask['difficulty'];
  fixed_start_time: string | null;
  fixed_date: string | null;
  allow_split: number;
  break_duration_minutes: number | null;
  created_at: string;
  updated_at: string;
}

interface AvailabilityRow {
  weekday: number;
  enabled: number;
  start_time: string;
  end_time: string;
  daily_study_limit_minutes: number;
  preferred_break_minutes: number;
  preferred_periods_json: string;
  updated_at: string;
}

interface CommitmentRow {
  id: string;
  title: string;
  date: string | null;
  weekday: number | null;
  start_time: string;
  end_time: string;
  category: string;
  created_at: string;
}

interface ScheduleRow {
  id: string;
  name: string;
  planning_date: string;
  mode: PlanningMode;
  is_saved: number;
  unscheduled_json: string;
  created_at: string;
  updated_at: string;
}

interface SessionRow {
  id: string;
  schedule_id: string;
  task_id: string | null;
  kind: ScheduledSession['kind'];
  title: string;
  category: string;
  priority: Priority | null;
  date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: ScheduledSession['status'];
  part_index: number | null;
  total_parts: number | null;
  matched_preferred_time: number;
  notes: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface CompletionHistoryRow {
  id: string;
  session_id: string | null;
  task_id: string | null;
  task_title: string;
  category: string;
  date: string;
  duration_minutes: number;
  action: CompletionHistoryEntry['action'];
  recorded_at: string;
}

function mapTaskRow(row: TaskRow): StudyTask {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    estimatedMinutes: row.estimated_minutes,
    priority: row.priority,
    deadline: row.deadline,
    preferredTime: row.preferred_time,
    difficulty: row.difficulty,
    fixedStartTime: row.fixed_start_time,
    fixedDate: row.fixed_date,
    allowSplit: Boolean(row.allow_split),
    breakDurationMinutes: row.break_duration_minutes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAvailabilityRow(row: AvailabilityRow): WeekdayAvailability {
  return {
    weekday: row.weekday as Weekday,
    enabled: Boolean(row.enabled),
    startTime: row.start_time,
    endTime: row.end_time,
    dailyStudyLimitMinutes: row.daily_study_limit_minutes,
    preferredBreakMinutes: row.preferred_break_minutes,
    preferredPeriods: JSON.parse(row.preferred_periods_json) as StudyPeriod[],
    updatedAt: row.updated_at,
  };
}

function mapCommitmentRow(row: CommitmentRow): FixedCommitment {
  return {
    id: row.id,
    title: row.title,
    date: row.date,
    weekday: row.weekday === null ? null : (row.weekday as Weekday),
    startTime: row.start_time,
    endTime: row.end_time,
    category: row.category,
    createdAt: row.created_at,
  };
}

function mapSessionRow(row: SessionRow): ScheduledSession {
  return {
    id: row.id,
    scheduleId: row.schedule_id,
    taskId: row.task_id,
    kind: row.kind,
    title: row.title,
    category: row.category,
    priority: row.priority,
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    durationMinutes: row.duration_minutes,
    status: row.status,
    partIndex: row.part_index,
    totalParts: row.total_parts,
    matchedPreferredTime: Boolean(row.matched_preferred_time),
    notes: row.notes,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapHistoryRow(row: CompletionHistoryRow): CompletionHistoryEntry {
  return {
    id: row.id,
    sessionId: row.session_id,
    taskId: row.task_id,
    taskTitle: row.task_title,
    category: row.category,
    date: row.date,
    durationMinutes: row.duration_minutes,
    action: row.action,
    recordedAt: row.recorded_at,
  };
}

export class PlannerDatabase {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    if (dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
    this.migrate();
    this.seedDefaults();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'General',
        estimated_minutes INTEGER NOT NULL,
        priority TEXT NOT NULL CHECK(priority IN ('Low','Medium','High','Urgent')),
        deadline TEXT,
        preferred_time TEXT NOT NULL CHECK(preferred_time IN ('Morning','Afternoon','Evening','Any time')),
        difficulty TEXT NOT NULL CHECK(difficulty IN ('Easy','Medium','Hard')),
        fixed_start_time TEXT,
        fixed_date TEXT,
        allow_split INTEGER NOT NULL DEFAULT 0,
        break_duration_minutes INTEGER,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS availability_settings (
        weekday INTEGER PRIMARY KEY CHECK(weekday BETWEEN 0 AND 6),
        enabled INTEGER NOT NULL DEFAULT 1,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        daily_study_limit_minutes INTEGER NOT NULL,
        preferred_break_minutes INTEGER NOT NULL,
        preferred_periods_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS fixed_commitments (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        date TEXT,
        weekday INTEGER,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Commitment',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS schedules (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        planning_date TEXT NOT NULL,
        mode TEXT NOT NULL CHECK(mode IN ('daily','weekly')),
        is_saved INTEGER NOT NULL DEFAULT 0,
        unscheduled_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS scheduled_sessions (
        id TEXT PRIMARY KEY,
        schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
        task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
        kind TEXT NOT NULL CHECK(kind IN ('study','break','commitment')),
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        priority TEXT,
        date TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        duration_minutes INTEGER NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('planned','completed','skipped')),
        part_index INTEGER,
        total_parts INTEGER,
        matched_preferred_time INTEGER NOT NULL DEFAULT 1,
        notes TEXT NOT NULL DEFAULT '',
        completed_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS completion_history (
        id TEXT PRIMARY KEY,
        session_id TEXT REFERENCES scheduled_sessions(id) ON DELETE SET NULL,
        task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
        task_title TEXT NOT NULL,
        category TEXT NOT NULL,
        date TEXT NOT NULL,
        duration_minutes INTEGER NOT NULL,
        action TEXT NOT NULL CHECK(action IN ('completed','skipped','reopened')),
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_preferences (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL
      );
    `);
  }

  private seedDefaults(): void {
    const now = new Date().toISOString();
    const countRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM availability_settings')
      .get() as { cnt: number };

    if (countRow.cnt === 0) {
      const insert = this.db.prepare(`
        INSERT INTO availability_settings (
          weekday, enabled, start_time, end_time,
          daily_study_limit_minutes, preferred_break_minutes,
          preferred_periods_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const item of createDefaultAvailability(now)) {
        insert.run(
          item.weekday,
          item.enabled ? 1 : 0,
          item.startTime,
          item.endTime,
          item.dailyStudyLimitMinutes,
          item.preferredBreakMinutes,
          JSON.stringify(item.preferredPeriods),
          item.updatedAt
        );
      }
    }

    const activeRow = this.db
      .prepare("SELECT id FROM schedules WHERE id = 'active'")
      .get() as { id: string } | undefined;

    if (!activeRow) {
      const today = getTodayIsoDate();
      this.db
        .prepare(`
          INSERT INTO schedules (id, name, planning_date, mode, is_saved, unscheduled_json, created_at, updated_at)
          VALUES ('active', 'Active Study Plan', ?, 'daily', 0, '[]', ?, ?)
        `)
        .run(today, now, now);
    }

    const prefDate = this.db
      .prepare("SELECT value_json FROM app_preferences WHERE key = 'planningDate'")
      .get() as { value_json: string } | undefined;

    if (!prefDate) {
      this.setPreference('planningDate', getTodayIsoDate());
    }

    const prefMode = this.db
      .prepare("SELECT value_json FROM app_preferences WHERE key = 'planningMode'")
      .get() as { value_json: string } | undefined;

    if (!prefMode) {
      this.setPreference('planningMode', 'daily');
    }

    const prefTheme = this.db
      .prepare("SELECT value_json FROM app_preferences WHERE key = 'themePreferences'")
      .get() as { value_json: string } | undefined;

    if (!prefTheme) {
      this.setPreference('themePreferences', DEFAULT_THEME_PREFERENCES);
    }
  }

  private getPreference<T>(key: string, fallback: T): T {
    const row = this.db
      .prepare('SELECT value_json FROM app_preferences WHERE key = ?')
      .get(key) as { value_json: string } | undefined;
    if (!row) return fallback;
    return JSON.parse(row.value_json) as T;
  }

  private setPreference(key: string, value: unknown): void {
    this.db
      .prepare(`
        INSERT INTO app_preferences (key, value_json)
        VALUES (?, ?)
        ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json
      `)
      .run(key, JSON.stringify(value));
  }

  private inTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  getBootstrapState(): PlannerBootstrapState {
    const rawTheme = this.getPreference<Partial<ThemePreferences>>(
      'themePreferences',
      DEFAULT_THEME_PREFERENCES
    );
    return {
      tasks: this.listTasks(),
      availability: this.listAvailability(),
      commitments: this.listCommitments(),
      activeSchedule: this.getSchedulePlan('active')!,
      savedSchedules: this.listSavedSchedules(),
      completionHistory: this.listCompletionHistory(50),
      planningDate: this.getPreference('planningDate', getTodayIsoDate()),
      planningMode: this.getPreference<PlanningMode>('planningMode', 'daily'),
      themePreferences: normalizeThemePreferences(rawTheme, DEFAULT_THEME_PREFERENCES),
    };
  }

  updatePreferences(prefs: {
    planningDate?: string;
    planningMode?: PlanningMode;
    themePreferences?: Partial<ThemePreferences>;
  }): void {
    if (prefs.planningDate) {
      this.setPreference('planningDate', prefs.planningDate);
    }
    if (prefs.planningMode) {
      this.setPreference('planningMode', prefs.planningMode);
    }
    if (prefs.themePreferences) {
      const current = normalizeThemePreferences(
        this.getPreference<Partial<ThemePreferences>>(
          'themePreferences',
          DEFAULT_THEME_PREFERENCES
        ),
        DEFAULT_THEME_PREFERENCES
      );
      this.setPreference(
        'themePreferences',
        normalizeThemePreferences(prefs.themePreferences, current)
      );
    }
  }

  listTasks(): StudyTask[] {
    const rows = this.db
      .prepare('SELECT * FROM tasks ORDER BY created_at ASC')
      .all() as unknown as TaskRow[];
    return rows.map(mapTaskRow);
  }

  getTaskById(id: string): StudyTask | null {
    const row = this.db
      .prepare('SELECT * FROM tasks WHERE id = ?')
      .get(id) as unknown as TaskRow | undefined;
    return row ? mapTaskRow(row) : null;
  }

  createTask(input: CreateStudyTaskInput): StudyTask {
    const title = input.title.trim();
    if (!title) {
      throw new Error('Task title is required.');
    }
    const estimatedMinutes = Math.round(Number(input.estimatedMinutes));
    if (!Number.isFinite(estimatedMinutes) || estimatedMinutes <= 0) {
      throw new Error('Estimated duration must be greater than 0 minutes.');
    }
    if (input.fixedStartTime) {
      timeToMinutes(input.fixedStartTime);
    }

    const now = new Date().toISOString();
    const id = `task-${randomUUID()}`;
    this.db
      .prepare(`
        INSERT INTO tasks (
          id, title, description, category, estimated_minutes, priority, deadline,
          preferred_time, difficulty, fixed_start_time, fixed_date,
          allow_split, break_duration_minutes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        title,
        (input.description ?? '').trim(),
        (input.category ?? 'General').trim() || 'General',
        estimatedMinutes,
        input.priority ?? 'Medium',
        input.deadline ? input.deadline.trim() : null,
        input.preferredTime ?? 'Any time',
        input.difficulty ?? 'Medium',
        input.fixedStartTime ? input.fixedStartTime.trim() : null,
        input.fixedDate ? input.fixedDate.trim() : null,
        input.allowSplit ? 1 : 0,
        input.breakDurationMinutes ?? null,
        now,
        now
      );

    return this.getTaskById(id)!;
  }

  updateTask(id: string, patch: Partial<CreateStudyTaskInput>): StudyTask {
    const existing = this.getTaskById(id);
    if (!existing) {
      throw new Error(`Task not found: ${id}`);
    }

    const title = patch.title !== undefined ? patch.title.trim() : existing.title;
    if (!title) {
      throw new Error('Task title cannot be empty.');
    }
    const estimatedMinutes =
      patch.estimatedMinutes !== undefined
        ? Math.round(Number(patch.estimatedMinutes))
        : existing.estimatedMinutes;
    if (!Number.isFinite(estimatedMinutes) || estimatedMinutes <= 0) {
      throw new Error('Estimated duration must be greater than 0 minutes.');
    }

    const fixedStartTime =
      patch.fixedStartTime !== undefined
        ? patch.fixedStartTime
          ? patch.fixedStartTime.trim()
          : null
        : existing.fixedStartTime;
    if (fixedStartTime) {
      timeToMinutes(fixedStartTime);
    }

    const now = new Date().toISOString();
    this.db
      .prepare(`
        UPDATE tasks SET
          title = ?,
          description = ?,
          category = ?,
          estimated_minutes = ?,
          priority = ?,
          deadline = ?,
          preferred_time = ?,
          difficulty = ?,
          fixed_start_time = ?,
          fixed_date = ?,
          allow_split = ?,
          break_duration_minutes = ?,
          updated_at = ?
        WHERE id = ?
      `)
      .run(
        title,
        patch.description !== undefined ? patch.description.trim() : existing.description,
        patch.category !== undefined ? patch.category.trim() || 'General' : existing.category,
        estimatedMinutes,
        patch.priority ?? existing.priority,
        patch.deadline !== undefined ? (patch.deadline ? patch.deadline.trim() : null) : existing.deadline,
        patch.preferredTime ?? existing.preferredTime,
        patch.difficulty ?? existing.difficulty,
        fixedStartTime,
        patch.fixedDate !== undefined ? (patch.fixedDate ? patch.fixedDate.trim() : null) : existing.fixedDate,
        patch.allowSplit !== undefined ? (patch.allowSplit ? 1 : 0) : existing.allowSplit ? 1 : 0,
        patch.breakDurationMinutes !== undefined ? patch.breakDurationMinutes : existing.breakDurationMinutes,
        now,
        id
      );

    this.refreshActiveUnscheduledReasons();
    return this.getTaskById(id)!;
  }

  deleteTask(id: string): void {
    this.inTransaction(() => {
      const affectedDates = this.db
        .prepare("SELECT DISTINCT date FROM scheduled_sessions WHERE schedule_id = 'active' AND task_id = ? AND status != 'completed'")
        .all(id) as unknown as Array<{ date: string }>;
      this.db
        .prepare("DELETE FROM scheduled_sessions WHERE schedule_id = 'active' AND task_id = ? AND status != 'completed'")
        .run(id);
      this.db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
      for (const row of affectedDates) {
        this.pruneOrphanedBreaks(row.date);
      }
      this.refreshActiveUnscheduledReasons();
    });
  }

  setTaskCompletion(
    taskId: string,
    params: { date: string; completed: boolean }
  ): SchedulePlan {
    return this.inTransaction(() => {
      const task = this.getTaskById(taskId);
      if (!task) {
        throw new Error(`Task not found: ${taskId}`);
      }

      const active = this.getSchedulePlan('active')!;
      const taskSessions = active.sessions.filter(
        (s) => s.kind === 'study' && s.taskId === task.id
      );
      const now = new Date().toISOString();

      if (params.completed) {
        const pendingOrSkipped = taskSessions.filter((s) => s.status !== 'completed');
        if (pendingOrSkipped.length > 0) {
          for (const s of pendingOrSkipped) {
            this.db
              .prepare(
                "UPDATE scheduled_sessions SET status = 'completed', completed_at = ?, updated_at = ? WHERE id = ?"
              )
              .run(now, now, s.id);
            this.db
              .prepare(`
                INSERT INTO completion_history (
                  id, session_id, task_id, task_title, category, date, duration_minutes, action, recorded_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 'completed', ?)
              `)
              .run(
                `hist-${randomUUID()}`,
                s.id,
                task.id,
                s.title,
                s.category,
                s.date,
                s.durationMinutes,
                now
              );
          }
          const affectedDates = new Set(pendingOrSkipped.map((s) => s.date));
          for (const d of affectedDates) {
            this.pruneOrphanedBreaks(d);
          }
        } else if (taskSessions.length === 0) {
          // Task was unscheduled — create a completed session record on params.date so
          // progress tracking, Overview, Smart Planner, and completion_history stay exact
          // without creating any duplicate task records.
          const openSlot = findNextOpenSlotForTask({
            task: { ...task, deadline: null },
            startDate: params.date,
            availability: this.listAvailability(),
            commitments: this.listCommitments(),
            existingSessions: active.sessions,
            durationMinutes: task.estimatedMinutes,
            searchDays: 1,
          });
          const startMin = openSlot ? timeToMinutes(openSlot.startTime) : 9 * 60;
          const endMin = openSlot
            ? timeToMinutes(openSlot.endTime)
            : Math.min(23 * 60 + 59, startMin + task.estimatedMinutes);
          const actualDuration = Math.max(1, endMin - startMin);
          const sessionId = `sess-${task.id}-${params.date}-${randomUUID().slice(0, 8)}`;

          this.db
            .prepare(`
              INSERT INTO scheduled_sessions (
                id, schedule_id, task_id, kind, title, category, priority,
                date, start_time, end_time, duration_minutes, status,
                part_index, total_parts, matched_preferred_time, notes,
                completed_at, created_at, updated_at
              ) VALUES (?, 'active', ?, 'study', ?, ?, ?, ?, ?, ?, ?, 'completed', NULL, NULL, ?, ?, ?, ?, ?)
            `)
            .run(
              sessionId,
              task.id,
              task.title,
              task.category,
              task.priority,
              params.date,
              minutesToTime(startMin),
              minutesToTime(endMin),
              actualDuration,
              openSlot?.matchedPreferredTime ? 1 : 0,
              task.description,
              now,
              now,
              now
            );

          this.db
            .prepare(`
              INSERT INTO completion_history (
                id, session_id, task_id, task_title, category, date, duration_minutes, action, recorded_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, 'completed', ?)
            `)
            .run(
              `hist-${randomUUID()}`,
              sessionId,
              task.id,
              task.title,
              task.category,
              params.date,
              actualDuration,
              now
            );
        }
      } else {
        const completedSessions = taskSessions.filter((s) => s.status === 'completed');
        for (const s of completedSessions) {
          this.db
            .prepare(
              "UPDATE scheduled_sessions SET status = 'planned', completed_at = NULL, updated_at = ? WHERE id = ?"
            )
            .run(now, s.id);
          this.db
            .prepare(`
              INSERT INTO completion_history (
                id, session_id, task_id, task_title, category, date, duration_minutes, action, recorded_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, 'reopened', ?)
            `)
            .run(
              `hist-${randomUUID()}`,
              s.id,
              task.id,
              s.title,
              s.category,
              s.date,
              s.durationMinutes,
              now
            );
        }
      }

      this.db.prepare("UPDATE schedules SET updated_at = ? WHERE id = 'active'").run(now);
      this.refreshActiveUnscheduledReasons();
      return this.getSchedulePlan('active')!;
    });
  }

  listAvailability(): WeekdayAvailability[] {
    const rows = this.db
      .prepare('SELECT * FROM availability_settings ORDER BY weekday ASC')
      .all() as unknown as AvailabilityRow[];
    return rows.map(mapAvailabilityRow);
  }

  upsertAvailability(
    weekday: Weekday,
    patch: Partial<Omit<WeekdayAvailability, 'weekday' | 'updatedAt'>>
  ): WeekdayAvailability {
    const current = this.listAvailability().find((a) => a.weekday === weekday);
    if (!current) {
      throw new Error(`Invalid weekday: ${weekday}`);
    }

    const startTime = patch.startTime ?? current.startTime;
    const endTime = patch.endTime ?? current.endTime;
    if (timeToMinutes(endTime) <= timeToMinutes(startTime) && (patch.enabled ?? current.enabled)) {
      throw new Error('Available end time must be after start time.');
    }

    const dailyLimit =
      patch.dailyStudyLimitMinutes !== undefined
        ? Math.max(0, Math.round(patch.dailyStudyLimitMinutes))
        : current.dailyStudyLimitMinutes;
    const breakMinutes =
      patch.preferredBreakMinutes !== undefined
        ? Math.max(0, Math.round(patch.preferredBreakMinutes))
        : current.preferredBreakMinutes;
    const preferredPeriods = patch.preferredPeriods ?? current.preferredPeriods;
    const enabled = patch.enabled !== undefined ? patch.enabled : current.enabled;
    const now = new Date().toISOString();

    this.db
      .prepare(`
        UPDATE availability_settings SET
          enabled = ?,
          start_time = ?,
          end_time = ?,
          daily_study_limit_minutes = ?,
          preferred_break_minutes = ?,
          preferred_periods_json = ?,
          updated_at = ?
        WHERE weekday = ?
      `)
      .run(
        enabled ? 1 : 0,
        startTime,
        endTime,
        dailyLimit,
        breakMinutes,
        JSON.stringify(preferredPeriods),
        now,
        weekday
      );

    return this.listAvailability().find((a) => a.weekday === weekday)!;
  }

  listCommitments(): FixedCommitment[] {
    const rows = this.db
      .prepare("SELECT * FROM fixed_commitments ORDER BY COALESCE(date, ''), COALESCE(weekday, -1), start_time ASC")
      .all() as unknown as CommitmentRow[];
    return rows.map(mapCommitmentRow);
  }

  createCommitment(input: CreateFixedCommitmentInput): FixedCommitment {
    const title = input.title.trim();
    if (!title) {
      throw new Error('Commitment title is required.');
    }
    const startMin = timeToMinutes(input.startTime);
    const endMin = timeToMinutes(input.endTime);
    if (endMin <= startMin) {
      throw new Error('Commitment end time must be after start time.');
    }
    if (!input.date && (input.weekday === undefined || input.weekday === null)) {
      throw new Error('Either a specific date or a recurring weekday is required.');
    }

    const id = `commit-${randomUUID()}`;
    const now = new Date().toISOString();
    this.db
      .prepare(`
        INSERT INTO fixed_commitments (id, title, date, weekday, start_time, end_time, category, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        title,
        input.date ?? null,
        input.date ? null : (input.weekday ?? null),
        minutesToTime(startMin),
        minutesToTime(endMin),
        (input.category ?? 'Commitment').trim() || 'Commitment',
        now
      );

    const row = this.db
      .prepare('SELECT * FROM fixed_commitments WHERE id = ?')
      .get(id) as unknown as CommitmentRow;
    return mapCommitmentRow(row);
  }

  deleteCommitment(id: string): void {
    this.db.prepare('DELETE FROM fixed_commitments WHERE id = ?').run(id);
  }

  getSchedulePlan(scheduleId: string): SchedulePlan | null {
    const scheduleRow = this.db
      .prepare('SELECT * FROM schedules WHERE id = ?')
      .get(scheduleId) as unknown as ScheduleRow | undefined;
    if (!scheduleRow) return null;

    const sessionRows = this.db
      .prepare('SELECT * FROM scheduled_sessions WHERE schedule_id = ? ORDER BY date ASC, start_time ASC')
      .all(scheduleId) as unknown as SessionRow[];

    return {
      id: scheduleRow.id,
      name: scheduleRow.name,
      planningDate: scheduleRow.planning_date,
      mode: scheduleRow.mode,
      isSaved: Boolean(scheduleRow.is_saved),
      sessions: sessionRows.map(mapSessionRow),
      unscheduledTasks: JSON.parse(scheduleRow.unscheduled_json) as UnscheduledTaskReason[],
      createdAt: scheduleRow.created_at,
      updatedAt: scheduleRow.updated_at,
    };
  }

  listSavedSchedules(): SchedulePlan[] {
    const rows = this.db
      .prepare('SELECT * FROM schedules WHERE is_saved = 1 ORDER BY created_at DESC')
      .all() as unknown as ScheduleRow[];
    return rows.map((row) => this.getSchedulePlan(row.id)!);
  }

  generateActiveSchedule(params: {
    planningDate: string;
    mode: PlanningMode;
    preserveCompleted?: boolean;
  }): SchedulePlan {
    return this.inTransaction(() => {
      this.updatePreferences({ planningDate: params.planningDate, planningMode: params.mode });

      const tasks = this.listTasks();
      const availability = this.listAvailability();
      const commitments = this.listCommitments();
      const existingActive = this.getSchedulePlan('active');
      const preserveCompletedSessions =
        params.preserveCompleted !== false && existingActive
          ? existingActive.sessions.filter((s) => s.kind === 'study' && s.status === 'completed')
          : [];
      const preservedIds = new Set(preserveCompletedSessions.map((p) => p.id));

      const now = new Date().toISOString();
      const generated = generateSchedule({
        scheduleId: 'active',
        planningDate: params.planningDate,
        mode: params.mode,
        tasks,
        availability,
        commitments,
        preserveCompletedSessions,
        nowIso: now,
      });

      this.db
        .prepare(`
          UPDATE schedules SET
            planning_date = ?,
            mode = ?,
            unscheduled_json = ?,
            updated_at = ?
          WHERE id = 'active'
        `)
        .run(params.planningDate, params.mode, JSON.stringify(generated.unscheduledTasks), now);

      // Keep preserved completed session rows in place so completion_history.session_id stays linked
      // and completed sessions on other dates are never lost when regenerating a single day.
      if (params.preserveCompleted !== false) {
        this.db
          .prepare("DELETE FROM scheduled_sessions WHERE schedule_id = 'active' AND status != 'completed'")
          .run();
      } else {
        this.db.prepare("DELETE FROM scheduled_sessions WHERE schedule_id = 'active'").run();
      }

      const updatePartInfo = this.db.prepare(`
        UPDATE scheduled_sessions SET part_index = ?, total_parts = ?, updated_at = ? WHERE id = ?
      `);

      const insertSession = this.db.prepare(`
        INSERT INTO scheduled_sessions (
          id, schedule_id, task_id, kind, title, category, priority,
          date, start_time, end_time, duration_minutes, status,
          part_index, total_parts, matched_preferred_time, notes,
          completed_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const s of generated.sessions) {
        if (s.status === 'completed' && preservedIds.has(s.id)) {
          updatePartInfo.run(s.partIndex, s.totalParts, now, s.id);
          continue;
        }
        const sessionId = `${s.id}-${randomUUID().slice(0, 8)}`;
        insertSession.run(
          sessionId,
          'active',
          s.taskId,
          s.kind,
          s.title,
          s.category,
          s.priority,
          s.date,
          s.startTime,
          s.endTime,
          s.durationMinutes,
          s.status,
          s.partIndex,
          s.totalParts,
          s.matchedPreferredTime ? 1 : 0,
          s.notes,
          s.completedAt,
          s.createdAt,
          s.updatedAt
        );
      }

      return this.getSchedulePlan('active')!;
    });
  }

  updateSession(
    sessionId: string,
    patch: {
      date?: string;
      startTime?: string;
      endTime?: string;
      notes?: string;
      title?: string;
      status?: ScheduledSession['status'];
    }
  ): SchedulePlan {
    return this.inTransaction(() => {
      const row = this.db
        .prepare("SELECT * FROM scheduled_sessions WHERE id = ? AND schedule_id = 'active'")
        .get(sessionId) as unknown as SessionRow | undefined;
      if (!row) {
        throw new Error(`Session not found: ${sessionId}`);
      }

      const existing = mapSessionRow(row);
      const nextDate = patch.date ?? existing.date;
      const nextStartTime = patch.startTime ?? existing.startTime;
      const nextEndTime = patch.endTime ?? existing.endTime;
      const nextDuration = timeToMinutes(nextEndTime) - timeToMinutes(nextStartTime);

      if (nextDuration <= 0) {
        throw new Error('End time must be after start time.');
      }

      if (
        existing.kind === 'study' &&
        (patch.date !== undefined || patch.startTime !== undefined || patch.endTime !== undefined)
      ) {
        const active = this.getSchedulePlan('active')!;
        const validation = validateSessionSlot({
          date: nextDate,
          startTime: nextStartTime,
          endTime: nextEndTime,
          ignoreSessionId: sessionId,
          availability: this.listAvailability(),
          commitments: this.listCommitments(),
          existingSessions: active.sessions,
        });
        if (!validation.valid) {
          throw new Error(validation.reason ?? 'Invalid session time slot.');
        }
      }

      const now = new Date().toISOString();
      const nextStatus = patch.status ?? existing.status;
      const nextCompletedAt =
        nextStatus === 'completed'
          ? existing.completedAt ?? now
          : nextStatus === 'planned' || nextStatus === 'skipped'
            ? null
            : existing.completedAt;

      const normalizedStart = minutesToTime(timeToMinutes(nextStartTime));
      const normalizedEnd = minutesToTime(timeToMinutes(nextEndTime));

      this.db
        .prepare(`
          UPDATE scheduled_sessions SET
            date = ?,
            start_time = ?,
            end_time = ?,
            duration_minutes = ?,
            notes = ?,
            title = ?,
            status = ?,
            completed_at = ?,
            updated_at = ?
          WHERE id = ?
        `)
        .run(
          nextDate,
          normalizedStart,
          normalizedEnd,
          nextDuration,
          patch.notes ?? existing.notes,
          patch.title?.trim() || existing.title,
          nextStatus,
          nextCompletedAt,
          now,
          sessionId
        );

      // Remove any stale or orphaned break cards on that day after moving/resizing/skipping
      if (
        existing.kind === 'study' &&
        (patch.date !== undefined ||
          patch.startTime !== undefined ||
          patch.endTime !== undefined ||
          patch.status === 'skipped')
      ) {
        this.pruneOrphanedBreaks(existing.date);
        if (nextDate !== existing.date) {
          this.pruneOrphanedBreaks(nextDate);
        }
      }

      if (existing.kind === 'study' && patch.status && patch.status !== existing.status) {
        const action: CompletionHistoryEntry['action'] =
          patch.status === 'completed'
            ? 'completed'
            : patch.status === 'skipped'
              ? 'skipped'
              : 'reopened';
        this.db
          .prepare(`
            INSERT INTO completion_history (
              id, session_id, task_id, task_title, category, date, duration_minutes, action, recorded_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            `hist-${randomUUID()}`,
            sessionId,
            existing.taskId,
            patch.title?.trim() || existing.title,
            existing.category,
            nextDate,
            nextDuration,
            action,
            now
          );
        this.refreshActiveUnscheduledReasons(
          patch.status === 'skipped' ? (existing.taskId ?? undefined) : undefined,
          patch.status === 'skipped'
            ? 'Session was skipped — original task preserved and ready to reschedule.'
            : undefined
        );
      }

      this.db.prepare("UPDATE schedules SET updated_at = ? WHERE id = 'active'").run(now);
      return this.getSchedulePlan('active')!;
    });
  }

  deleteSession(sessionId: string): SchedulePlan {
    return this.inTransaction(() => {
      const row = this.db
        .prepare("SELECT * FROM scheduled_sessions WHERE id = ? AND schedule_id = 'active'")
        .get(sessionId) as unknown as SessionRow | undefined;
      if (!row) {
        throw new Error(`Session not found: ${sessionId}`);
      }
      this.db.prepare('DELETE FROM scheduled_sessions WHERE id = ?').run(sessionId);
      if (row.kind === 'study') {
        this.pruneOrphanedBreaks(row.date);
      }
      this.refreshActiveUnscheduledReasons(row.task_id ?? undefined);
      return this.getSchedulePlan('active')!;
    });
  }

  rescheduleTaskOrSession(params: {
    taskId: string;
    sessionId?: string;
    date?: string;
    startTime?: string;
  }): SchedulePlan {
    return this.inTransaction(() => {
      const task = this.getTaskById(params.taskId);
      if (!task) {
        throw new Error(`Task not found: ${params.taskId}`);
      }
      const active = this.getSchedulePlan('active')!;
      const availability = this.listAvailability();
      const commitments = this.listCommitments();

      const targetSession = params.sessionId
        ? active.sessions.find((s) => s.id === params.sessionId)
        : undefined;

      const scheduledForTask = active.sessions
        .filter(
          (s) =>
            s.kind === 'study' &&
            s.taskId === task.id &&
            s.id !== params.sessionId &&
            s.status !== 'skipped'
        )
        .reduce((acc, s) => acc + s.durationMinutes, 0);

      const duration = targetSession
        ? targetSession.durationMinutes
        : Math.max(15, task.estimatedMinutes - scheduledForTask);

      let targetDate = params.date;
      let targetStart = params.startTime;
      let targetEnd = targetStart ? minutesToTime(timeToMinutes(targetStart) + duration) : undefined;
      let matchedPref = true;

      if (targetDate && targetStart && targetEnd) {
        const validation = validateSessionSlot({
          date: targetDate,
          startTime: targetStart,
          endTime: targetEnd,
          ignoreSessionId: params.sessionId,
          availability,
          commitments,
          existingSessions: active.sessions,
        });
        if (!validation.valid) {
          throw new Error(validation.reason ?? 'Target slot is unavailable.');
        }
      } else {
        const otherSessions = active.sessions.filter((s) => s.id !== params.sessionId);
        const found = findNextOpenSlotForTask({
          task,
          startDate: params.date ?? active.planningDate,
          availability,
          commitments,
          existingSessions: otherSessions,
          durationMinutes: duration,
        });
        if (!found) {
          throw new Error(
            `No open time slot found before ${task.deadline ?? 'the next 14 days'} for "${task.title}" (${duration}m).`
          );
        }
        targetDate = found.date;
        targetStart = found.startTime;
        targetEnd = found.endTime;
        matchedPref = found.matchedPreferredTime;
      }

      const now = new Date().toISOString();
      if (targetSession) {
        this.db
          .prepare(`
            UPDATE scheduled_sessions SET
              date = ?,
              start_time = ?,
              end_time = ?,
              duration_minutes = ?,
              status = 'planned',
              matched_preferred_time = ?,
              completed_at = NULL,
              updated_at = ?
            WHERE id = ?
          `)
          .run(targetDate, targetStart, targetEnd, duration, matchedPref ? 1 : 0, now, targetSession.id);
      } else {
        const newId = `sess-${task.id}-${targetDate}-${randomUUID().slice(0, 8)}`;
        this.db
          .prepare(`
            INSERT INTO scheduled_sessions (
              id, schedule_id, task_id, kind, title, category, priority,
              date, start_time, end_time, duration_minutes, status,
              part_index, total_parts, matched_preferred_time, notes,
              completed_at, created_at, updated_at
            ) VALUES (?, 'active', ?, 'study', ?, ?, ?, ?, ?, ?, ?, 'planned', NULL, NULL, ?, ?, NULL, ?, ?)
          `)
          .run(
            newId,
            task.id,
            task.title,
            task.category,
            task.priority,
            targetDate,
            targetStart,
            targetEnd,
            duration,
            matchedPref ? 1 : 0,
            task.description,
            now,
            now
          );
      }

      // Remove stale break blocks overlapping the newly placed/rescheduled slot
      if (targetDate && targetStart && targetEnd) {
        this.pruneOrphanedBreaks(targetDate);
      }
      if (targetSession && targetDate && targetSession.date !== targetDate) {
        this.pruneOrphanedBreaks(targetSession.date);
      }

      this.refreshActiveUnscheduledReasons();
      return this.getSchedulePlan('active')!;
    });
  }

  private pruneOrphanedBreaks(date: string): void {
    const daySessions = this.db
      .prepare("SELECT * FROM scheduled_sessions WHERE schedule_id = 'active' AND date = ? ORDER BY start_time ASC")
      .all(date) as unknown as SessionRow[];
    const studies = daySessions.filter((s) => s.kind === 'study' && s.status !== 'skipped');
    const breaks = daySessions.filter((s) => s.kind === 'break');

    for (const brk of breaks) {
      const bStart = timeToMinutes(brk.start_time);
      const bEnd = timeToMinutes(brk.end_time);
      const hasStudyBefore = studies.some((s) => timeToMinutes(s.end_time) <= bStart);
      const hasStudyAfter = studies.some((s) => timeToMinutes(s.start_time) >= bEnd);
      const overlapsStudy = studies.some(
        (s) => timeToMinutes(s.start_time) < bEnd && timeToMinutes(s.end_time) > bStart
      );
      if (overlapsStudy || !hasStudyBefore || !hasStudyAfter) {
        this.db.prepare('DELETE FROM scheduled_sessions WHERE id = ?').run(brk.id);
      }
    }
  }

  private refreshActiveUnscheduledReasons(
    recentlyAffectedTaskId?: string,
    customReasonMessage?: string
  ): void {
    const active = this.getSchedulePlan('active');
    if (!active) return;

    const tasks = this.listTasks();
    const scheduledMinutesByTask = new Map<string, number>();
    for (const s of active.sessions) {
      if (s.kind === 'study' && s.taskId && s.status !== 'skipped') {
        scheduledMinutesByTask.set(
          s.taskId,
          (scheduledMinutesByTask.get(s.taskId) ?? 0) + s.durationMinutes
        );
      }
    }

    const existingReasonsByTask = new Map<string, UnscheduledTaskReason>();
    for (const r of active.unscheduledTasks) {
      existingReasonsByTask.set(r.taskId, r);
    }

    const updatedUnscheduled: UnscheduledTaskReason[] = [];
    for (const task of tasks) {
      const scheduled = scheduledMinutesByTask.get(task.id) ?? 0;
      const unscheduled = Math.max(0, task.estimatedMinutes - scheduled);
      if (unscheduled <= 0) continue;

      const prev = existingReasonsByTask.get(task.id);
      const isAffected = task.id === recentlyAffectedTaskId;
      updatedUnscheduled.push({
        taskId: task.id,
        title: task.title,
        category: task.category,
        priority: task.priority,
        deadline: task.deadline,
        estimatedMinutes: task.estimatedMinutes,
        scheduledMinutes: scheduled,
        unscheduledMinutes: unscheduled,
        allowSplit: task.allowSplit,
        reasonCode: prev?.reasonCode ?? 'INSUFFICIENT_AVAILABLE_TIME',
        reasonMessage: isAffected
          ? customReasonMessage ?? 'Session removed from timetable — original task preserved and ready to add back.'
          : prev?.reasonMessage ?? 'Not currently placed in the active timetable.',
      });
    }

    const now = new Date().toISOString();
    this.db
      .prepare("UPDATE schedules SET unscheduled_json = ?, updated_at = ? WHERE id = 'active'")
      .run(JSON.stringify(updatedUnscheduled), now);
  }

  saveScheduleSnapshot(name?: string): SchedulePlan {
    return this.inTransaction(() => {
      const active = this.getSchedulePlan('active')!;
      const now = new Date().toISOString();
      const snapshotId = `saved-${randomUUID()}`;
      const label =
        name?.trim() ||
        `${active.mode === 'weekly' ? 'Weekly' : 'Daily'} Plan (${active.planningDate})`;

      this.db
        .prepare(`
          INSERT INTO schedules (id, name, planning_date, mode, is_saved, unscheduled_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, 1, ?, ?, ?)
        `)
        .run(
          snapshotId,
          label,
          active.planningDate,
          active.mode,
          JSON.stringify(active.unscheduledTasks),
          now,
          now
        );

      const insertSession = this.db.prepare(`
        INSERT INTO scheduled_sessions (
          id, schedule_id, task_id, kind, title, category, priority,
          date, start_time, end_time, duration_minutes, status,
          part_index, total_parts, matched_preferred_time, notes,
          completed_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const s of active.sessions) {
        insertSession.run(
          `snap-${randomUUID()}`,
          snapshotId,
          s.taskId,
          s.kind,
          s.title,
          s.category,
          s.priority,
          s.date,
          s.startTime,
          s.endTime,
          s.durationMinutes,
          s.status,
          s.partIndex,
          s.totalParts,
          s.matchedPreferredTime ? 1 : 0,
          s.notes,
          s.completedAt,
          now,
          now
        );
      }

      return this.getSchedulePlan(snapshotId)!;
    });
  }

  loadSavedSchedule(savedScheduleId: string): SchedulePlan {
    return this.inTransaction(() => {
      const saved = this.getSchedulePlan(savedScheduleId);
      if (!saved || !saved.isSaved) {
        throw new Error(`Saved schedule not found: ${savedScheduleId}`);
      }

      const now = new Date().toISOString();
      this.updatePreferences({ planningDate: saved.planningDate, planningMode: saved.mode });

      this.db
        .prepare(`
          UPDATE schedules SET
            planning_date = ?,
            mode = ?,
            unscheduled_json = ?,
            updated_at = ?
          WHERE id = 'active'
        `)
        .run(saved.planningDate, saved.mode, JSON.stringify(saved.unscheduledTasks), now);

      this.db.prepare("DELETE FROM scheduled_sessions WHERE schedule_id = 'active'").run();

      const insertSession = this.db.prepare(`
        INSERT INTO scheduled_sessions (
          id, schedule_id, task_id, kind, title, category, priority,
          date, start_time, end_time, duration_minutes, status,
          part_index, total_parts, matched_preferred_time, notes,
          completed_at, created_at, updated_at
        ) VALUES (?, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const s of saved.sessions) {
        const taskExists = s.taskId ? this.getTaskById(s.taskId) !== null : false;
        insertSession.run(
          `sess-${randomUUID()}`,
          taskExists ? s.taskId : null,
          s.kind,
          s.title,
          s.category,
          s.priority,
          s.date,
          s.startTime,
          s.endTime,
          s.durationMinutes,
          s.status,
          s.partIndex,
          s.totalParts,
          s.matchedPreferredTime ? 1 : 0,
          s.notes,
          s.completedAt,
          now,
          now
        );
      }

      return this.getSchedulePlan('active')!;
    });
  }

  deleteSavedSchedule(savedScheduleId: string): void {
    this.db.prepare('DELETE FROM schedules WHERE id = ? AND is_saved = 1').run(savedScheduleId);
  }

  listCompletionHistory(limit = 50): CompletionHistoryEntry[] {
    const rows = this.db
      .prepare('SELECT * FROM completion_history ORDER BY recorded_at DESC LIMIT ?')
      .all(limit) as unknown as CompletionHistoryRow[];
    return rows.map(mapHistoryRow);
  }

  close(): void {
    this.db.close();
  }
}
