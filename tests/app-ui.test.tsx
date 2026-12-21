import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPlannerApp } from '../server/app';
import { PlannerDatabase } from '../server/db';
import { App } from '../src/App';
import { dispatchToExpressApp } from './test-helpers';

function setupLiveApiBackedFetch(db: PlannerDatabase) {
  window.scrollTo = vi.fn();
  const app = createPlannerApp(db);
  const originalFetch = globalThis.fetch;

  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.startsWith('/api/')) {
      return dispatchToExpressApp(
        app,
        init?.method ?? 'GET',
        url,
        typeof init?.body === 'string' ? init.body : undefined
      );
    }
    return originalFetch(input, init);
  });

  return () => {
    vi.unstubAllGlobals();
  };
}

describe('DAYFLOW UI End-to-End Integration & Refresh Persistence', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('supports flexible manual Smart Planner: arbitrary custom slots, task creation/move/complete/delete confirm, weekly view, and refresh persistence', async () => {
    const db = new PlannerDatabase(':memory:');
    const teardown = setupLiveApiBackedFetch(db);

    try {
      const firstMount = render(<App />);

      await waitFor(() => {
        expect(screen.getByText('Upcoming Time Slots')).toBeInTheDocument();
      });

      const primaryNav = screen.getByRole('navigation', { name: 'Primary navigation' });
      expect(within(primaryNav).getAllByRole('button').map((b) => b.textContent)).toEqual([
        expect.stringContaining('Overview'),
        expect.stringContaining('My Day'),
        expect.stringContaining('My Timetable'),
        expect.stringContaining('All Tasks'),
        expect.stringContaining('Dream Corner'),
        expect.stringContaining('Projects'),
        expect.stringContaining('Focus'),
        expect.stringContaining('Analytics'),
        expect.stringContaining('Settings'),
      ]);

      // Verify Projects Coming Soon, All Tasks, Focus, and Analytics routes work
      fireEvent.click(within(primaryNav).getByRole('button', { name: /Projects/i }));
      await waitFor(() => {
        expect(screen.getByText('Coming Soon')).toBeInTheDocument();
      });

      fireEvent.click(within(primaryNav).getByRole('button', { name: /All Tasks/i }));
      await waitFor(() => {
        expect(screen.getByText('Task Index')).toBeInTheDocument();
      });

      fireEvent.click(within(primaryNav).getByRole('button', { name: /Focus/i }));
      await waitFor(() => {
        expect(screen.getByText('Focus Session')).toBeInTheDocument();
      });

      fireEvent.click(within(primaryNav).getByRole('button', { name: /Analytics/i }));
      await waitFor(() => {
        expect(screen.getByText('Progress & Insights')).toBeInTheDocument();
      });

      // Navigate to My Timetable (replaces old Smart Planner)
      fireEvent.click(within(primaryNav).getByRole('button', { name: /My Timetable/i }));
      await waitFor(() => {
        expect(screen.getByText('Personal Productivity Timetable')).toBeInTheDocument();
      });

      // Create arbitrary custom time slot (07:00 - 08:15)
      fireEvent.click(screen.getByRole('button', { name: /^New Time Slot$/i }));
      fireEvent.change(screen.getByLabelText('Slot Name'), {
        target: { value: 'Morning Deep Focus' },
      });
      fireEvent.change(screen.getByLabelText('Start Time'), { target: { value: '07:00' } });
      fireEvent.change(screen.getByLabelText('End Time'), { target: { value: '08:15' } });
      fireEvent.click(screen.getByRole('button', { name: /^Create Slot$/i }));

      await waitFor(() => {
        expect(screen.getByText('Morning Deep Focus')).toBeInTheDocument();
        expect(screen.getByTestId('planner-slot-count')).toHaveTextContent('1');
      });

      // Add a task right inside Morning Deep Focus
      fireEvent.click(screen.getByRole('button', { name: 'Add task to Morning Deep Focus' }));
      fireEvent.change(screen.getByLabelText('Task Name'), {
        target: { value: 'Distributed Systems Notes' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Create Task$/i }));

      await waitFor(() => {
        expect(screen.getByText('Distributed Systems Notes')).toBeInTheDocument();
      });

      // Complete task and verify progress updates live
      fireEvent.click(
        screen.getByRole('button', { name: 'Mark "Distributed Systems Notes" completed' })
      );
      await waitFor(() => {
        expect(screen.getByTestId('planner-completion-pct')).toHaveTextContent('100%');
        expect(screen.getByTestId('planner-completed-count')).toHaveTextContent('1');
      });

      // Switch to Weekly view and back
      fireEvent.click(screen.getByRole('tab', { name: /^Weekly$/i }));
      expect(screen.getByText('Morning Deep Focus')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('tab', { name: /^Daily$/i }));

      // Simulate page refresh
      firstMount.unmount();
      render(<App />);
      await waitFor(() => {
        expect(screen.getByText('Morning Deep Focus')).toBeInTheDocument();
        expect(screen.getByTestId('planner-completion-pct')).toHaveTextContent('100%');
      });

      // Delete task permanently via confirmation modal
      fireEvent.click(
        screen.getByRole('button', { name: 'Delete task Distributed Systems Notes' })
      );
      const confirm = await screen.findByRole('alertdialog');
      fireEvent.click(within(confirm).getByRole('button', { name: /Delete Permanently/i }));

      await waitFor(() => {
        expect(screen.getByTestId('planner-completed-count')).toHaveTextContent('0');
        expect(screen.queryByRole('button', { name: 'Edit task Distributed Systems Notes' })).not.toBeInTheDocument();
      });
      // Completed-task history record remains preserved without leaving any active ghost task
      expect(screen.getByText('Distributed Systems Notes')).toBeInTheDocument();
    } finally {
      teardown();
      db.close();
    }
  }, 15000);

  it('supports My Day empty state, Escape modal close, add/edit/filter/complete/delete task with confirmation, and Dream Corner + Overview integration', async () => {
    const db = new PlannerDatabase(':memory:');
    const teardown = setupLiveApiBackedFetch(db);
    window.localStorage.clear();

    try {
      render(<App />);
      const primaryNav = await screen.findByRole('navigation', { name: 'Primary navigation' });
      fireEvent.click(within(primaryNav).getByRole('button', { name: /My Day/i }));

      await waitFor(() => {
        expect(screen.getByText('Your day is clear')).toBeInTheDocument();
      });

      // Escape-to-close accessible dialog check
      fireEvent.click(screen.getAllByRole('button', { name: /^Add Task$/i })[0]);
      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveAttribute('aria-modal', 'true');
      fireEvent.keyDown(document, { key: 'Escape' });
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });

      // Add a task on My Day
      fireEvent.click(screen.getAllByRole('button', { name: /^Add Task$/i })[0]);
      const addDialog = await screen.findByRole('dialog');
      fireEvent.change(within(addDialog).getByLabelText('Task Name'), {
        target: { value: 'Compiler Design Notes' },
      });
      fireEvent.change(within(addDialog).getByLabelText('Priority'), {
        target: { value: 'Urgent' },
      });
      fireEvent.click(within(addDialog).getByRole('button', { name: /Create Task/i }));

      await waitFor(() => {
        expect(screen.getByTestId('myday-total-tasks')).toHaveTextContent('1');
        expect(screen.getAllByText('Compiler Design Notes').length).toBeGreaterThanOrEqual(1);
      });

      // Mark task complete
      fireEvent.click(
        screen.getByRole('button', { name: 'Mark task Compiler Design Notes complete' })
      );
      await waitFor(() => {
        expect(screen.getByTestId('myday-completed-tasks')).toHaveTextContent('1');
      });

      // Navigate to Dream Corner and create a dream + milestone
      fireEvent.click(screen.getAllByRole('button', { name: /Dream Corner/i })[0]);
      await waitFor(() => {
        expect(screen.getByText(/Turn quiet ambitions/i)).toBeInTheDocument();
      });
      fireEvent.click(screen.getByRole('button', { name: /^Add Dream$/i }));
      fireEvent.change(screen.getByLabelText('Dream Title'), {
        target: { value: 'Build Portfolio App' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Create Dream$/i }));

      await waitFor(() => {
        expect(screen.getByText('Build Portfolio App')).toBeInTheDocument();
      });

      // Add and complete a milestone
      fireEvent.change(screen.getByLabelText('New milestone for Build Portfolio App'), {
        target: { value: 'Deploy live demo' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));
      await waitFor(() => {
        expect(screen.getByText('Deploy live demo')).toBeInTheDocument();
      });
      fireEvent.click(screen.getByText('Deploy live demo'));

      await waitFor(() => {
        expect(screen.getByTestId('dream-milestones-count')).toHaveTextContent('1/1');
      });

      // Verify Overview shows active dream and recently achieved milestone
      fireEvent.click(within(primaryNav).getByRole('button', { name: /Overview/i }));
      await waitFor(() => {
        expect(screen.getByText('Build Portfolio App')).toBeInTheDocument();
        expect(screen.getByText('Deploy live demo')).toBeInTheDocument();
      });
    } finally {
      teardown();
      db.close();
    }
  });

  it('supports Ambient Theme Studio live preview, Apply Theme persistence across refresh, ambient toggles, and Reset to Default', async () => {
    const db = new PlannerDatabase(':memory:');
    const teardown = setupLiveApiBackedFetch(db);
    window.localStorage.clear();

    try {
      const firstMount = render(<App />);
      await waitFor(() => {
        expect(screen.getByText('Upcoming Time Slots')).toBeInTheDocument();
      });

      fireEvent.click(screen.getAllByRole('button', { name: /Settings/i })[0]);
      await waitFor(() => {
        expect(screen.getByText('Ambient Theme Studio')).toBeInTheDocument();
      });

      for (const id of [
        'emerald-galaxy',
        'midnight-ocean',
        'aurora',
        'sunset',
        'arctic',
        'minimal',
      ]) {
        expect(screen.getByTestId(`theme-card-${id}`)).toBeInTheDocument();
      }

      fireEvent.click(screen.getByRole('button', { name: 'Preview Arctic theme' }));
      await waitFor(() => {
        expect(document.documentElement.dataset.theme).toBe('arctic');
      });

      fireEvent.click(screen.getByRole('button', { name: /Revert to Emerald Galaxy/i }));
      await waitFor(() => {
        expect(document.documentElement.dataset.theme).toBe('emerald-galaxy');
      });

      const oceanCard = screen.getByTestId('theme-card-midnight-ocean');
      fireEvent.click(within(oceanCard).getByRole('button', { name: /^Apply Theme$/i }));
      await waitFor(() => {
        expect(screen.getByTestId('theme-active-badge-midnight-ocean')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /^High$/i }));
      fireEvent.click(screen.getByRole('switch', { name: 'Toggle background animation' }));
      fireEvent.click(screen.getByRole('switch', { name: 'Toggle background effects' }));

      await waitFor(() => {
        expect(document.documentElement.dataset.glow).toBe('high');
        expect(document.documentElement.dataset.animation).toBe('off');
        expect(document.documentElement.dataset.effects).toBe('off');
      });

      firstMount.unmount();
      window.localStorage.clear();
      render(<App />);

      await waitFor(() => {
        expect(document.documentElement.dataset.theme).toBe('midnight-ocean');
        expect(document.documentElement.dataset.glow).toBe('high');
        expect(document.documentElement.dataset.animation).toBe('off');
        expect(document.documentElement.dataset.effects).toBe('off');
      });

      fireEvent.click(screen.getByRole('button', { name: /Reset to Default/i }));
      await waitFor(() => {
        expect(document.documentElement.dataset.theme).toBe('emerald-galaxy');
        expect(document.documentElement.dataset.glow).toBe('medium');
        expect(document.documentElement.dataset.animation).toBe('on');
        expect(document.documentElement.dataset.effects).toBe('on');
      });
    } finally {
      teardown();
      db.close();
    }
  });
});
