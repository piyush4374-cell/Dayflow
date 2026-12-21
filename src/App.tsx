import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addDaysIso, minutesToTime, timeToMinutes } from '../shared/time';
import { DEFAULT_THEME_PREFERENCES } from '../shared/themes';
import type {
  AmbientThemeId,
  CreateFixedCommitmentInput,
  CreateStudyTaskInput,
  PlannerBootstrapState,
  PlanningMode,
  ScheduledSession,
  ThemePreferences,
  UnscheduledTaskReason,
  Weekday,
  WeekdayAvailability,
} from '../shared/types';
import { HeaderBar } from './components/HeaderBar';
import { InsightsColumn } from './components/InsightsColumn';
import { MyDayPage } from './components/MyDayPage';
import { OverviewPage } from './components/OverviewPage';
import { SessionEditorModal, type SessionModalState } from './components/SessionEditorModal';
import { SettingsPage } from './components/SettingsPage';
import { SidebarNav, type AppPage } from './components/SidebarNav';
import { TaskStudioColumn } from './components/TaskStudioColumn';
import { TimetableCanvas, type TimetableView } from './components/TimetableCanvas';
import { plannerApi } from './lib/api';
import { PAGE_TRANSITION_VARIANTS, TOAST_VARIANTS } from './lib/motion';
import {
  applyThemePreferences,
  loadCachedThemePreferences,
  saveCachedThemePreferences,
} from './lib/themeEngine';

function readInitialPage(): AppPage {
  if (typeof window !== 'undefined') {
    if (window.location.hash === '#smart-planner') return 'smart-planner';
    if (window.location.hash === '#my-day') return 'my-day';
    if (window.location.hash === '#settings') return 'settings';
  }
  return 'overview';
}

interface ToastMessage {
  kind: 'success' | 'error';
  text: string;
}

function AmbientStage() {
  return (
    <div className="df-ambient-canvas" aria-hidden="true">
      <div className="df-ambient-bloom df-ambient-bloom--workspace" />
      <div className="df-ambient-bloom df-ambient-bloom--canopy" />
      <div className="df-ambient-bloom df-ambient-bloom--depth" />
      <div className="df-ambient-vignette" />
    </div>
  );
}

