import type { ScheduledSession, StudyTask } from '../../shared/types';

export type DerivedTaskStatus = 'pending' | 'completed' | 'skipped';

export function getTaskDerivedStatus(
  task: StudyTask,
  sessions: ScheduledSession[]
): {
  status: DerivedTaskStatus;
  taskSessions: ScheduledSession[];
  completedMinutes: number;
  scheduledToday: ScheduledSession[];
} {
  const taskSessions = sessions.filter((s) => s.kind === 'study' && s.taskId === task.id);
  const completedMinutes = taskSessions
    .filter((s) => s.status === 'completed')
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  let status: DerivedTaskStatus = 'pending';
  if (
    task.status === 'completed' ||
    (taskSessions.length > 0 && taskSessions.every((s) => s.status === 'completed')) ||
    completedMinutes >= task.estimatedMinutes
  ) {
    status = 'completed';
  } else if (taskSessions.length > 0 && taskSessions.every((s) => s.status === 'skipped')) {
    status = 'skipped';
  }

  return {
    status,
    taskSessions,
    completedMinutes,
    scheduledToday: taskSessions,
  };
}

export function getGreetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
