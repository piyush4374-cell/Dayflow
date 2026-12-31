export type Priority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type PreferredTime = 'Morning' | 'Afternoon' | 'Evening' | 'Any time';

export type StudyPeriod = 'Morning' | 'Afternoon' | 'Evening';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type PlanningMode = 'daily' | 'weekly';

export type SessionKind = 'study' | 'break' | 'commitment';

export type SessionStatus = 'planned' | 'completed' | 'skipped';

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type TaskStatus = 'pending' | 'completed';

export interface CustomSlot {
  id: string;
  date: string;
  name: string;
  startTime: string;
  endTime: string;
  category: string;
  notes: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCustomSlotInput {
  date: string;
  name: string;
  startTime: string;
  endTime: string;
  category?: string;
  notes?: string;
}

export interface StudyTask {
  id: string;
  title: string;
  description: string;
  category: string;
  estimatedMinutes: number;
  priority: Priority;
  deadline: string | null;
  preferredTime: PreferredTime;
  difficulty: Difficulty;
  fixedStartTime: string | null;
  fixedDate: string | null;
  allowSplit: boolean;
  breakDurationMinutes: number | null;
  slotId: string | null;
  scheduledDate: string | null;
  status: TaskStatus;
  completedAt: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStudyTaskInput {
  title: string;
  description?: string;
  category?: string;
  estimatedMinutes?: number;
  priority?: Priority;
  deadline?: string | null;
  preferredTime?: PreferredTime;
  difficulty?: Difficulty;
  fixedStartTime?: string | null;
  fixedDate?: string | null;
  allowSplit?: boolean;
  breakDurationMinutes?: number | null;
  slotId?: string | null;
  scheduledDate?: string | null;
  status?: TaskStatus;
  sortOrder?: number;
}

export type DreamStatus = 'active' | 'achieved';

export type DreamHistoryAction =
  | 'dream_created'
  | 'milestone_completed'
  | 'milestone_reopened'
  | 'dream_achieved'
  | 'dream_reopened';

export interface DreamHistoryEntry {
  id: string;
  dreamId: string;
  milestoneId: string | null;
  action: DreamHistoryAction;
  summary: string;
  recordedAt: string;
}

export interface DreamMilestone {
  id: string;
  dreamId: string;
  title: string;
  description: string;
  targetDate: string | null;
  completed: boolean;
  completedAt: string | null;
  sortOrder: number;
  createdAt: string;
}

export interface CreateDreamMilestoneInput {
  title: string;
  description?: string;
  targetDate?: string | null;
}

export interface Dream {
  id: string;
  title: string;
  description: string;
  motivation: string;
  targetDate: string | null;
  category: string;
  coverPreset: string;
  coverImageUrl: string | null;
  progressPercentage: number;
  notes: string;
  status: DreamStatus;
  achievedAt: string | null;
  milestones: DreamMilestone[];
  history: DreamHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateDreamInput {
  title: string;
  description?: string;
  motivation?: string;
  targetDate?: string | null;
  category?: string;
  coverPreset?: string;
  coverImageUrl?: string | null;
  progressPercentage?: number;
  notes?: string;
  status?: DreamStatus;
}

export interface WeekdayAvailability {
  weekday: Weekday;
  enabled: boolean;
  startTime: string;
  endTime: string;
  dailyStudyLimitMinutes: number;
  preferredBreakMinutes: number;
  preferredPeriods: StudyPeriod[];
  updatedAt: string;
}

export interface FixedCommitment {
  id: string;
  title: string;
  date: string | null;
  weekday: Weekday | null;
  startTime: string;
  endTime: string;
  category: string;
  createdAt: string;
}

export interface CreateFixedCommitmentInput {
  title: string;
  date?: string | null;
  weekday?: Weekday | null;
  startTime: string;
  endTime: string;
  category?: string;
}

export interface ScheduledSession {
  id: string;
  scheduleId: string;
  taskId: string | null;
  kind: SessionKind;
  title: string;
  category: string;
  priority: Priority | null;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  status: SessionStatus;
  partIndex: number | null;
  totalParts: number | null;
  matchedPreferredTime: boolean;
  notes: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type UnscheduledReasonCode =
  | 'NO_AVAILABLE_DAYS'
  | 'PAST_DEADLINE'
  | 'FIXED_TIME_CONFLICT'
  | 'FIXED_TIME_OUTSIDE_HOURS'
  | 'DAILY_LIMIT_REACHED'
  | 'NO_CONTIGUOUS_SLOT'
  | 'INSUFFICIENT_AVAILABLE_TIME';

export interface UnscheduledTaskReason {
  taskId: string;
  title: string;
  category: string;
  priority: Priority;
  deadline: string | null;
  estimatedMinutes: number;
  scheduledMinutes: number;
  unscheduledMinutes: number;
  allowSplit: boolean;
  reasonCode: UnscheduledReasonCode;
  reasonMessage: string;
}

export interface SchedulePlan {
  id: string;
  name: string;
  planningDate: string;
  mode: PlanningMode;
  isSaved: boolean;
  sessions: ScheduledSession[];
  unscheduledTasks: UnscheduledTaskReason[];
  createdAt: string;
  updatedAt: string;
}

export interface CompletionHistoryEntry {
  id: string;
  sessionId: string | null;
  taskId: string | null;
  taskTitle: string;
  category: string;
  date: string;
  durationMinutes: number;
  action: 'completed' | 'skipped' | 'reopened';
  recordedAt: string;
}

export interface ProgressMetrics {
  totalPlannedMinutes: number;
  completedMinutes: number;
  remainingMinutes: number;
  skippedMinutes: number;
  totalSessions: number;
  completedSessions: number;
  skippedSessions: number;
  completionPercentage: number;
}

export type AmbientThemeId =
  | 'emerald-galaxy'
  | 'midnight-ocean'
  | 'aurora'
  | 'sunset'
  | 'arctic'
  | 'minimal';

export type GlowIntensity = 'low' | 'medium' | 'high';

export interface ThemePreferences {
  themeId: AmbientThemeId;
  glowIntensity: GlowIntensity;
  animationEnabled: boolean;
  effectsEnabled: boolean;
}

export interface PlannerBootstrapState {
  tasks: StudyTask[];
  slots: CustomSlot[];
  dreams: Dream[];
  availability: WeekdayAvailability[];
  commitments: FixedCommitment[];
  activeSchedule: SchedulePlan;
  savedSchedules: SchedulePlan[];
  completionHistory: CompletionHistoryEntry[];
  planningDate: string;
  planningMode: PlanningMode;
  themePreferences: ThemePreferences;
}
