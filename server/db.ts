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
  CreateCustomSlotInput,
  CreateDreamInput,
  CreateDreamMilestoneInput,
  CreateFixedCommitmentInput,
  CreateStudyTaskInput,
  CustomSlot,
  Dream,
  DreamHistoryAction,
  DreamHistoryEntry,
  DreamMilestone,
  DreamStatus,
  FixedCommitment,
  PlannerBootstrapState,
  PlanningMode,
  Priority,
  SchedulePlan,
  ScheduledSession,
  StudyPeriod,
  StudyTask,
  TaskStatus,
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
  slot_id: string | null;
  scheduled_date: string | null;
  status: TaskStatus;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface CustomSlotRow {
  id: string;
  date: string;
  name: string;
  start_time: string;
  end_time: string;
  category: string;
  notes: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface DreamRow {
  id: string;
  title: string;
  description: string;
  motivation: string;
  target_date: string | null;
  category: string;
  cover_preset: string;
  cover_image_url: string | null;
  progress_percentage: number;
  notes: string;
  status: DreamStatus;
  achieved_at: string | null;
  created_at: string;
  updated_at: string;
}

interface DreamMilestoneRow {
  id: string;
  dream_id: string;
  title: string;
  description: string;
  target_date: string | null;
  completed: number;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
}

interface DreamHistoryRow {
  id: string;
  dream_id: string;
  milestone_id: string | null;
  action: DreamHistoryAction;
  summary: string;
  recorded_at: string;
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
    slotId: row.slot_id ?? null,
    scheduledDate: row.scheduled_date ?? null,
    status: row.status === 'completed' ? 'completed' : 'pending',
    completedAt: row.completed_at ?? null,
    sortOrder: Number.isFinite(row.sort_order) ? row.sort_order : 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSlotRow(row: CustomSlotRow): CustomSlot {
  return {
    id: row.id,
    date: row.date,
    name: row.name,
    startTime: row.start_time,
    endTime: row.end_time,
    category: row.category,
    notes: row.notes,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMilestoneRow(row: DreamMilestoneRow): DreamMilestone {
  return {
    id: row.id,
    dreamId: row.dream_id,
    title: row.title,
    description: row.description ?? '',
    targetDate: row.target_date ?? null,
    completed: Boolean(row.completed),
    completedAt: row.completed_at ?? null,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  };
}

function mapDreamHistoryRow(row: DreamHistoryRow): DreamHistoryEntry {
  return {
    id: row.id,
    dreamId: row.dream_id,
    milestoneId: row.milestone_id ?? null,
    action: row.action,
    summary: row.summary,
    recordedAt: row.recorded_at,
  };
}

function mapDreamRow(
  row: DreamRow,
  milestones: DreamMilestone[],
  history: DreamHistoryEntry[]
): Dream {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    motivation: row.motivation ?? '',
    targetDate: row.target_date,
    category: row.category,
    coverPreset: row.cover_preset,
    coverImageUrl: row.cover_image_url,
    progressPercentage: Math.max(0, Math.min(100, row.progress_percentage)),
    notes: row.notes,
    status: row.status === 'achieved' ? 'achieved' : 'active',
    achievedAt: row.achieved_at ?? null,
    milestones,
    history,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function sanitizeCoverImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    if (trimmed.length > 2_200_000) {
      throw new Error('Cover image is too large. Please upload an image under 1.5 MB.');
    }
    return trimmed;
  }
  throw new Error('Cover image must be a valid http(s) URL or PNG/JPEG/WebP/GIF image upload.');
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

      CREATE TABLE IF NOT EXISTS custom_slots (
        id TEXT PRIMARY KEY,
        date TEXT NOT NULL,
        name TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'General',
        notes TEXT NOT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dreams (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        target_date TEXT,
        category TEXT NOT NULL DEFAULT 'Personal Growth',
        cover_preset TEXT NOT NULL DEFAULT 'emerald-horizon',
        cover_image_url TEXT,
        progress_percentage INTEGER NOT NULL DEFAULT 0 CHECK(progress_percentage BETWEEN 0 AND 100),
        notes TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','achieved')),
        achieved_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dream_milestones (
        id TEXT PRIMARY KEY,
        dream_id TEXT NOT NULL REFERENCES dreams(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        completed INTEGER NOT NULL DEFAULT 0,
        completed_at TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dream_history (
        id TEXT PRIMARY KEY,
        dream_id TEXT NOT NULL REFERENCES dreams(id) ON DELETE CASCADE,
        milestone_id TEXT,
        action TEXT NOT NULL CHECK(action IN ('dream_created','milestone_completed','milestone_reopened','dream_achieved','dream_reopened')),
        summary TEXT NOT NULL,
        recorded_at TEXT NOT NULL
      );
    `);

    // Additive column upgrades on dreams & dream_milestones (preserves all existing user records)
    const dreamCols = new Set(
      (
        this.db.prepare('PRAGMA table_info(dreams)').all() as unknown as Array<{ name: string }>
      ).map((c) => c.name)
    );
    if (!dreamCols.has('motivation')) {
      this.db.exec("ALTER TABLE dreams ADD COLUMN motivation TEXT NOT NULL DEFAULT '';");
    }

    const msCols = new Set(
      (
        this.db.prepare('PRAGMA table_info(dream_milestones)').all() as unknown as Array<{ name: string }>
      ).map((c) => c.name)
    );
    if (!msCols.has('description')) {
      this.db.exec("ALTER TABLE dream_milestones ADD COLUMN description TEXT NOT NULL DEFAULT '';");
    }
    if (!msCols.has('target_date')) {
      this.db.exec('ALTER TABLE dream_milestones ADD COLUMN target_date TEXT;');
    }

    const histCountRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM dream_history')
      .get() as { cnt: number };
    if (histCountRow.cnt === 0) {
      const existingDreams = this.db.prepare('SELECT id, title, status, achieved_at, created_at FROM dreams').all() as unknown as Array<{
        id: string;
        title: string;
        status: DreamStatus;
        achieved_at: string | null;
        created_at: string;
      }>;
      const insHist = this.db.prepare(
        'INSERT INTO dream_history (id, dream_id, milestone_id, action, summary, recorded_at) VALUES (?, ?, ?, ?, ?, ?)'
      );
      for (const d of existingDreams) {
        insHist.run(`dhist-${randomUUID()}`, d.id, null, 'dream_created', `Created dream "${d.title}"`, d.created_at);
        if (d.status === 'achieved' && d.achieved_at) {
          insHist.run(`dhist-${randomUUID()}`, d.id, null, 'dream_achieved', `Achieved dream "${d.title}"`, d.achieved_at);
        }
      }
      const existingDoneMilestones = this.db
        .prepare('SELECT id, dream_id, title, completed_at FROM dream_milestones WHERE completed = 1 AND completed_at IS NOT NULL')
        .all() as unknown as Array<{ id: string; dream_id: string; title: string; completed_at: string }>;
      for (const ms of existingDoneMilestones) {
        insHist.run(`dhist-${randomUUID()}`, ms.dream_id, ms.id, 'milestone_completed', `Completed milestone "${ms.title}"`, ms.completed_at);
      }
    }

    // Additive column upgrades on existing tasks table (preserves all records)
    const taskColumns = new Set(
      (
        this.db.prepare('PRAGMA table_info(tasks)').all() as unknown as Array<{ name: string }>
      ).map((c) => c.name)
    );
    if (!taskColumns.has('slot_id')) {
      this.db.exec('ALTER TABLE tasks ADD COLUMN slot_id TEXT REFERENCES custom_slots(id) ON DELETE SET NULL;');
    }
    if (!taskColumns.has('status')) {
      this.db.exec("ALTER TABLE tasks ADD COLUMN status TEXT NOT NULL DEFAULT 'pending';");
    }
    if (!taskColumns.has('completed_at')) {
      this.db.exec('ALTER TABLE tasks ADD COLUMN completed_at TEXT;');
    }
    if (!taskColumns.has('sort_order')) {
      this.db.exec('ALTER TABLE tasks ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;');
    }
    if (!taskColumns.has('scheduled_date')) {
      this.db.exec('ALTER TABLE tasks ADD COLUMN scheduled_date TEXT;');
      this.db.exec(`
        UPDATE tasks
        SET scheduled_date = (
          SELECT custom_slots.date FROM custom_slots WHERE custom_slots.id = tasks.slot_id
        )
        WHERE slot_id IS NOT NULL AND scheduled_date IS NULL;
      `);
    }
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
      slots: this.listSlots(),
      dreams: this.listDreams(),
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
      .prepare('SELECT * FROM tasks ORDER BY sort_order ASC, created_at ASC')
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
    const rawDuration = input.estimatedMinutes !== undefined ? Number(input.estimatedMinutes) : 30;
    const estimatedMinutes = Math.round(rawDuration);
    if (!Number.isFinite(estimatedMinutes) || estimatedMinutes <= 0) {
      throw new Error('Estimated duration must be greater than 0 minutes.');
    }
    if (input.fixedStartTime) {
      timeToMinutes(input.fixedStartTime);
    }
    let resolvedSlot: CustomSlot | null = null;
    if (input.slotId) {
      resolvedSlot = this.getSlotById(input.slotId);
      if (!resolvedSlot) {
        throw new Error(`Time slot not found: ${input.slotId}`);
      }
    }
    const rawScheduledDate = input.scheduledDate ? input.scheduledDate.trim() : null;
    if (rawScheduledDate && !/^\d{4}-\d{2}-\d{2}$/.test(rawScheduledDate)) {
      throw new Error('A valid scheduled date (YYYY-MM-DD) is required.');
    }
    const scheduledDate = resolvedSlot ? resolvedSlot.date : rawScheduledDate;

    const now = new Date().toISOString();
    const id = `task-${randomUUID()}`;
    const status: TaskStatus = input.status === 'completed' ? 'completed' : 'pending';
    const maxOrderRow = this.db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) as max_ord FROM tasks WHERE COALESCE(slot_id, \'\') = ?')
      .get(input.slotId ?? '') as { max_ord: number };
    const sortOrder = input.sortOrder ?? maxOrderRow.max_ord + 1;

    this.db
      .prepare(`
        INSERT INTO tasks (
          id, title, description, category, estimated_minutes, priority, deadline,
          preferred_time, difficulty, fixed_start_time, fixed_date,
          allow_split, break_duration_minutes, slot_id, scheduled_date, status, completed_at, sort_order,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
        input.slotId ?? null,
        scheduledDate,
        status,
        status === 'completed' ? now : null,
        sortOrder,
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

    let slotId = patch.slotId !== undefined ? (patch.slotId || null) : existing.slotId;
    let slotRecord: CustomSlot | null = null;
    if (slotId) {
      slotRecord = this.getSlotById(slotId);
      if (!slotRecord) {
        throw new Error(`Time slot not found: ${slotId}`);
      }
    }

    let scheduledDate = existing.scheduledDate;
    if (patch.scheduledDate !== undefined) {
      const cleaned = patch.scheduledDate ? patch.scheduledDate.trim() : null;
      if (cleaned && !/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
        throw new Error('A valid scheduled date (YYYY-MM-DD) is required.');
      }
      scheduledDate = cleaned;
      if (
        slotRecord &&
        patch.slotId === undefined &&
        scheduledDate !== slotRecord.date
      ) {
        // User changed the scheduled day away from the current slot's date: unassign cleanly
        slotId = null;
        slotRecord = null;
      }
    }

    if (slotRecord && patch.slotId !== undefined) {
      // Moving into a slot keeps scheduledDate synced to that slot's date
      scheduledDate = slotRecord.date;
    }

    const now = new Date().toISOString();
    const nextStatus: TaskStatus = patch.status ?? existing.status;
    const completedAt =
      nextStatus === 'completed'
        ? existing.completedAt ?? now
        : null;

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
          slot_id = ?,
          scheduled_date = ?,
          status = ?,
          completed_at = ?,
          sort_order = ?,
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
        slotId,
        scheduledDate,
        nextStatus,
        completedAt,
        patch.sortOrder !== undefined ? patch.sortOrder : existing.sortOrder,
        now,
        id
      );

    // Keep linked session title/category/priority aligned if present
    this.db
      .prepare(
        "UPDATE scheduled_sessions SET title = ?, category = ?, priority = ?, updated_at = ? WHERE schedule_id = 'active' AND task_id = ? AND kind = 'study'"
      )
      .run(
        title,
        patch.category !== undefined ? patch.category.trim() || 'General' : existing.category,
        patch.priority ?? existing.priority,
        now,
        id
      );

    this.refreshActiveUnscheduledReasons();
    return this.getTaskById(id)!;
  }

  moveTaskToSlot(
    taskId: string,
    params: { slotId: string | null; scheduledDate?: string | null; sortOrder?: number }
  ): StudyTask {
    const existing = this.getTaskById(taskId);
    if (!existing) {
      throw new Error(`Task not found: ${taskId}`);
    }
    const nextSlotId = params.slotId || null;
    let targetSlot: CustomSlot | null = null;
    if (nextSlotId) {
      targetSlot = this.getSlotById(nextSlotId);
      if (!targetSlot) {
        throw new Error(`Time slot not found: ${nextSlotId}`);
      }
    }
    let nextScheduledDate = existing.scheduledDate;
    if (targetSlot) {
      nextScheduledDate = targetSlot.date;
    } else if (params.scheduledDate !== undefined) {
      const cleaned = params.scheduledDate ? params.scheduledDate.trim() : null;
      if (cleaned && !/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
        throw new Error('A valid scheduled date (YYYY-MM-DD) is required.');
      }
      nextScheduledDate = cleaned;
    }
    const maxOrderRow = this.db
      .prepare("SELECT COALESCE(MAX(sort_order), -1) as max_ord FROM tasks WHERE COALESCE(slot_id, '') = ?")
      .get(nextSlotId ?? '') as { max_ord: number };
    const nextOrder = params.sortOrder ?? maxOrderRow.max_ord + 1;
    const now = new Date().toISOString();
    this.db
      .prepare(
        'UPDATE tasks SET slot_id = ?, scheduled_date = ?, sort_order = ?, updated_at = ? WHERE id = ?'
      )
      .run(nextSlotId, nextScheduledDate, nextOrder, now, taskId);
    return this.getTaskById(taskId)!;
  }

  deleteTask(id: string): void {
    this.inTransaction(() => {
      const affectedDates = this.db
        .prepare("SELECT DISTINCT date FROM scheduled_sessions WHERE schedule_id = 'active' AND task_id = ?")
        .all(id) as unknown as Array<{ date: string }>;
      // Remove ALL active timetable session references so zero ghost entries remain
      this.db
        .prepare("DELETE FROM scheduled_sessions WHERE schedule_id = 'active' AND task_id = ?")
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

      // Always update the canonical task record status & completed_at
      this.db
        .prepare('UPDATE tasks SET status = ?, completed_at = ?, updated_at = ? WHERE id = ?')
        .run(params.completed ? 'completed' : 'pending', params.completed ? now : null, now, task.id);

      const slotDate = task.slotId ? this.getSlotById(task.slotId)?.date ?? params.date : params.date;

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
          // Task was unscheduled in legacy sessions — log completion history and keep stats exact
          const openSlot = findNextOpenSlotForTask({
            task: { ...task, deadline: null },
            startDate: slotDate,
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
          const sessionId = `sess-${task.id}-${slotDate}-${randomUUID().slice(0, 8)}`;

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
              slotDate,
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
              slotDate,
              actualDuration,
              now
            );
        }
      } else {
        const completedSessions = taskSessions.filter((s) => s.status === 'completed');
        if (completedSessions.length > 0) {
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
        } else if (task.status === 'completed') {
          this.db
            .prepare(`
              INSERT INTO completion_history (
                id, session_id, task_id, task_title, category, date, duration_minutes, action, recorded_at
              ) VALUES (?, NULL, ?, ?, ?, ?, ?, 'reopened', ?)
            `)
            .run(
              `hist-${randomUUID()}`,
              task.id,
              task.title,
              task.category,
              slotDate,
              task.estimatedMinutes,
              now
            );
        }
      }

      this.db.prepare("UPDATE schedules SET updated_at = ? WHERE id = 'active'").run(now);
      this.refreshActiveUnscheduledReasons();
      return this.getSchedulePlan('active')!;
    });
  }

  // -------------------------------------------------------------------------
  // Flexible Custom Time Slots (Personal Productivity Timetable)
  // -------------------------------------------------------------------------

  listSlots(date?: string): CustomSlot[] {
    const rows = date
      ? (this.db
          .prepare('SELECT * FROM custom_slots WHERE date = ? ORDER BY sort_order ASC, start_time ASC')
          .all(date) as unknown as CustomSlotRow[])
      : (this.db
          .prepare('SELECT * FROM custom_slots ORDER BY date ASC, sort_order ASC, start_time ASC')
          .all() as unknown as CustomSlotRow[]);
    return rows.map(mapSlotRow);
  }

  getSlotById(id: string): CustomSlot | null {
    const row = this.db
      .prepare('SELECT * FROM custom_slots WHERE id = ?')
      .get(id) as unknown as CustomSlotRow | undefined;
    return row ? mapSlotRow(row) : null;
  }

  private assertSlotHasNoOverlap(
    date: string,
    startTime: string,
    endTime: string,
    ignoreSlotId?: string
  ): void {
    const startMin = timeToMinutes(startTime);
    const endMin = timeToMinutes(endTime);
    if (endMin <= startMin) {
      throw new Error('End time must be after start time.');
    }
    const existing = this.listSlots(date).filter((s) => s.id !== ignoreSlotId);
    for (const slot of existing) {
      const sStart = timeToMinutes(slot.startTime);
      const sEnd = timeToMinutes(slot.endTime);
      if (startMin < sEnd && endMin > sStart) {
        throw new Error(
          `Overlaps existing slot "${slot.name}" (${slot.startTime}–${slot.endTime}).`
        );
      }
    }
  }

  createSlot(input: CreateCustomSlotInput): CustomSlot {
    const name = input.name.trim();
    if (!name) {
      throw new Error('Slot name is required.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      throw new Error('A valid date (YYYY-MM-DD) is required.');
    }
    const startMin = timeToMinutes(input.startTime);
    const endMin = timeToMinutes(input.endTime);
    const startNorm = minutesToTime(startMin);
    const endNorm = minutesToTime(endMin);
    this.assertSlotHasNoOverlap(input.date, startNorm, endNorm);

    return this.inTransaction(() => {
      const id = `slot-${randomUUID()}`;
      const now = new Date().toISOString();
      const existingOnDay = this.listSlots(input.date);

      // Insert in chronological sort position while respecting existing relative order
      let insertIndex = existingOnDay.findIndex((s) => timeToMinutes(s.startTime) > startMin);
      if (insertIndex === -1) insertIndex = existingOnDay.length;

      this.db
        .prepare(`
          INSERT INTO custom_slots (id, date, name, start_time, end_time, category, notes, sort_order, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          id,
          input.date,
          name,
          startNorm,
          endNorm,
          (input.category ?? 'General').trim() || 'General',
          (input.notes ?? '').trim(),
          insertIndex,
          now,
          now
        );

      // Normalize sort_order cleanly across the day
      const reordered = [...existingOnDay];
      reordered.splice(insertIndex, 0, this.getSlotById(id)!);
      const upd = this.db.prepare('UPDATE custom_slots SET sort_order = ? WHERE id = ?');
      reordered.forEach((slot, idx) => upd.run(idx, slot.id));

      return this.getSlotById(id)!;
    });
  }

  updateSlot(id: string, patch: Partial<CreateCustomSlotInput>): CustomSlot {
    const existing = this.getSlotById(id);
    if (!existing) {
      throw new Error(`Time slot not found: ${id}`);
    }
    const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
    if (!nextName) {
      throw new Error('Slot name cannot be empty.');
    }
    const nextDate = patch.date ?? existing.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
      throw new Error('A valid date (YYYY-MM-DD) is required.');
    }
    const nextStart = minutesToTime(timeToMinutes(patch.startTime ?? existing.startTime));
    const nextEnd = minutesToTime(timeToMinutes(patch.endTime ?? existing.endTime));
    this.assertSlotHasNoOverlap(nextDate, nextStart, nextEnd, id);

    const now = new Date().toISOString();
    return this.inTransaction(() => {
      this.db
        .prepare(`
          UPDATE custom_slots SET
            date = ?, name = ?, start_time = ?, end_time = ?, category = ?, notes = ?, updated_at = ?
          WHERE id = ?
        `)
        .run(
          nextDate,
          nextName,
          nextStart,
          nextEnd,
          patch.category !== undefined ? patch.category.trim() || 'General' : existing.category,
          patch.notes !== undefined ? patch.notes.trim() : existing.notes,
          now,
          id
        );

      // Keep tasks' scheduled_date synced when a slot moves to another day
      if (nextDate !== existing.date) {
        this.db
          .prepare('UPDATE tasks SET scheduled_date = ?, updated_at = ? WHERE slot_id = ?')
          .run(nextDate, now, id);
      }

      // Maintain chronological sort_order whenever date or time bounds change
      if (
        nextDate !== existing.date ||
        nextStart !== existing.startTime ||
        nextEnd !== existing.endTime
      ) {
        const datesToNormalize = new Set([existing.date, nextDate]);
        const updOrder = this.db.prepare('UPDATE custom_slots SET sort_order = ? WHERE id = ?');
        for (const d of datesToNormalize) {
          const sorted = this.listSlots(d).sort((a, b) => {
            const startDiff = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
            return startDiff !== 0
              ? startDiff
              : timeToMinutes(a.endTime) - timeToMinutes(b.endTime);
          });
          sorted.forEach((slot, idx) => updOrder.run(idx, slot.id));
        }
      }

      return this.getSlotById(id)!;
    });
  }

  moveSlot(id: string, direction: 'up' | 'down'): void {
    this.inTransaction(() => {
      const target = this.getSlotById(id);
      if (!target) {
        throw new Error(`Time slot not found: ${id}`);
      }
      const daySlots = this.listSlots(target.date);
      const idx = daySlots.findIndex((s) => s.id === id);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx === -1 || swapIdx < 0 || swapIdx >= daySlots.length) {
        return;
      }
      const copy = [...daySlots];
      [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
      const now = new Date().toISOString();
      const upd = this.db.prepare('UPDATE custom_slots SET sort_order = ?, updated_at = ? WHERE id = ?');
      copy.forEach((slot, i) => upd.run(i, now, slot.id));
    });
  }

  deleteSlot(id: string, taskAction: 'unassign' | 'delete' = 'unassign'): void {
    this.inTransaction(() => {
      const existing = this.getSlotById(id);
      if (!existing) {
        throw new Error(`Time slot not found: ${id}`);
      }
      if (taskAction === 'delete') {
        const assigned = this.db
          .prepare('SELECT id FROM tasks WHERE slot_id = ?')
          .all(id) as unknown as Array<{ id: string }>;
        for (const t of assigned) {
          this.db
            .prepare("DELETE FROM scheduled_sessions WHERE schedule_id = 'active' AND task_id = ?")
            .run(t.id);
          this.db.prepare('DELETE FROM tasks WHERE id = ?').run(t.id);
        }
      } else {
        this.db.prepare('UPDATE tasks SET slot_id = NULL WHERE slot_id = ?').run(id);
      }
      this.db.prepare('DELETE FROM custom_slots WHERE id = ?').run(id);
      this.refreshActiveUnscheduledReasons();
    });
  }

  // -------------------------------------------------------------------------
  // Dream Corner (Personal Vision & Achievement Space)
  // -------------------------------------------------------------------------

  listDreams(): Dream[] {
    const dreamRows = this.db
      .prepare('SELECT * FROM dreams ORDER BY CASE status WHEN \'active\' THEN 0 ELSE 1 END, updated_at DESC, created_at DESC')
      .all() as unknown as DreamRow[];
    const milestoneRows = this.db
      .prepare('SELECT * FROM dream_milestones ORDER BY sort_order ASC, created_at ASC')
      .all() as unknown as DreamMilestoneRow[];
    const historyRows = this.db
      .prepare('SELECT * FROM dream_history ORDER BY recorded_at DESC')
      .all() as unknown as DreamHistoryRow[];

    const byDream = new Map<string, DreamMilestone[]>();
    for (const row of milestoneRows) {
      const mapped = mapMilestoneRow(row);
      const list = byDream.get(row.dream_id) ?? [];
      list.push(mapped);
      byDream.set(row.dream_id, list);
    }

    const histByDream = new Map<string, DreamHistoryEntry[]>();
    for (const row of historyRows) {
      const mapped = mapDreamHistoryRow(row);
      const list = histByDream.get(row.dream_id) ?? [];
      list.push(mapped);
      histByDream.set(row.dream_id, list);
    }

    return dreamRows.map((d) =>
      mapDreamRow(d, byDream.get(d.id) ?? [], histByDream.get(d.id) ?? [])
    );
  }

  getDreamById(id: string): Dream | null {
    const row = this.db
      .prepare('SELECT * FROM dreams WHERE id = ?')
      .get(id) as unknown as DreamRow | undefined;
    if (!row) return null;
    const milestones = (
      this.db
        .prepare('SELECT * FROM dream_milestones WHERE dream_id = ? ORDER BY sort_order ASC, created_at ASC')
        .all(id) as unknown as DreamMilestoneRow[]
    ).map(mapMilestoneRow);
    const history = (
      this.db
        .prepare('SELECT * FROM dream_history WHERE dream_id = ? ORDER BY recorded_at DESC')
        .all(id) as unknown as DreamHistoryRow[]
    ).map(mapDreamHistoryRow);
    return mapDreamRow(row, milestones, history);
  }

  private recordDreamHistory(
    dreamId: string,
    milestoneId: string | null,
    action: DreamHistoryAction,
    summary: string,
    recordedAt: string
  ): void {
    this.db
      .prepare(
        'INSERT INTO dream_history (id, dream_id, milestone_id, action, summary, recorded_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(`dhist-${randomUUID()}`, dreamId, milestoneId, action, summary, recordedAt);
  }

  private recomputeDreamProgress(dreamId: string): void {
    const dream = this.getDreamById(dreamId);
    if (!dream) return;
    const now = new Date().toISOString();
    if (dream.milestones.length === 0) {
      this.db.prepare('UPDATE dreams SET updated_at = ? WHERE id = ?').run(now, dreamId);
      return;
    }
    const completedCount = dream.milestones.filter((m) => m.completed).length;
    const pct = Math.round((completedCount / dream.milestones.length) * 100);
    this.db
      .prepare('UPDATE dreams SET progress_percentage = ?, updated_at = ? WHERE id = ?')
      .run(pct, now, dreamId);
  }

  createDream(input: CreateDreamInput): Dream {
    const title = input.title.trim();
    if (!title) {
      throw new Error('Dream title is required.');
    }
    if (input.targetDate && input.targetDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(input.targetDate.trim())) {
      throw new Error('A valid target date (YYYY-MM-DD) is required.');
    }
    const coverImageUrl = sanitizeCoverImageUrl(input.coverImageUrl);
    const progress = Math.max(0, Math.min(100, Math.round(Number(input.progressPercentage ?? 0))));
    const status: DreamStatus = input.status === 'achieved' ? 'achieved' : 'active';
    const id = `dream-${randomUUID()}`;
    const now = new Date().toISOString();

    this.db
      .prepare(`
        INSERT INTO dreams (
          id, title, description, motivation, target_date, category, cover_preset, cover_image_url,
          progress_percentage, notes, status, achieved_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        title,
        (input.description ?? '').trim(),
        (input.motivation ?? '').trim(),
        input.targetDate ? input.targetDate.trim() : null,
        (input.category ?? 'Personal Growth').trim() || 'Personal Growth',
        (input.coverPreset ?? 'emerald-horizon').trim() || 'emerald-horizon',
        coverImageUrl,
        status === 'achieved' ? 100 : progress,
        (input.notes ?? '').trim(),
        status,
        status === 'achieved' ? now : null,
        now,
        now
      );

    this.recordDreamHistory(id, null, 'dream_created', `Created dream "${title}"`, now);
    if (status === 'achieved') {
      this.recordDreamHistory(id, null, 'dream_achieved', `Achieved dream "${title}"`, now);
    }

    return this.getDreamById(id)!;
  }

  updateDream(id: string, patch: Partial<CreateDreamInput>): Dream {
    const existing = this.getDreamById(id);
    if (!existing) {
      throw new Error(`Dream not found: ${id}`);
    }
    const title = patch.title !== undefined ? patch.title.trim() : existing.title;
    if (!title) {
      throw new Error('Dream title cannot be empty.');
    }
    if (patch.targetDate && patch.targetDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(patch.targetDate.trim())) {
      throw new Error('A valid target date (YYYY-MM-DD) is required.');
    }
    const coverImageUrl =
      patch.coverImageUrl !== undefined
        ? sanitizeCoverImageUrl(patch.coverImageUrl)
        : existing.coverImageUrl;

    const status: DreamStatus = patch.status ?? existing.status;
    const progress =
      status === 'achieved'
        ? 100
        : existing.milestones.length > 0
          ? existing.progressPercentage
          : patch.progressPercentage !== undefined
            ? Math.max(0, Math.min(100, Math.round(Number(patch.progressPercentage))))
            : existing.progressPercentage;

    const now = new Date().toISOString();
    const achievedAt =
      status === 'achieved' ? (existing.achievedAt ?? now) : null;

    this.db
      .prepare(`
        UPDATE dreams SET
          title = ?, description = ?, motivation = ?, target_date = ?, category = ?,
          cover_preset = ?, cover_image_url = ?, progress_percentage = ?,
          notes = ?, status = ?, achieved_at = ?, updated_at = ?
        WHERE id = ?
      `)
      .run(
        title,
        patch.description !== undefined ? patch.description.trim() : existing.description,
        patch.motivation !== undefined ? patch.motivation.trim() : existing.motivation,
        patch.targetDate !== undefined ? (patch.targetDate ? patch.targetDate.trim() : null) : existing.targetDate,
        patch.category !== undefined ? patch.category.trim() || 'Personal Growth' : existing.category,
        patch.coverPreset ?? existing.coverPreset,
        coverImageUrl,
        progress,
        patch.notes !== undefined ? patch.notes.trim() : existing.notes,
        status,
        achievedAt,
        now,
        id
      );

    return this.getDreamById(id)!;
  }

  setDreamAchieved(id: string, achieved: boolean): Dream {
    const existing = this.getDreamById(id);
    if (!existing) {
      throw new Error(`Dream not found: ${id}`);
    }
    const now = new Date().toISOString();
    let progress = achieved ? 100 : existing.progressPercentage;
    if (!achieved) {
      progress =
        existing.milestones.length > 0
          ? Math.round(
              (existing.milestones.filter((m) => m.completed).length /
                existing.milestones.length) *
                100
            )
          : Math.min(existing.progressPercentage, 95);
    }

    this.db
      .prepare('UPDATE dreams SET status = ?, achieved_at = ?, progress_percentage = ?, updated_at = ? WHERE id = ?')
      .run(achieved ? 'achieved' : 'active', achieved ? now : null, progress, now, id);

    this.recordDreamHistory(
      id,
      null,
      achieved ? 'dream_achieved' : 'dream_reopened',
      achieved ? `Achieved dream "${existing.title}"` : `Reopened dream "${existing.title}"`,
      now
    );

    return this.getDreamById(id)!;
  }

  deleteDream(id: string): void {
    this.db.prepare('DELETE FROM dreams WHERE id = ?').run(id);
  }

  createMilestone(
    dreamId: string,
    titleOrInput: string | CreateDreamMilestoneInput
  ): DreamMilestone {
    const dream = this.getDreamById(dreamId);
    if (!dream) {
      throw new Error(`Dream not found: ${dreamId}`);
    }
    const inputObj: CreateDreamMilestoneInput =
      typeof titleOrInput === 'string' ? { title: titleOrInput } : titleOrInput;
    const title = (inputObj.title ?? '').trim();
    if (!title) {
      throw new Error('Milestone title is required.');
    }
    const targetDate = inputObj.targetDate ? inputObj.targetDate.trim() : null;
    if (targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      throw new Error('A valid milestone target date (YYYY-MM-DD) is required.');
    }
    const description = (inputObj.description ?? '').trim();

    const id = `ms-${randomUUID()}`;
    const now = new Date().toISOString();
    const maxOrder = dream.milestones.reduce((max, m) => Math.max(max, m.sortOrder), -1);

    this.db
      .prepare(`
        INSERT INTO dream_milestones (
          id, dream_id, title, description, target_date, completed, completed_at, sort_order, created_at
        )
        VALUES (?, ?, ?, ?, ?, 0, NULL, ?, ?)
      `)
      .run(id, dreamId, title, description, targetDate, maxOrder + 1, now);

    this.recomputeDreamProgress(dreamId);
    const row = this.db
      .prepare('SELECT * FROM dream_milestones WHERE id = ?')
      .get(id) as unknown as DreamMilestoneRow;
    return mapMilestoneRow(row);
  }

  updateMilestone(
    id: string,
    patch: Partial<CreateDreamMilestoneInput> & { completed?: boolean }
  ): DreamMilestone {
    const row = this.db
      .prepare('SELECT * FROM dream_milestones WHERE id = ?')
      .get(id) as unknown as DreamMilestoneRow | undefined;
    if (!row) {
      throw new Error(`Milestone not found: ${id}`);
    }
    const nextTitle = patch.title !== undefined ? patch.title.trim() : row.title;
    if (!nextTitle) {
      throw new Error('Milestone title cannot be empty.');
    }
    const nextDescription =
      patch.description !== undefined ? patch.description.trim() : (row.description ?? '');
    let nextTargetDate = row.target_date ?? null;
    if (patch.targetDate !== undefined) {
      nextTargetDate = patch.targetDate ? patch.targetDate.trim() : null;
      if (nextTargetDate && !/^\d{4}-\d{2}-\d{2}$/.test(nextTargetDate)) {
        throw new Error('A valid milestone target date (YYYY-MM-DD) is required.');
      }
    }
    const prevCompleted = Boolean(row.completed);
    const nextCompleted = patch.completed !== undefined ? patch.completed : prevCompleted;
    const now = new Date().toISOString();
    const nextCompletedAt = nextCompleted ? (row.completed_at ?? now) : null;

    this.db
      .prepare(
        'UPDATE dream_milestones SET title = ?, description = ?, target_date = ?, completed = ?, completed_at = ? WHERE id = ?'
      )
      .run(nextTitle, nextDescription, nextTargetDate, nextCompleted ? 1 : 0, nextCompletedAt, id);

    if (patch.completed !== undefined && patch.completed !== prevCompleted) {
      this.recordDreamHistory(
        row.dream_id,
        id,
        nextCompleted ? 'milestone_completed' : 'milestone_reopened',
        nextCompleted
          ? `Completed milestone "${nextTitle}"`
          : `Reopened milestone "${nextTitle}"`,
        now
      );
    }

    this.recomputeDreamProgress(row.dream_id);
    const updated = this.db
      .prepare('SELECT * FROM dream_milestones WHERE id = ?')
      .get(id) as unknown as DreamMilestoneRow;
    return mapMilestoneRow(updated);
  }

  deleteMilestone(id: string): void {
    const row = this.db
      .prepare('SELECT * FROM dream_milestones WHERE id = ?')
      .get(id) as unknown as DreamMilestoneRow | undefined;
    if (!row) return;
    this.db.prepare('DELETE FROM dream_milestones WHERE id = ?').run(id);
    const dream = this.getDreamById(row.dream_id);
    if (dream && dream.milestones.length === 0 && dream.status === 'active') {
      const now = new Date().toISOString();
      this.db
        .prepare('UPDATE dreams SET progress_percentage = 0, updated_at = ? WHERE id = ?')
        .run(now, row.dream_id);
      return;
    }
    this.recomputeDreamProgress(row.dream_id);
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
