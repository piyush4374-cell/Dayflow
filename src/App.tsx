import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatDateShort } from '../shared/time';
import { DEFAULT_THEME_PREFERENCES } from '../shared/themes';
import type {
  AmbientThemeId,
  CreateCustomSlotInput,
  CreateDreamInput,
  CreateDreamMilestoneInput,
  CreateStudyTaskInput,
  PlannerBootstrapState,
  PlanningMode,
  ThemePreferences,
} from '../shared/types';
import { AllTasksPage } from './components/AllTasksPage';
import { AnalyticsPage } from './components/AnalyticsPage';
import { ComingSoonPage } from './components/ComingSoonPage';
import { CustomSlotModal, type SlotModalState } from './components/CustomSlotModal';
import { DreamCornerPage } from './components/DreamCornerPage';
import { FocusPage } from './components/FocusPage';
import { HeaderBar } from './components/HeaderBar';
import { MyDayPage } from './components/MyDayPage';
import { OverviewPage } from './components/OverviewPage';
import { SettingsPage } from './components/SettingsPage';
import { SidebarNav, type AppPage } from './components/SidebarNav';
import { SmartPlannerPage } from './components/SmartPlannerPage';
import { TaskFormModal, type TaskModalState } from './components/TaskFormModal';
import { plannerApi } from './lib/api';
import { PAGE_TRANSITION_VARIANTS, TOAST_VARIANTS } from './lib/motion';
import {
  applyThemePreferences,
  loadCachedThemePreferences,
  saveCachedThemePreferences,
} from './lib/themeEngine';

