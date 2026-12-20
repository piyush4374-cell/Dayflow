import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarClock,
  Clock,
  Copy,
  Edit3,
  Lock,
  Plus,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { WEEKDAY_NAMES, WEEKDAY_SHORT, formatDuration, formatTimeDisplay, getWeekdayFromIso } from '../../shared/time';
import type {
  CreateFixedCommitmentInput,
  CreateStudyTaskInput,
  Difficulty,
  FixedCommitment,
  PreferredTime,
  Priority,
  StudyPeriod,
  StudyTask,
  Weekday,
  WeekdayAvailability,
} from '../../shared/types';
import { PRIORITY_DOTS, PRIORITY_STYLES, STUDY_CATEGORIES, getCategoryStyle } from '../lib/theme';

interface TaskStudioColumnProps {
  tasks: StudyTask[];
  availability: WeekdayAvailability[];
  commitments: FixedCommitment[];
  planningDate: string;
  isBusy: boolean;
  onChangePlanningDate: (date: string) => void;
  onCreateTask: (input: CreateStudyTaskInput) => Promise<void>;
  onUpdateTask: (id: string, patch: Partial<CreateStudyTaskInput>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onUpdateAvailability: (
    weekday: Weekday,
    patch: Partial<Omit<WeekdayAvailability, 'weekday' | 'updatedAt'>>
  ) => Promise<void>;
  onCreateCommitment: (input: CreateFixedCommitmentInput) => Promise<void>;
  onDeleteCommitment: (id: string) => Promise<void>;
  onLoadSampleData: () => Promise<void>;
}

const ORDERED_WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
const DURATION_PRESETS = [30, 45, 60, 90, 120];
const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Urgent'];
const PREFERRED_TIMES: PreferredTime[] = ['Morning', 'Afternoon', 'Evening', 'Any time'];
const DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard'];
const STUDY_PERIODS: StudyPeriod[] = ['Morning', 'Afternoon', 'Evening'];

export function TaskStudioColumn({
  tasks,
  availability,
  commitments,
  planningDate,
  isBusy,
  onChangePlanningDate,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onUpdateAvailability,
  onCreateCommitment,
  onDeleteCommitment,
  onLoadSampleData,
}: TaskStudioColumnProps) {
  const [activeTab, setActiveTab] = useState<'tasks' | 'availability'>('tasks');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [showAdvancedTaskFields, setShowAdvancedTaskFields] = useState(false);

  // Task form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Algorithms');
  const [customCategory, setCustomCategory] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState<number>(60);
  const [priority, setPriority] = useState<Priority>('High');
  const [deadline, setDeadline] = useState<string>(planningDate);
  const [preferredTime, setPreferredTime] = useState<PreferredTime>('Morning');
  const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
  const [fixedStartTime, setFixedStartTime] = useState('');
  const [fixedDate, setFixedDate] = useState('');
  const [allowSplit, setAllowSplit] = useState(true);
  const [breakDuration, setBreakDuration] = useState<string>('');
  const [taskError, setTaskError] = useState<string | null>(null);

  // Availability tab state
  const [selectedWeekday, setSelectedWeekday] = useState<Weekday>(() =>
    getWeekdayFromIso(planningDate)
  );
  const currentDaySetting =
    availability.find((a) => a.weekday === selectedWeekday) ?? availability[0];

  const [dayStartTime, setDayStartTime] = useState(currentDaySetting?.startTime ?? '08:00');
  const [dayEndTime, setDayEndTime] = useState(currentDaySetting?.endTime ?? '21:00');
  const [dayLimit, setDayLimit] = useState(currentDaySetting?.dailyStudyLimitMinutes ?? 360);
  const [dayBreak, setDayBreak] = useState(currentDaySetting?.preferredBreakMinutes ?? 15);
  const [dayEnabled, setDayEnabled] = useState(currentDaySetting?.enabled ?? true);
  const [dayPeriods, setDayPeriods] = useState<StudyPeriod[]>(
    currentDaySetting?.preferredPeriods ?? ['Morning', 'Afternoon', 'Evening']
  );
  const [availabilityMessage, setAvailabilityMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  // Fixed commitment form state
  const [commitTitle, setCommitTitle] = useState('');
  const [commitMode, setCommitMode] = useState<'date' | 'weekday'>('date');
  const [commitDate, setCommitDate] = useState(planningDate);
  const [commitWeekday, setCommitWeekday] = useState<Weekday>(() =>
    getWeekdayFromIso(planningDate)
  );
  const [commitStart, setCommitStart] = useState('12:00');
  const [commitEnd, setCommitEnd] = useState('13:00');
  const [commitCategory, setCommitCategory] = useState('Class / Commitment');
  const [commitError, setCommitError] = useState<string | null>(null);

  useEffect(() => {
    const setting = availability.find((a) => a.weekday === selectedWeekday);
    if (!setting) return;
    setDayStartTime(setting.startTime);
    setDayEndTime(setting.endTime);
    setDayLimit(setting.dailyStudyLimitMinutes);
    setDayBreak(setting.preferredBreakMinutes);
    setDayEnabled(setting.enabled);
    setDayPeriods(setting.preferredPeriods);
  }, [selectedWeekday, availability]);

  useEffect(() => {
    if (!editingTaskId) {
      setDeadline(planningDate);
    }
    setCommitDate(planningDate);
  }, [planningDate, editingTaskId]);

  const resetTaskForm = () => {
    setEditingTaskId(null);
    setTitle('');
    setDescription('');
    setCategory('Algorithms');
    setCustomCategory('');
    setEstimatedMinutes(60);
    setPriority('Medium');
    setDeadline(planningDate);
    setPreferredTime('Any time');
    setDifficulty('Medium');
    setFixedStartTime('');
    setFixedDate('');
    setAllowSplit(true);
    setBreakDuration('');
    setTaskError(null);
  };

  const handleEditTaskClick = (task: StudyTask) => {
    setActiveTab('tasks');
    setEditingTaskId(task.id);
    setTitle(task.title);
    setDescription(task.description);
    if (STUDY_CATEGORIES.includes(task.category)) {
      setCategory(task.category);
      setCustomCategory('');
    } else {
      setCategory('__custom__');
      setCustomCategory(task.category);
    }
    setEstimatedMinutes(task.estimatedMinutes);
    setPriority(task.priority);
    setDeadline(task.deadline ?? '');
    setPreferredTime(task.preferredTime);
    setDifficulty(task.difficulty);
    setFixedStartTime(task.fixedStartTime ?? '');
    setFixedDate(task.fixedDate ?? '');
    setAllowSplit(task.allowSplit);
    setBreakDuration(task.breakDurationMinutes !== null ? String(task.breakDurationMinutes) : '');
    if (task.fixedStartTime || task.breakDurationMinutes !== null || task.description) {
      setShowAdvancedTaskFields(true);
    }
  };

  const handleTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaskError(null);
    const resolvedCategory =
      category === '__custom__' ? customCategory.trim() || 'General' : category;
    const payload: CreateStudyTaskInput = {
      title: title.trim(),
      description: description.trim(),
      category: resolvedCategory,
      estimatedMinutes: Number(estimatedMinutes),
      priority,
      deadline: deadline ? deadline : null,
      preferredTime,
      difficulty,
      fixedStartTime: fixedStartTime ? fixedStartTime : null,
      fixedDate: fixedStartTime && fixedDate ? fixedDate : null,
      allowSplit,
      breakDurationMinutes: breakDuration.trim() ? Number(breakDuration) : null,
    };

    try {
      if (editingTaskId) {
        await onUpdateTask(editingTaskId, payload);
      } else {
        await onCreateTask(payload);
      }
      resetTaskForm();
    } catch (err) {
      setTaskError((err as Error).message);
    }
  };

  const handleSaveWeekdayAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    setAvailabilityMessage(null);
    try {
      await onUpdateAvailability(selectedWeekday, {
        enabled: dayEnabled,
        startTime: dayStartTime,
        endTime: dayEndTime,
        dailyStudyLimitMinutes: Number(dayLimit),
        preferredBreakMinutes: Number(dayBreak),
        preferredPeriods: dayPeriods,
      });
      setAvailabilityMessage({
        kind: 'success',
        text: `Saved ${WEEKDAY_NAMES[selectedWeekday]} settings.`,
      });
    } catch (err) {
      setAvailabilityMessage({ kind: 'error', text: (err as Error).message });
    }
  };

