import type {
  CreateFixedCommitmentInput,
  CreateStudyTaskInput,
  PlannerBootstrapState,
  PlanningMode,
  ScheduledSession,
  ThemePreferences,
  Weekday,
  WeekdayAvailability,
} from '../../shared/types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return payload;
}

export const plannerApi = {
  fetchState(): Promise<PlannerBootstrapState> {
    return requestJson<PlannerBootstrapState>('/api/planner');
  },

  updatePreferences(prefs: {
    planningDate?: string;
    planningMode?: PlanningMode;
    themePreferences?: Partial<ThemePreferences>;
  }): Promise<{ state: PlannerBootstrapState }> {
    return requestJson('/api/preferences', {
      method: 'PATCH',
      body: JSON.stringify(prefs),
    });
  },

  createTask(input: CreateStudyTaskInput): Promise<{ state: PlannerBootstrapState }> {
    return requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateTask(
    id: string,
    patch: Partial<CreateStudyTaskInput>
  ): Promise<{ state: PlannerBootstrapState }> {
    return requestJson(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  deleteTask(id: string): Promise<{ state: PlannerBootstrapState }> {
    return requestJson(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  setTaskCompletion(
    id: string,
    params: { date: string; completed: boolean }
  ): Promise<{ state: PlannerBootstrapState }> {
    return requestJson(`/api/tasks/${encodeURIComponent(id)}/complete`, {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  updateAvailability(
    weekday: Weekday,
    patch: Partial<Omit<WeekdayAvailability, 'weekday' | 'updatedAt'>>
  ): Promise<{ state: PlannerBootstrapState }> {
    return requestJson(`/api/availability/${weekday}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  createCommitment(
    input: CreateFixedCommitmentInput
  ): Promise<{ state: PlannerBootstrapState }> {
    return requestJson('/api/commitments', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  deleteCommitment(id: string): Promise<{ state: PlannerBootstrapState }> {
    return requestJson(`/api/commitments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  generateSchedule(params: {
    planningDate: string;
    mode: PlanningMode;
    preserveCompleted?: boolean;
  }): Promise<{ state: PlannerBootstrapState }> {
    return requestJson('/api/schedule/generate', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  updateSession(
    id: string,
    patch: {
      date?: string;
      startTime?: string;
      endTime?: string;
      notes?: string;
      title?: string;
      status?: ScheduledSession['status'];
    }
  ): Promise<{ state: PlannerBootstrapState }> {
    return requestJson(`/api/sessions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  deleteSession(id: string): Promise<{ state: PlannerBootstrapState }> {
    return requestJson(`/api/sessions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  rescheduleTask(params: {
    taskId: string;
    sessionId?: string;
    date?: string;
    startTime?: string;
  }): Promise<{ state: PlannerBootstrapState }> {
    return requestJson('/api/schedule/reschedule', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  saveSchedule(name?: string): Promise<{ state: PlannerBootstrapState }> {
    return requestJson('/api/schedule/save', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  loadSavedSchedule(id: string): Promise<{ state: PlannerBootstrapState }> {
    return requestJson(`/api/schedule/saved/${encodeURIComponent(id)}/load`, {
      method: 'POST',
    });
  },

  deleteSavedSchedule(id: string): Promise<{ state: PlannerBootstrapState }> {
    return requestJson(`/api/schedule/saved/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