function parsePageSlug(raw: string): AppPage | null {
  const normalized = raw.trim().replace(/^[/#]+|[/]+$/g, '').toLowerCase();
  if (!normalized || normalized === 'overview') return 'overview';
  if (normalized === 'smart-planner' || normalized === 'my-timetable') return 'my-timetable';
  if (normalized === 'my-day') return 'my-day';
  if (normalized === 'all-tasks') return 'all-tasks';
  if (normalized === 'dream-corner') return 'dream-corner';
  if (normalized === 'projects') return 'projects';
  if (normalized === 'focus') return 'focus';
  if (normalized === 'analytics') return 'analytics';
  if (normalized === 'settings') return 'settings';
  return null;
}

function readInitialPage(): AppPage {
  if (typeof window !== 'undefined') {
    if (window.location.hash) {
      const fromHash = parsePageSlug(window.location.hash);
      if (fromHash) return fromHash;
    }
    if (window.location.pathname && window.location.pathname !== '/') {
      const fromPath = parsePageSlug(window.location.pathname);
      if (fromPath) return fromPath;
    }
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
  const [quickSlotModal, setQuickSlotModal] = useState<SlotModalState>(null);
  const [quickTaskModal, setQuickTaskModal] = useState<TaskModalState>(null);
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
    const syncFromLocation = () => setActivePage(readInitialPage());
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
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

  const handleChangeDate = async (nextDate: string) => {
    await runAction(() => plannerApi.updatePreferences({ planningDate: nextDate }));
  };

  const handleChangeMode = async (mode: PlanningMode) => {
    await runAction(() => plannerApi.updatePreferences({ planningMode: mode }));
  };

  const handlePersistThemePreferences = async (
    patch: Partial<ThemePreferences>,
    successMsg?: string
  ) => {
    const previous = savedThemePrefsRef.current;
    const nextPrefs: ThemePreferences = { ...previous, ...patch };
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

  // Custom Time Slot handlers
  const handleCreateSlot = async (input: CreateCustomSlotInput) => {
    setIsBusy(true);
    try {
      const res = await plannerApi.createSlot(input);
      setState(res.state);
      showToast('success', `Created slot "${input.name}".`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateSlot = async (id: string, patch: Partial<CreateCustomSlotInput>) => {
    setIsBusy(true);
    try {
      const res = await plannerApi.updateSlot(id, patch);
      setState(res.state);
      showToast('success', 'Updated time slot.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteSlot = async (id: string, taskAction: 'unassign' | 'delete') => {
    await runAction(
      () => plannerApi.deleteSlot(id, taskAction),
      taskAction === 'delete'
        ? 'Removed slot and permanently deleted its tasks.'
        : 'Removed slot (tasks moved to Unassigned).'
    );
  };

  // Task handlers
  const handleCreateTask = async (input: CreateStudyTaskInput) => {
    setIsBusy(true);
    try {
      const res = await plannerApi.createTask(input);
      setState(res.state);
      showToast('success', `Added "${input.title}".`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateTask = async (id: string, patch: Partial<CreateStudyTaskInput>) => {
    setIsBusy(true);
    try {
      const res = await plannerApi.updateTask(id, patch);
      setState(res.state);
      showToast('success', 'Updated task.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleMoveTask = async (taskId: string, slotId: string | null) => {
    await runAction(
      () => plannerApi.moveTask(taskId, { slotId }),
      slotId ? 'Moved task to time slot.' : 'Moved task to Unassigned.'
    );
  };

  const handleChangeTaskDay = async (taskId: string, nextDate: string | null) => {
    await runAction(
      () => plannerApi.updateTask(taskId, { scheduledDate: nextDate }),
      nextDate
        ? `Scheduled task for ${formatDateShort(nextDate)}.`
        : 'Cleared scheduled day for task.'
    );
  };

  const handleDeleteTask = async (id: string) => {
    await runAction(() => plannerApi.deleteTask(id), 'Permanently deleted task.');
  };

  const handleToggleTaskComplete = async (taskId: string, completed: boolean) => {
    if (!state) return;
    await runAction(
      () =>
        plannerApi.setTaskCompletion(taskId, {
          date: state.planningDate,
          completed,
        }),
      completed ? 'Marked task completed.' : 'Marked task pending.'
    );
  };

  // Dream Corner handlers
  const handleCreateDream = async (input: CreateDreamInput) => {
    setIsBusy(true);
    try {
      const res = await plannerApi.createDream(input);
      setState(res.state);
      showToast('success', `Added dream "${input.title}".`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateDream = async (id: string, patch: Partial<CreateDreamInput>) => {
    setIsBusy(true);
    try {
      const res = await plannerApi.updateDream(id, patch);
      setState(res.state);
      showToast('success', 'Updated dream.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSetDreamAchieved = async (id: string, achieved: boolean) => {
    await runAction(
      () => plannerApi.setDreamAchieved(id, achieved),
      achieved ? 'Dream achieved — congratulations!' : 'Dream reopened.'
    );
  };

  const handleDeleteDream = async (id: string) => {
    await runAction(() => plannerApi.deleteDream(id), 'Removed dream.');
  };

  const handleCreateMilestone = async (
    dreamId: string,
    input: string | CreateDreamMilestoneInput
  ) => {
    await runAction(() => plannerApi.createMilestone(dreamId, input), 'Added milestone.');
  };

  const handleUpdateMilestone = async (
    milestoneId: string,
    patch: Partial<CreateDreamMilestoneInput> & { completed?: boolean }
  ) => {
    await runAction(
      () => plannerApi.updateMilestone(milestoneId, patch),
      patch.completed === true
        ? 'Milestone achieved!'
        : patch.completed === false
          ? 'Milestone reopened.'
          : 'Updated milestone.'
    );
  };

  const handleToggleMilestone = async (milestoneId: string, completed: boolean) => {
    await handleUpdateMilestone(milestoneId, { completed });
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    await runAction(() => plannerApi.deleteMilestone(milestoneId), 'Removed milestone.');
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
              Syncing your timetable, tasks, dreams, and theme…
            </p>
          </div>
        </div>
      </div>
    );
  }

  const todaySlotCount = state.slots.filter((s) => s.date === state.planningDate).length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen overflow-x-clip text-df-ink">
        <AmbientStage />
        <div className="relative z-10 min-h-screen md:flex">
          <SidebarNav
            activePage={activePage}
            taskCount={state.tasks.length}
            todaySessionCount={todaySlotCount}
            onNavigate={handleNavigate}
          />

          <div className="min-w-0 flex-1">
            <HeaderBar
              activePage={activePage}
              planningDate={state.planningDate}
              planningMode={state.planningMode}
              isBusy={isBusy}
              onChangeDate={handleChangeDate}
              onChangeMode={handleChangeMode}
              onQuickAddSlot={() =>
                setQuickSlotModal({ mode: 'create', defaultDate: state.planningDate })
              }
              onQuickAddTask={() => setQuickTaskModal({ mode: 'create', defaultSlotId: null })}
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
                      toast.kind === 'error'
                        ? 'var(--df-danger-border)'
                        : 'var(--df-border-active)',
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
                    onOpenSmartPlanner={() => handleNavigate('my-timetable')}
                    onOpenDreamCorner={() => handleNavigate('dream-corner')}
                    onQuickAddSlot={() =>
                      setQuickSlotModal({ mode: 'create', defaultDate: state.planningDate })
                    }
                  />
                ) : activePage === 'my-day' ? (
                  <MyDayPage
                    state={state}
                    isBusy={isBusy}
                    onSelectDate={handleChangeDate}
                    onCreateSlot={handleCreateSlot}
                    onUpdateSlot={handleUpdateSlot}
                    onCreateTask={handleCreateTask}
                    onUpdateTask={handleUpdateTask}
                    onMoveTask={handleMoveTask}
                    onDeleteTask={handleDeleteTask}
                    onToggleTaskComplete={handleToggleTaskComplete}
                    onOpenSmartPlanner={() => handleNavigate('my-timetable')}
                  />
                ) : activePage === 'all-tasks' ? (
                  <AllTasksPage
                    state={state}
                    isBusy={isBusy}
                    onCreateTask={handleCreateTask}
                    onUpdateTask={handleUpdateTask}
                    onMoveTask={handleMoveTask}
                    onToggleTaskComplete={handleToggleTaskComplete}
                    onDeleteTask={handleDeleteTask}
                  />
                ) : activePage === 'dream-corner' ? (
                  <DreamCornerPage
                    dreams={state.dreams}
                    isBusy={isBusy}
                    onCreateDream={handleCreateDream}
                    onUpdateDream={handleUpdateDream}
                    onSetDreamAchieved={handleSetDreamAchieved}
                    onDeleteDream={handleDeleteDream}
                    onCreateMilestone={handleCreateMilestone}
                    onUpdateMilestone={handleUpdateMilestone}
                    onToggleMilestone={handleToggleMilestone}
                    onDeleteMilestone={handleDeleteMilestone}
                  />
                ) : activePage === 'projects' ? (
                  <ComingSoonPage
                    title="Projects"
                    subtitle="Structured multi-step initiatives & boards"
                    description="Organize larger goals into dedicated project spaces with milestones, linked timetable slots, and progress views — coming in a future DAYFLOW update."
                    highlights={[
                      'Dedicated workspaces grouping related tasks, deadlines, and notes',
                      'Direct integration with My Timetable custom time blocks',
                      'Real progress rollups powered by SQLite completion records',
                    ]}
                    onOpenTimetable={() => handleNavigate('my-timetable')}
                    onOpenAllTasks={() => handleNavigate('all-tasks')}
                    onOpenDreamCorner={() => handleNavigate('dream-corner')}
                  />
                ) : activePage === 'focus' ? (
                  <FocusPage
                    state={state}
                    isBusy={isBusy}
                    onCompleteTask={async (taskId) => {
                      await handleToggleTaskComplete(taskId, true);
                    }}
                    onOpenTimetable={() => handleNavigate('my-timetable')}
                  />
                ) : activePage === 'analytics' ? (
                  <AnalyticsPage state={state} />
                ) : activePage === 'settings' ? (
                  <SettingsPage
                    savedThemePreferences={savedThemePreferences}
                    activeThemePreferences={activeThemePreferences}
                    isBusy={isBusy}
                    onPreviewTheme={(themeId) => setPreviewThemeId(themeId)}
                    onRevertPreview={() => setPreviewThemeId(null)}
                    onApplyTheme={async (themeId) => {
                      await handlePersistThemePreferences(
                        { themeId },
                        'Theme applied and saved to DAYFLOW.'
                      );
                    }}
                    onUpdateAmbient={async (patch) => {
                      await handlePersistThemePreferences(patch);
                    }}
                    onResetDefault={async () => {
                      setPreviewThemeId(null);
                      await handlePersistThemePreferences(
                        DEFAULT_THEME_PREFERENCES,
                        'Reset to default Emerald Galaxy theme.'
                      );
                    }}
                  />
                ) : (
                  <SmartPlannerPage
                    state={state}
                    isBusy={isBusy}
                    onSelectDate={handleChangeDate}
                    onChangeMode={handleChangeMode}
                    onCreateSlot={handleCreateSlot}
                    onUpdateSlot={handleUpdateSlot}
                    onDeleteSlot={handleDeleteSlot}
                    onCreateTask={handleCreateTask}
                    onUpdateTask={handleUpdateTask}
                    onMoveTask={handleMoveTask}
                    onChangeTaskDay={handleChangeTaskDay}
                    onToggleTaskComplete={handleToggleTaskComplete}
                    onDeleteTask={handleDeleteTask}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <CustomSlotModal
            modal={quickSlotModal}
            isBusy={isBusy}
            onClose={() => setQuickSlotModal(null)}
            onCreateSlot={handleCreateSlot}
            onUpdateSlot={handleUpdateSlot}
          />

          <TaskFormModal
            modal={quickTaskModal}
            slots={state.slots}
            defaultDeadline={state.planningDate}
            isBusy={isBusy}
            onClose={() => setQuickTaskModal(null)}
            onSubmitCreate={handleCreateTask}
            onSubmitEdit={handleUpdateTask}
          />
        </div>
      </div>
    </MotionConfig>
  );
}

export default App;