  const handleCopyToAllWeekdays = async () => {
    setAvailabilityMessage(null);
    try {
      for (const wd of ORDERED_WEEKDAYS) {
        await onUpdateAvailability(wd, {
          enabled: dayEnabled,
          startTime: dayStartTime,
          endTime: dayEndTime,
          dailyStudyLimitMinutes: Number(dayLimit),
          preferredBreakMinutes: Number(dayBreak),
          preferredPeriods: dayPeriods,
        });
      }
      setAvailabilityMessage({
        kind: 'success',
        text: 'Applied settings to all 7 weekdays.',
      });
    } catch (err) {
      setAvailabilityMessage({ kind: 'error', text: (err as Error).message });
    }
  };

  const handleTogglePeriod = (period: StudyPeriod) => {
    setDayPeriods((prev) =>
      prev.includes(period) ? prev.filter((p) => p !== period) : [...prev, period]
    );
  };

  const handleCommitmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommitError(null);
    try {
      await onCreateCommitment({
        title: commitTitle.trim(),
        date: commitMode === 'date' ? commitDate : null,
        weekday: commitMode === 'weekday' ? commitWeekday : null,
        startTime: commitStart,
        endTime: commitEnd,
        category: commitCategory.trim() || 'Commitment',
      });
      setCommitTitle('');
    } catch (err) {
      setCommitError((err as Error).message);
    }
  };

  return (
    <aside className="flex flex-col gap-4">
      {/* Studio Tabs */}
      <div className="df-card rounded-2xl p-1.5">
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              activeTab === 'tasks'
                ? 'bg-[#39E58C] text-[#07110E] shadow-xs'
                : 'text-[#91A69A] hover:bg-[#0B1712] hover:text-[#F0F7F2]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tasks ({tasks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('availability')}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              activeTab === 'availability'
                ? 'bg-[#39E58C] text-[#07110E] shadow-xs'
                : 'text-[#91A69A] hover:bg-[#0B1712] hover:text-[#F0F7F2]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Availability</span>
          </button>
        </div>
      </div>

      {activeTab === 'tasks' ? (
        <>
          {/* Task Creation Form */}
          <section className="df-card rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#F0F7F2]">
                {editingTaskId ? 'Edit Study Task' : 'New Study Task'}
              </h2>
              {editingTaskId && (
                <button
                  type="button"
                  onClick={resetTaskForm}
                  className="text-[11px] font-medium text-[#91A69A] hover:text-[#F0F7F2]"
                >
                  Cancel edit
                </button>
              )}
            </div>

            {taskError && (
              <div className="mb-3 rounded-xl border border-rose-400/25 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                {taskError}
              </div>
            )}

            <form onSubmit={handleTaskSubmit} className="space-y-3">
              <div>
                <label htmlFor="task-title" className="mb-1 block text-xs font-medium text-[#91A69A]">
                  Task Title
                </label>
                <input
                  id="task-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Dynamic Programming Problem Set"
                  className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-3 py-2 text-sm text-[#F0F7F2] placeholder:text-[#91A69A]/70 focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 items-end gap-2.5">
                <div>
                  <label
                    htmlFor="task-category"
                    className="mb-1 block text-xs font-medium text-[#91A69A]"
                  >
                    Category
                  </label>
                  <select
                    id="task-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-2 text-xs font-medium text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  >
                    {STUDY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="__custom__">Custom category...</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="task-duration"
                    className="mb-1 block text-xs font-medium text-[#91A69A]"
                  >
                    Estimated Duration (min)
                  </label>
                  <input
                    id="task-duration"
                    type="number"
                    min={10}
                    max={720}
                    step={5}
                    required
                    value={estimatedMinutes}
                    onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-2 text-xs font-medium text-[#F0F7F2] tabular-nums focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  />
                </div>
              </div>

              {category === '__custom__' && (
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Enter custom category name"
                  className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-3 py-2 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                />
              )}

              {/* Quick duration chips */}
              <div className="flex flex-wrap gap-1.5">
                {DURATION_PRESETS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setEstimatedMinutes(mins)}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-medium tabular-nums transition ${
                      estimatedMinutes === mins
                        ? 'border-[#39E58C]/40 bg-[#39E58C]/12 text-[#8AF0BA]'
                        : 'border-[rgba(110,220,160,0.12)] bg-[#0B1712] text-[#91A69A] hover:border-[rgba(110,220,160,0.24)]'
                    }`}
                  >
                    {formatDuration(mins)}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="task-priority"
                    className="mb-1 block text-xs font-medium text-[#91A69A]"
                  >
                    Priority
                  </label>
                  <select
                    id="task-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-2 text-xs font-medium text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="task-deadline"
                    className="mb-1 block text-xs font-medium text-[#91A69A]"
                  >
                    Deadline
                  </label>
                  <input
                    id="task-deadline"
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-2 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="task-preferred-time"
                    className="mb-1 block text-xs font-medium text-[#91A69A]"
                  >
                    Preferred Time
                  </label>
                  <select
                    id="task-preferred-time"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value as PreferredTime)}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-2 text-xs font-medium text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  >
                    {PREFERRED_TIMES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="task-difficulty"
                    className="mb-1 block text-xs font-medium text-[#91A69A]"
                  >
                    Difficulty
                  </label>
                  <select
                    id="task-difficulty"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-2 text-xs font-medium text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  >
                    {DIFFICULTIES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Splitting Toggle */}
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-3 py-2">
                <span className="flex items-center gap-2 text-xs font-medium text-[#C6D8CE]">
                  <Scissors className="h-3.5 w-3.5 text-[#39E58C]" />
                  <span>Allow splitting long tasks</span>
                </span>
                <input
                  type="checkbox"
                  checked={allowSplit}
                  onChange={(e) => setAllowSplit(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#39E58C]"
                />
              </label>

              {/* Advanced Options Toggle */}
              <button
                type="button"
                onClick={() => setShowAdvancedTaskFields((v) => !v)}
                className="text-xs font-medium text-[#39E58C] hover:text-[#8AF0BA]"
              >
                {showAdvancedTaskFields
                  ? '− Hide description, fixed time & break options'
                  : '+ Description, fixed start time & break preference'}
              </button>

              {showAdvancedTaskFields && (
                <div className="space-y-2.5 rounded-xl border border-[rgba(110,220,160,0.1)] bg-[#0B1712]/80 p-3">
                  <div>
                    <label
                      htmlFor="task-description"
                      className="mb-1 block text-xs font-medium text-[#91A69A]"
                    >
                      Description / Notes
                    </label>
                    <textarea
                      id="task-description"
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Chapters, practice problems, or focus cues..."
                      className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#102019] px-2.5 py-1.5 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="task-fixed-start"
                        className="mb-1 block text-[11px] font-medium text-[#91A69A]"
                      >
                        Optional Fixed Start
                      </label>
                      <input
                        id="task-fixed-start"
                        type="time"
                        value={fixedStartTime}
                        onChange={(e) => setFixedStartTime(e.target.value)}
                        className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#102019] px-2 py-1.5 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="task-fixed-date"
                        className="mb-1 block text-[11px] font-medium text-[#91A69A]"
                      >
                        Fixed Date (optional)
                      </label>
                      <input
                        id="task-fixed-date"
                        type="date"
                        disabled={!fixedStartTime}
                        value={fixedDate}
                        onChange={(e) => setFixedDate(e.target.value)}
                        className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#102019] px-2 py-1.5 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:outline-none disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="task-break"
                      className="mb-1 block text-[11px] font-medium text-[#91A69A]"
                    >
                      Break Duration Preference (min, optional)
                    </label>
                    <input
                      id="task-break"
                      type="number"
                      min={0}
                      max={60}
                      value={breakDuration}
                      onChange={(e) => setBreakDuration(e.target.value)}
                      placeholder="Uses weekday default if blank"
                      className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#102019] px-2.5 py-1.5 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isBusy}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#39E58C] px-4 py-2.5 text-xs font-semibold text-[#07110E] transition hover:bg-[#55EDA0] disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{editingTaskId ? 'Update Study Task' : 'Add Task to Queue'}</span>
              </button>
            </form>
          </section>

          {/* Task Queue */}
          <section className="df-card rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-[#F0F7F2]">
                  Task Queue
                </h2>
                <p className="text-[11px] text-[#91A69A]">
                  Add multiple tasks, then generate your timetable
                </p>
              </div>
              {tasks.length === 0 && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onLoadSampleData}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#39E58C]/25 bg-[#39E58C]/12 px-2.5 py-1.5 text-[11px] font-medium text-[#39E58C] hover:bg-[#39E58C]/20"
                >
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span>Load Sample</span>
                </button>
              )}
            </div>

            {tasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[rgba(110,220,160,0.16)] bg-[#0B1712] px-4 py-6 text-center">
                <p className="text-xs font-medium text-[#91A69A]">No study tasks queued yet</p>
                <p className="mt-1 text-[11px] text-[#91A69A]/85">
                  Create tasks above or load a sample study week to preview DAYFLOW.
                </p>
              </div>
            ) : (
              <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                <AnimatePresence initial={false}>
                  {tasks.map((task) => {
                    const catStyle = getCategoryStyle(task.category);
                    return (
                      <motion.div
                        key={task.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        className="group rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712]/70 p-3 transition hover:border-[rgba(110,220,160,0.22)] hover:bg-[#152920]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${catStyle.accentBar}`}
                              />
                              <p className="truncate text-xs font-semibold text-[#F0F7F2]">
                                {task.title}
                              </p>
                            </div>
                            {task.description && (
                              <p className="mt-0.5 line-clamp-1 text-[11px] text-[#91A69A]">
                                {task.description}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1 opacity-80 group-hover:opacity-100">
                            <button
                              type="button"
                              aria-label={`Edit ${task.title}`}
                              onClick={() => handleEditTaskClick(task)}
                              className="rounded-lg p-1 text-[#91A69A] hover:bg-[#152920] hover:text-[#F0F7F2]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${task.title}`}
                              onClick={() => onDeleteTask(task.id)}
                              className="rounded-lg p-1 text-[#91A69A] hover:bg-rose-500/150/12 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-medium ${PRIORITY_STYLES[task.priority]}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOTS[task.priority]}`}
                            />
                            {task.priority}
                          </span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 font-medium ${catStyle.badgeBg} ${catStyle.badgeText}`}
                          >
                            {task.category}
                          </span>
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-[#102019] px-1.5 py-0.5 font-medium text-[#C6D8CE] tabular-nums ring-1 ring-[rgba(110,220,160,0.14)]">
                            <Clock className="h-2.5 w-2.5 text-[#39E58C]" />
                            {formatDuration(task.estimatedMinutes)}
                          </span>
                          <span className="rounded-md bg-[#102019] px-1.5 py-0.5 text-[#91A69A] ring-1 ring-[rgba(110,220,160,0.14)]">
                            {task.preferredTime}
                          </span>
                          {task.deadline && (
                            <span className="rounded-md bg-[#102019] px-1.5 py-0.5 text-[#91A69A] tabular-nums ring-1 ring-[rgba(110,220,160,0.14)]">
                              Due {task.deadline}
                            </span>
                          )}
                          {task.fixedStartTime && (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-[#152920] px-1.5 py-0.5 font-medium text-[#C6D8CE]">
                              <Lock className="h-2.5 w-2.5" />
                              {formatTimeDisplay(task.fixedStartTime)}
                            </span>
                          )}
                          {task.allowSplit && (
                            <span className="rounded-md bg-[#39E58C]/12 px-1.5 py-0.5 text-[#39E58C]">
                              Splittable
                            </span>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          {/* Availability Settings */}
          <section className="df-card rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#F0F7F2]">
                Availability & Weekday Rules
              </h2>
              <CalendarClock className="h-4 w-4 text-[#39E58C]" />
            </div>

            <div className="mb-3">
              <label
                htmlFor="avail-planning-date"
                className="mb-1 block text-xs font-medium text-[#91A69A]"
              >
                Planning Date
              </label>
              <input
                id="avail-planning-date"
                type="date"
                value={planningDate}
                onChange={(e) => {
                  if (e.target.value) onChangePlanningDate(e.target.value);
                }}
                className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-3 py-2 text-xs font-medium text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
              />
            </div>

            {/* Individual Weekday Pills */}
            <div className="mb-3">
              <span className="mb-1.5 block text-xs font-medium text-[#91A69A]">
                Configure Individual Weekday
              </span>
              <div className="grid grid-cols-7 gap-1">
                {ORDERED_WEEKDAYS.map((wd) => {
                  const setting = availability.find((a) => a.weekday === wd);
                  const active = selectedWeekday === wd;
                  return (
                    <button
                      key={wd}
                      type="button"
                      onClick={() => setSelectedWeekday(wd)}
                      className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                        active
                          ? 'bg-[#39E58C] text-[#07110E] shadow-xs'
                          : setting?.enabled
                            ? 'border border-[rgba(110,220,160,0.12)] bg-[#0B1712] text-[#C6D8CE] hover:border-[#39E58C]/40'
                            : 'border border-dashed border-[rgba(110,220,160,0.16)] bg-[#0B1712] text-[#91A69A]/70'
                      }`}
                    >
                      {WEEKDAY_SHORT[wd]}
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSaveWeekdayAvailability} className="space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-3 py-2">
                <span className="text-xs font-medium text-[#F0F7F2]">
                  {WEEKDAY_NAMES[selectedWeekday]} Study Enabled
                </span>
                <input
                  type="checkbox"
                  checked={dayEnabled}
                  onChange={(e) => setDayEnabled(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#39E58C]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="avail-start"
                    className="mb-1 block text-xs font-medium text-[#91A69A]"
                  >
                    Available Start
                  </label>
                  <input
                    id="avail-start"
                    type="time"
                    value={dayStartTime}
                    onChange={(e) => setDayStartTime(e.target.value)}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-1.5 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="avail-end"
                    className="mb-1 block text-xs font-medium text-[#91A69A]"
                  >
                    Available End
                  </label>
                  <input
                    id="avail-end"
                    type="time"
                    value={dayEndTime}
                    onChange={(e) => setDayEndTime(e.target.value)}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-1.5 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="avail-limit"
                    className="mb-1 block text-xs font-medium text-[#91A69A]"
                  >
                    Max Daily Hours ({dayLimit}m)
                  </label>
                  <input
                    id="avail-limit"
                    type="number"
                    min={0}
                    max={16}
                    step={0.5}
                    value={Number((dayLimit / 60).toFixed(2))}
                    onChange={(e) => setDayLimit(Math.max(0, Math.round(Number(e.target.value) * 60)))}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-1.5 text-xs text-[#F0F7F2] tabular-nums focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="avail-break"
                    className="mb-1 block text-xs font-medium text-[#91A69A]"
                  >
                    Preferred Break (min)
                  </label>
                  <input
                    id="avail-break"
                    type="number"
                    min={0}
                    max={60}
                    step={5}
                    value={dayBreak}
                    onChange={(e) => setDayBreak(Number(e.target.value))}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-1.5 text-xs text-[#F0F7F2] tabular-nums focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-[#91A69A]">
                  Preferred Study Periods
                </span>
                <div className="flex gap-1.5">
                  {STUDY_PERIODS.map((period) => {
                    const selected = dayPeriods.includes(period);
                    return (
                      <button
                        key={period}
                        type="button"
                        onClick={() => handleTogglePeriod(period)}
                        className={`flex-1 rounded-xl border px-2 py-1.5 text-[11px] font-medium transition ${
                          selected
                            ? 'border-[#39E58C]/40 bg-[#39E58C]/12 text-[#8AF0BA]'
                            : 'border-[rgba(110,220,160,0.12)] bg-[#0B1712] text-[#91A69A]'
                        }`}
                      >
                        {period}
                      </button>
                    );
                  })}
                </div>
              </div>

              {availabilityMessage && (
                <p
                  className={`text-[11px] font-medium ${
                    availabilityMessage.kind === 'error'
                      ? 'text-rose-300'
                      : 'text-[#39E58C]'
                  }`}
                >
                  {availabilityMessage.text}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="flex-1 rounded-xl bg-[#39E58C] px-3 py-2 text-xs font-semibold text-[#07110E] transition hover:bg-[#55EDA0] disabled:opacity-50"
                >
                  Save {WEEKDAY_SHORT[selectedWeekday]}
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleCopyToAllWeekdays}
                  title="Copy these rules to all 7 days"
                  className="inline-flex items-center gap-1 rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-3 py-2 text-xs font-medium text-[#C6D8CE] hover:bg-[#152920]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>All Days</span>
                </button>
              </div>
            </form>
          </section>

          {/* Fixed Commitments */}
          <section className="df-card rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#F0F7F2]">
                  Fixed Commitments
                </h2>
                <p className="text-[11px] text-[#91A69A]">
                  Classes, labs, or blocked time respected by the scheduler
                </p>
              </div>
              <Lock className="h-4 w-4 text-[#91A69A]" />
            </div>

            {commitError && (
              <div className="mb-2.5 rounded-xl border border-rose-400/25 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                {commitError}
              </div>
            )}

            <form onSubmit={handleCommitmentSubmit} className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={commitTitle}
                  onChange={(e) => setCommitTitle(e.target.value)}
                  placeholder="e.g., Linear Algebra Lecture"
                  className="col-span-2 rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-3 py-2 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                />
                <select
                  aria-label="Commitment category"
                  value={commitCategory}
                  onChange={(e) => setCommitCategory(e.target.value)}
                  className="rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2 py-2 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:outline-none"
                >
                  <option value="Class / Commitment">Class</option>
                  <option value="Lab">Lab</option>
                  <option value="Meeting">Meeting</option>
                  <option value="Break / Personal">Personal</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={commitMode}
                  onChange={(e) => setCommitMode(e.target.value as 'date' | 'weekday')}
                  className="rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-1.5 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:outline-none"
                >
                  <option value="date">Specific Date</option>
                  <option value="weekday">Recurring Weekday</option>
                </select>

                {commitMode === 'date' ? (
                  <input
                    type="date"
                    value={commitDate}
                    onChange={(e) => setCommitDate(e.target.value)}
                    className="rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-1.5 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:outline-none"
                  />
                ) : (
                  <select
                    value={commitWeekday}
                    onChange={(e) => setCommitWeekday(Number(e.target.value) as Weekday)}
                    className="rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-1.5 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:outline-none"
                  >
                    {ORDERED_WEEKDAYS.map((wd) => (
                      <option key={wd} value={wd}>
                        Every {WEEKDAY_NAMES[wd]}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="time"
                  required
                  value={commitStart}
                  onChange={(e) => setCommitStart(e.target.value)}
                  aria-label="Commitment start time"
                  className="rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-1.5 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:outline-none"
                />
                <input
                  type="time"
                  required
                  value={commitEnd}
                  onChange={(e) => setCommitEnd(e.target.value)}
                  aria-label="Commitment end time"
                  className="rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-1.5 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isBusy}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#17191C] bg-[#39E58C] px-3 py-2 text-xs font-semibold text-[#07110E] transition hover:bg-[#55EDA0]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Commitment</span>
              </button>
            </form>

            {commitments.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {commitments.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#F0F7F2]">{c.title}</p>
                      <p className="text-[11px] text-[#91A69A] tabular-nums">
                        {c.date ? c.date : `Every ${WEEKDAY_SHORT[c.weekday!]}`} ·{' '}
                        {formatTimeDisplay(c.startTime)} – {formatTimeDisplay(c.endTime)}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${c.title}`}
                      onClick={() => onDeleteCommitment(c.id)}
                      className="rounded-lg p-1 text-[#91A69A] hover:bg-rose-500/150/12 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </aside>
  );
}