export function App() {
  const [state, setState] = useState<PlannerBootstrapState | null>(null);
  const [activePage, setActivePage] = useState<AppPage>(readInitialPage);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [view, setView] = useState<TimetableView>('timeline');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [modal, setModal] = useState<SessionModalState>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [savedThemePreferences, setSavedThemePreferences] = useState<ThemePreferences>(
    loadCachedThemePreferences
  );
  const savedThemePrefsRef = useRef<ThemePreferences>(savedThemePreferences);
  const themeSaveSeqRef = useRef(0);
  const [previewThemeId, setPreviewThemeId] = useState<AmbientThemeId | null>(null);

  useEffect(() => {
    savedThemePrefsRef.current = savedThemePreferences;
  }, [savedThemePreferences]);

  const activeThemePreferences = useMemo<ThemePreferences>(
    () =>
      previewThemeId
        ? { ...savedThemePreferences, themeId: previewThemeId }
        : savedThemePreferences,
    [savedThemePreferences, previewThemeId]
  );

  useEffect(() => {
    applyThemePreferences(activeThemePreferences);
  }, [activeThemePreferences]);

  const handleNavigate = useCallback((page: AppPage) => {
    setActivePage(page);
    if (typeof window !== 'undefined') {
      window.location.hash = `#${page}`;
      window.scrollTo?.({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setActivePage(readInitialPage());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = useCallback((kind: ToastMessage['kind'], text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadInitialState = useCallback(async () => {
    try {
      const data = await plannerApi.fetchState();
      setState(data);
      if (data.themePreferences) {
        setSavedThemePreferences(data.themePreferences);
        saveCachedThemePreferences(data.themePreferences);
      }
      if (data.planningMode === 'weekly') {
        setView('weekly');
      }
    } catch (err) {
      showToast('error', (err as Error).message || 'Failed to load DAYFLOW data.');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadInitialState();
  }, [loadInitialState]);

  const runAction = useCallback(
    async (action: () => Promise<{ state: PlannerBootstrapState }>, successMsg?: string) => {
      setIsBusy(true);
      try {
        const result = await action();
        setState(result.state);
        if (successMsg) showToast('success', successMsg);
        return true;
      } catch (err) {
        showToast('error', (err as Error).message || 'Action failed.');
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [showToast]
  );

  const selectedSession = useMemo(() => {
    if (!state || !selectedSessionId) return null;
    return state.activeSchedule.sessions.find((s) => s.id === selectedSessionId) ?? null;
  }, [state, selectedSessionId]);

  const handleChangeDate = async (nextDate: string) => {
    await runAction(() => plannerApi.updatePreferences({ planningDate: nextDate }));
  };

  const handleChangeMode = async (mode: PlanningMode) => {
    if (mode === 'weekly') {
      setView('weekly');
    } else if (view === 'weekly') {
      setView('timeline');
    }
    await runAction(() => plannerApi.updatePreferences({ planningMode: mode }));
  };

  const handlePersistThemePreferences = async (
    patch: Partial<ThemePreferences>,
    successMsg?: string
  ) => {
    const previous = savedThemePrefsRef.current;
    const nextPrefs: ThemePreferences = {
      ...previous,
      ...patch,
    };
    const seq = ++themeSaveSeqRef.current;
    savedThemePrefsRef.current = nextPrefs;
    setSavedThemePreferences(nextPrefs);
    saveCachedThemePreferences(nextPrefs);
    if (patch.themeId) {
      setPreviewThemeId(null);
    }
    try {
      const res = await plannerApi.updatePreferences({ themePreferences: patch });
      if (seq === themeSaveSeqRef.current) {
        savedThemePrefsRef.current = res.state.themePreferences;
        setSavedThemePreferences(res.state.themePreferences);
        saveCachedThemePreferences(res.state.themePreferences);
        setState(res.state);
      }
      if (successMsg) showToast('success', successMsg);
    } catch (err) {
      if (seq === themeSaveSeqRef.current) {
        savedThemePrefsRef.current = previous;
        setSavedThemePreferences(previous);
        saveCachedThemePreferences(previous);
      }
      showToast('error', (err as Error).message || 'Failed to save theme settings.');
    }
  };

  const handleApplyTheme = async (themeId: AmbientThemeId) => {
    await handlePersistThemePreferences(
      { themeId },
      'Theme applied and saved to DAYFLOW.'
    );
  };

  const handleUpdateAmbient = async (patch: Partial<Omit<ThemePreferences, 'themeId'>>) => {
    await handlePersistThemePreferences(patch);
  };

  const handleResetTheme = async () => {
    setPreviewThemeId(null);
    await handlePersistThemePreferences(
      DEFAULT_THEME_PREFERENCES,
      'Reset to default Emerald Galaxy theme.'
    );
  };

  const handleGenerate = async () => {
    if (!state) return;
    await runAction(
      () =>
        plannerApi.generateSchedule({
          planningDate: state.planningDate,
          mode: state.planningMode,
          preserveCompleted: true,
        }),
      `Generated ${state.planningMode} study timetable.`
    );
  };

  const handleSaveSchedule = async (name?: string) => {
    await runAction(() => plannerApi.saveSchedule(name), 'Saved schedule snapshot.');
  };

  const handleCreateTask = async (input: CreateStudyTaskInput) => {
    setIsBusy(true);
    try {
      const res = await plannerApi.createTask(input);
      setState(res.state);
      showToast('success', `Added "${input.title}" to queue.`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateTask = async (id: string, patch: Partial<CreateStudyTaskInput>) => {
    setIsBusy(true);
    try {
      const res = await plannerApi.updateTask(id, patch);
      setState(res.state);
      showToast('success', 'Updated study task.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteTask = async (id: string) => {
    await runAction(() => plannerApi.deleteTask(id), 'Deleted task from queue.');
  };

  const handleUpdateAvailability = async (
    weekday: Weekday,
    patch: Partial<Omit<WeekdayAvailability, 'weekday' | 'updatedAt'>>
  ) => {
    setIsBusy(true);
    try {
      const res = await plannerApi.updateAvailability(weekday, patch);
      setState(res.state);
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreateCommitment = async (input: CreateFixedCommitmentInput) => {
    setIsBusy(true);
    try {
      const res = await plannerApi.createCommitment(input);
      setState(res.state);
      showToast('success', `Added commitment "${input.title}".`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteCommitment = async (id: string) => {
    await runAction(() => plannerApi.deleteCommitment(id), 'Removed commitment.');
  };

  const handleToggleTaskComplete = async (taskId: string, completed: boolean) => {
    if (!state) return;
    await runAction(
      () =>
        plannerApi.setTaskCompletion(taskId, {
          date: state.planningDate,
          completed,
        }),
      completed ? 'Marked task completed.' : 'Reopened task.'
    );
  };

  const handleRescheduleTaskFromMyDay = async (taskId: string, sessionId?: string) => {
    if (!state) return;
    await runAction(
      () =>
        plannerApi.rescheduleTask({
          taskId,
          sessionId,
          date: state.planningDate,
        }),
      'Rescheduled task to next available slot.'
    );
  };

  const handleToggleComplete = async (session: ScheduledSession) => {
    const nextStatus = session.status === 'completed' ? 'planned' : 'completed';
    await runAction(
      () => plannerApi.updateSession(session.id, { status: nextStatus }),
      nextStatus === 'completed' ? `Completed "${session.title}".` : `Reopened "${session.title}".`
    );
  };

  const handleSkipSession = async (session: ScheduledSession) => {
    await runAction(
      () => plannerApi.updateSession(session.id, { status: 'skipped' }),
      `Skipped "${session.title}".`
    );
  };

  const handleMoveSessionMinutes = async (session: ScheduledSession, deltaMinutes: number) => {
    const nextStartMin = timeToMinutes(session.startTime) + deltaMinutes;
    const nextEndMin = timeToMinutes(session.endTime) + deltaMinutes;
    if (nextStartMin < 0 || nextEndMin > 24 * 60) {
      showToast('error', 'Cannot move session outside the day boundaries.');
      return;
    }
    await runAction(
      () =>
        plannerApi.updateSession(session.id, {
          startTime: minutesToTime(nextStartMin),
          endTime: minutesToTime(nextEndMin),
        }),
      `Moved "${session.title}" to ${minutesToTime(nextStartMin)}.`
    );
  };

  const handleRescheduleSession = async (session: ScheduledSession) => {
    if (!session.taskId) return;
    await runAction(
      () =>
        plannerApi.rescheduleTask({
          taskId: session.taskId!,
          sessionId: session.id,
        }),
      `Rescheduled "${session.title}" to next open slot.`
    );
  };

  const handleDeleteSessionOnly = async (session: ScheduledSession) => {
    await runAction(
      () => plannerApi.deleteSession(session.id),
      `Removed session from timetable (original task preserved).`
    );
    if (selectedSessionId === session.id) {
      setSelectedSessionId(null);
    }
  };

  const handleAutoAddUnscheduled = async (taskId: string) => {
    await runAction(
      () => plannerApi.rescheduleTask({ taskId }),
      'Placed unscheduled task into next available slot.'
    );
  };

  const handleManualAddUnscheduled = (item: UnscheduledTaskReason) => {
    if (!state) return;
    const task = state.tasks.find((t) => t.id === item.taskId);
    if (!task) return;
    setModal({ mode: 'add-unscheduled', task, unscheduled: item });
  };

  const handleEnableSplitAndRegenerate = async (taskId: string) => {
    if (!state) return;
    setIsBusy(true);
    try {
      await plannerApi.updateTask(taskId, { allowSplit: true });
      const res = await plannerApi.generateSchedule({
        planningDate: state.planningDate,
        mode: state.planningMode,
        preserveCompleted: true,
      });
      setState(res.state);
      showToast('success', 'Enabled task splitting and regenerated timetable.');
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleLoadSampleData = async () => {
    if (!state) return;
    const baseDate = state.planningDate;
    setIsBusy(true);
    try {
      await plannerApi.createCommitment({
        title: 'Systems Architecture Lecture',
        date: baseDate,
        startTime: '11:30',
        endTime: '12:30',
        category: 'Lecture',
      });

      const sampleTasks: CreateStudyTaskInput[] = [
        {
          title: 'Graph Algorithms & Shortest Paths',
          description: 'Review Dijkstra, Bellman-Ford, and solve 4 timed problems.',
          category: 'Algorithms',
          estimatedMinutes: 90,
          priority: 'Urgent',
          deadline: baseDate,
          preferredTime: 'Morning',
          difficulty: 'Hard',
          allowSplit: true,
        },
        {
          title: 'Linear Algebra Eigenvalue Proofs',
          description: 'Complete Chapter 5 problem set and verify diagonalization proofs.',
          category: 'Mathematics',
          estimatedMinutes: 75,
          priority: 'High',
          deadline: addDaysIso(baseDate, 1),
          preferredTime: 'Afternoon',
          difficulty: 'Medium',
          allowSplit: true,
        },
        {
          title: 'Research Paper Reading & Synthesis',
          description: 'Annotate attention mechanisms paper and write key takeaways.',
          category: 'Reading & Notes',
          estimatedMinutes: 60,
          priority: 'Medium',
          deadline: addDaysIso(baseDate, 2),
          preferredTime: 'Evening',
          difficulty: 'Easy',
          allowSplit: false,
        },
        {
          title: 'Physics Lab Pre-Briefing Prep',
          description: 'Fixed prep block before lab check-in.',
          category: 'Physics',
          estimatedMinutes: 45,
          priority: 'High',
          deadline: baseDate,
          preferredTime: 'Afternoon',
          difficulty: 'Medium',
          fixedStartTime: '15:00',
          fixedDate: baseDate,
          allowSplit: false,
        },
      ];

      for (const task of sampleTasks) {
        await plannerApi.createTask(task);
      }

      const generated = await plannerApi.generateSchedule({
        planningDate: baseDate,
        mode: state.planningMode,
        preserveCompleted: false,
      });
      setState(generated.state);
      showToast('success', 'Loaded sample study tasks and generated timetable.');
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  if (isLoading || !state) {
    return (
      <div className="relative flex min-h-screen items-center justify-center p-6">
        <AmbientStage />
        <div className="df-card relative z-10 flex flex-col items-center gap-3 rounded-2xl px-8 py-6 text-center">
          <div className="df-btn-primary flex h-10 w-10 items-center justify-center rounded-xl">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
          <div>
            <p className="font-display text-sm font-semibold text-df-ink">Loading DAYFLOW</p>
            <p className="mt-0.5 text-xs text-df-muted">
              Syncing tasks, timetable, and focus history…
            </p>
          </div>
        </div>
      </div>
    );
  }

  const todayStudySessionCount = state.activeSchedule.sessions.filter(
    (s) => s.date === state.planningDate && s.kind === 'study'
  ).length;

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative min-h-screen overflow-x-clip text-df-ink">
      <AmbientStage />
      <div className="relative z-10 min-h-screen lg:flex">
      <SidebarNav
        activePage={activePage}
        taskCount={state.tasks.length}
        todaySessionCount={todayStudySessionCount}
        onNavigate={handleNavigate}
      />

      <div className="min-w-0 flex-1">
        <HeaderBar
          activePage={activePage}
          planningDate={state.planningDate}
          planningMode={state.planningMode}
          hasGeneratedSessions={state.activeSchedule.sessions.some((s) => s.kind === 'study')}
          isBusy={isBusy}
          onChangeDate={handleChangeDate}
          onChangeMode={handleChangeMode}
          onGenerate={handleGenerate}
          onSaveSchedule={() => void handleSaveSchedule()}
        />

        {/* Toast Notification */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key={`${toast.kind}-${toast.text}`}
              role={toast.kind === 'error' ? 'alert' : 'status'}
              aria-live={toast.kind === 'error' ? 'assertive' : 'polite'}
              variants={TOAST_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              className="df-modal-glass fixed right-5 bottom-5 z-50 flex max-w-sm items-center gap-2.5 overflow-hidden rounded-2xl px-4 py-3 text-xs font-medium"
              style={{
                borderColor:
                  toast.kind === 'error' ? 'var(--df-danger-border)' : 'var(--df-border-active)',
              }}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                  toast.kind === 'error'
                    ? 'bg-[var(--df-danger-bg)] text-[var(--df-danger-text)]'
                    : 'bg-df-accent/14 text-df-accent'
                }`}
              >
                {toast.kind === 'error' ? (
                  <AlertCircle className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
              </span>
              <span className="text-df-ink">{toast.text}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setToast(null)}
                className="ml-1 rounded-md p-1 text-df-muted transition hover:bg-df-elevated hover:text-df-ink active:scale-90"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <span
                aria-hidden="true"
                className="df-toast-progress absolute inset-x-0 bottom-0 h-[2px]"
                style={{
                  backgroundColor:
                    toast.kind === 'error' ? 'var(--df-danger-text)' : 'var(--df-accent)',
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div
            key={activePage}
            variants={PAGE_TRANSITION_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            {activePage === 'overview' ? (
              <OverviewPage
                state={state}
                isBusy={isBusy}
                onOpenSmartPlanner={() => handleNavigate('smart-planner')}
                onGeneratePlan={handleGenerate}
                onLoadSampleData={handleLoadSampleData}
                onToggleComplete={handleToggleComplete}
              />
            ) : activePage === 'my-day' ? (
              <MyDayPage
                state={state}
                isBusy={isBusy}
                onCreateTask={handleCreateTask}
                onUpdateTask={handleUpdateTask}
                onDeleteTask={handleDeleteTask}
                onToggleTaskComplete={handleToggleTaskComplete}
                onRescheduleTask={handleRescheduleTaskFromMyDay}
                onRescheduleUnfinished={handleGenerate}
                onEditSession={(session) => setModal({ mode: 'edit', session })}
                onOpenSmartPlanner={() => handleNavigate('smart-planner')}
              />
            ) : activePage === 'settings' ? (
              <SettingsPage
                savedThemePreferences={savedThemePreferences}
                activeThemePreferences={activeThemePreferences}
                isBusy={isBusy}
                onPreviewTheme={(themeId) => setPreviewThemeId(themeId)}
                onRevertPreview={() => setPreviewThemeId(null)}
                onApplyTheme={handleApplyTheme}
                onUpdateAmbient={handleUpdateAmbient}
                onResetDefault={handleResetTheme}
              />
            ) : (
              /* Three-Column Soft Minimal DAYFLOW Smart Planner Workspace */
              <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 px-4 py-5 sm:px-6 xl:grid-cols-[308px_minmax(0,1fr)_296px] 2xl:grid-cols-[340px_minmax(0,1fr)_320px]">
                <TaskStudioColumn
                  tasks={state.tasks}
                  availability={state.availability}
                  commitments={state.commitments}
                  planningDate={state.planningDate}
                  isBusy={isBusy}
                  onChangePlanningDate={handleChangeDate}
                  onCreateTask={handleCreateTask}
                  onUpdateTask={handleUpdateTask}
                  onDeleteTask={handleDeleteTask}
                  onUpdateAvailability={handleUpdateAvailability}
                  onCreateCommitment={handleCreateCommitment}
                  onDeleteCommitment={handleDeleteCommitment}
                  onLoadSampleData={handleLoadSampleData}
                />

                <TimetableCanvas
                  view={view}
                  planningDate={state.planningDate}
                  schedule={state.activeSchedule}
                  tasks={state.tasks}
                  availability={state.availability}
                  selectedSessionId={selectedSessionId}
                  isBusy={isBusy}
                  onChangeView={setView}
                  onSelectDate={handleChangeDate}
                  onSelectSession={(session) => setSelectedSessionId(session.id)}
                  onGenerate={handleGenerate}
                  onToggleComplete={handleToggleComplete}
                  onSkipSession={handleSkipSession}
                  onEditSession={(session) => setModal({ mode: 'edit', session })}
                  onMoveSessionMinutes={handleMoveSessionMinutes}
                  onRescheduleSession={handleRescheduleSession}
                  onDeleteSessionOnly={handleDeleteSessionOnly}
                  onAutoAddUnscheduled={handleAutoAddUnscheduled}
                  onManualAddUnscheduled={handleManualAddUnscheduled}
                  onEnableSplitAndRegenerate={handleEnableSplitAndRegenerate}
                />

                <InsightsColumn
                  planningDate={state.planningDate}
                  schedule={state.activeSchedule}
                  savedSchedules={state.savedSchedules}
                  completionHistory={state.completionHistory}
                  selectedSession={selectedSession}
                  isBusy={isBusy}
                  onSaveSnapshot={handleSaveSchedule}
                  onLoadSnapshot={async (id) => {
                    await runAction(
                      () => plannerApi.loadSavedSchedule(id),
                      'Restored saved schedule.'
                    );
                  }}
                  onDeleteSnapshot={async (id) => {
                    await runAction(
                      () => plannerApi.deleteSavedSchedule(id),
                      'Deleted saved snapshot.'
                    );
                  }}
                  onEditSession={(session) => setModal({ mode: 'edit', session })}
                  onToggleComplete={handleToggleComplete}
                  onSkipSession={handleSkipSession}
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <SessionEditorModal
        modal={modal}
        defaultDate={state.planningDate}
        isBusy={isBusy}
        onClose={() => setModal(null)}
        onSaveEdit={async (sessionId, patch) => {
          setIsBusy(true);
          try {
            const res = await plannerApi.updateSession(sessionId, patch);
            setState(res.state);
            showToast('success', 'Updated scheduled session.');
          } finally {
            setIsBusy(false);
          }
        }}
        onAddUnscheduled={async (params) => {
          setIsBusy(true);
          try {
            const res = await plannerApi.rescheduleTask(params);
            setState(res.state);
            showToast('success', 'Added task to timetable.');
          } finally {
            setIsBusy(false);
          }
        }}
        onAutoReschedule={async (taskId, sessionId) => {
          setIsBusy(true);
          try {
            const res = await plannerApi.rescheduleTask({ taskId, sessionId });
            setState(res.state);
            showToast('success', 'Auto-scheduled into next open slot.');
          } finally {
            setIsBusy(false);
          }
        }}
        onDeleteSession={handleDeleteSessionOnly}
      />
      </div>
    </div>
    </MotionConfig>
  );
}

export default App;
