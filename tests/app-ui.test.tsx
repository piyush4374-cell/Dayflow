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
      const primaryLabels = within(primaryNav).getAllByRole('button').map((b) => b.textContent);
      expect(primaryLabels).toEqual([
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
      expect(primaryLabels.some((t) => t?.includes('Smart Planner'))).toBe(false);

      const mobileNav = screen.getByRole('navigation', { name: 'Mobile navigation' });
      expect(within(mobileNav).getAllByRole('button')).toHaveLength(9);

      // Verify Projects Coming Soon, All Tasks, Focus, Analytics, Dream Corner, and Settings routes work & update aria-current
      const projectsBtn = within(primaryNav).getByRole('button', { name: /Projects/i });
      fireEvent.click(projectsBtn);
      await waitFor(() => {
        expect(screen.getByText('Coming Soon')).toBeInTheDocument();
        expect(projectsBtn).toHaveAttribute('aria-current', 'page');
      });

      const allTasksBtn = within(primaryNav).getByRole('button', { name: /All Tasks/i });
      fireEvent.click(allTasksBtn);
      await waitFor(() => {
        expect(screen.getByText('Task Index')).toBeInTheDocument();
        expect(allTasksBtn).toHaveAttribute('aria-current', 'page');
      });

      const focusBtn = within(primaryNav).getByRole('button', { name: /Focus/i });
      fireEvent.click(focusBtn);
      await waitFor(() => {
        expect(screen.getByText('Focus Session')).toBeInTheDocument();
        expect(focusBtn).toHaveAttribute('aria-current', 'page');
      });

      const analyticsBtn = within(primaryNav).getByRole('button', { name: /Analytics/i });
      fireEvent.click(analyticsBtn);
      await waitFor(() => {
        expect(screen.getByText('Progress & Insights')).toBeInTheDocument();
        expect(analyticsBtn).toHaveAttribute('aria-current', 'page');
      });

      // Navigate to My Timetable (replaces old Smart Planner)
      const timetableBtn = within(primaryNav).getByRole('button', { name: /My Timetable/i });
      fireEvent.click(timetableBtn);
      await waitFor(() => {
        expect(screen.getByText('Personal Productivity Timetable')).toBeInTheDocument();
        expect(timetableBtn).toHaveAttribute('aria-current', 'page');
      });

      // Create two arbitrary custom time slots out of order (12:15-12:50 first, then 07:00-08:15)
      fireEvent.click(screen.getAllByRole('button', { name: /^Create Time Slot$/i })[0]);
      fireEvent.change(screen.getByLabelText('Slot Name'), {
        target: { value: 'Midday Sprint' },
      });
      fireEvent.change(screen.getByLabelText('Start Time'), { target: { value: '12:15' } });
      fireEvent.change(screen.getByLabelText('End Time'), { target: { value: '12:50' } });
      fireEvent.change(screen.getByLabelText('Description (optional)'), {
        target: { value: 'Quick check-in block' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Create Slot$/i }));

      await waitFor(() => {
        expect(screen.getByText('Midday Sprint')).toBeInTheDocument();
        expect(screen.getByTestId('planner-slot-count')).toHaveTextContent('1');
      });

      fireEvent.click(screen.getAllByRole('button', { name: /^Create Time Slot$/i })[0]);
      fireEvent.change(screen.getByLabelText('Slot Name'), {
        target: { value: 'Morning Deep Focus' },
      });
      fireEvent.change(screen.getByLabelText('Start Time'), { target: { value: '07:00' } });
      fireEvent.change(screen.getByLabelText('End Time'), { target: { value: '08:15' } });
      fireEvent.click(screen.getByRole('button', { name: /^Create Slot$/i }));

      await waitFor(() => {
        expect(screen.getByText('Morning Deep Focus')).toBeInTheDocument();
        expect(screen.getByTestId('planner-slot-count')).toHaveTextContent('2');
      });

      // Verify chronological order (07:00 Morning Deep Focus renders before 12:15 Midday Sprint)
      const headings = screen.getAllByRole('heading', { level: 3 }).map((el) => el.textContent);
      expect(headings.indexOf('Morning Deep Focus')).toBeLessThan(
        headings.indexOf('Midday Sprint')
      );

      // Add a task right inside Morning Deep Focus
      fireEvent.click(screen.getByRole('button', { name: 'Add task to Morning Deep Focus' }));
      fireEvent.change(screen.getByLabelText('Task Name'), {
        target: { value: 'Distributed Systems Notes' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Create Task$/i }));

      await waitFor(() => {
        expect(screen.getByText('Distributed Systems Notes')).toBeInTheDocument();
        expect(screen.getByTestId('planner-total-tasks')).toHaveTextContent('1');
        expect(screen.getByTestId('planner-remaining-count')).toHaveTextContent('1');
      });

      // Complete task and verify progress updates live
      fireEvent.click(
        screen.getByRole('button', { name: 'Mark "Distributed Systems Notes" completed' })
      );
      await waitFor(() => {
        expect(screen.getByTestId('planner-completion-pct')).toHaveTextContent('100%');
        expect(screen.getByTestId('planner-completed-count')).toHaveTextContent('1');
        expect(screen.getByTestId('planner-remaining-count')).toHaveTextContent('0');
      });

      // Undo completion and verify stats return to pending
      fireEvent.click(
        screen.getByRole('button', { name: 'Undo Distributed Systems Notes' })
      );
      await waitFor(() => {
        expect(screen.getByTestId('planner-completion-pct')).toHaveTextContent('0%');
        expect(screen.getByTestId('planner-completed-count')).toHaveTextContent('0');
        expect(screen.getByTestId('planner-remaining-count')).toHaveTextContent('1');
      });

      // Mark completed again before reload check
      fireEvent.click(
        screen.getByRole('button', { name: 'Mark "Distributed Systems Notes" completed' })
      );
      await waitFor(() => {
        expect(screen.getByTestId('planner-completion-pct')).toHaveTextContent('100%');
      });

      // Mon-Sun strip navigation exists
      const weekNav = screen.getByLabelText('Monday to Sunday navigation');
      expect(within(weekNav).getByRole('button', { name: 'Previous week' })).toBeInTheDocument();
      expect(within(weekNav).getByRole('button', { name: 'Next week' })).toBeInTheDocument();

      // Switch to Weekly view and back
      fireEvent.click(screen.getByRole('tab', { name: /^Weekly$/i }));
      expect(screen.getByText('Morning Deep Focus')).toBeInTheDocument();
      expect(screen.getByText('Midday Sprint')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('tab', { name: /^Daily$/i }));

      // Simulate page refresh
      firstMount.unmount();
      render(<App />);
      await waitFor(() => {
        expect(screen.getByText('Morning Deep Focus')).toBeInTheDocument();
        expect(screen.getByTestId('planner-completion-pct')).toHaveTextContent('100%');
      });

      // Change task's scheduled day to 2026-12-22 via inline Day picker and verify it stays preserved
      fireEvent.change(
        screen.getByLabelText('Change scheduled day for Distributed Systems Notes'),
        { target: { value: '2026-12-22' } }
      );
      await waitFor(() => {
        expect(screen.getByTestId('planner-total-tasks')).toHaveTextContent('0');
      });

      // Jump to 2026-12-22 using Mon-Sun navigation strip if in view, verify task is scheduled there
      const nextDayBtn = screen.queryByTestId('week-day-2026-12-22');
      if (nextDayBtn) {
        fireEvent.click(nextDayBtn);
        await waitFor(() => {
          expect(screen.getByTestId('planner-total-tasks')).toHaveTextContent('1');
        });
      }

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
      // Completed/reopened history records remain preserved (completed, reopened, completed) without any active ghost task
      expect(screen.getAllByText('Distributed Systems Notes')).toHaveLength(3);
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

      // Navigate to Dream Corner and create a dream with motivation + milestone
      fireEvent.click(screen.getAllByRole('button', { name: /Dream Corner/i })[0]);
      await waitFor(() => {
        expect(screen.getByText('Your dreams deserve a plan.')).toBeInTheDocument();
      });
      fireEvent.click(screen.getByRole('button', { name: /^Add Dream$/i }));
      fireEvent.change(screen.getByLabelText('Dream Title'), {
        target: { value: 'Build Portfolio App' },
      });
      fireEvent.change(screen.getByLabelText('Personal Motivation / Reason'), {
        target: { value: 'Showcase engineering craftsmanship.' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Create Dream$/i }));

      await waitFor(() => {
        expect(screen.getAllByText('Build Portfolio App').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByTestId('dream-total-count')).toHaveTextContent('1');
        expect(screen.getByTestId('dream-active-count')).toHaveTextContent('1');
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
        expect(screen.getByTestId('dream-overall-progress')).toHaveTextContent('100%');
      });

      // Verify celebration prompt, open Dream Details page, edit milestone details, add personal notes, and mark achieved
      expect(screen.getByText(/All milestones complete!/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Open details for Build Portfolio App' }));
      await waitFor(() => {
        expect(screen.getByTestId('dream-details-view')).toBeInTheDocument();
        expect(screen.getByText('Showcase engineering craftsmanship.')).toBeInTheDocument();
      });

      // Edit milestone with target date and description inside Details view
      fireEvent.click(screen.getByRole('button', { name: 'Edit milestone Deploy live demo' }));
      const msDialog = await screen.findByRole('dialog');
      fireEvent.change(within(msDialog).getByLabelText('Target Date (optional)'), {
        target: { value: '2027-02-01' },
      });
      fireEvent.change(within(msDialog).getByLabelText('Description (optional)'), {
        target: { value: 'Ship production build' },
      });
      fireEvent.click(within(msDialog).getByRole('button', { name: /Save Milestone/i }));
      await waitFor(() => {
        expect(screen.getByText('Ship production build')).toBeInTheDocument();
      });

      // Update personal notes and mark dream achieved
      fireEvent.change(screen.getByLabelText('Personal notes for Build Portfolio App'), {
        target: { value: 'Keep iterating every week.' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Save Notes/i }));
      await waitFor(() => {
        expect(screen.getByDisplayValue('Keep iterating every week.')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Mark Achieved/i }));
      await waitFor(() => {
        expect(screen.getByText('100% Realized')).toBeInTheDocument();
        expect(screen.getByText(/Achieved dream "Build Portfolio App"/i)).toBeInTheDocument();
      });

      // Back to Dream Corner gallery & verify Achieved Dreams showcase + dashboard counts
      fireEvent.click(screen.getByRole('button', { name: /Back to Dream Corner/i }));
      await waitFor(() => {
        expect(screen.getByTestId('dream-achieved-count')).toHaveTextContent('1');
        expect(screen.getByLabelText('Achieved Dreams')).toBeInTheDocument();
      });

      // Verify Overview still shows recent milestone & navigation works
      fireEvent.click(within(primaryNav).getByRole('button', { name: /Overview/i }));
      await waitFor(() => {
        expect(screen.getByText('Deploy live demo')).toBeInTheDocument();
      });
    } finally {
      teardown();
      db.close();
    }
  }, 15000);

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

      await waitFor(
        () => {
          expect(screen.getByText('Ambient Theme Studio')).toBeInTheDocument();
          expect(document.documentElement.dataset.theme).toBe('midnight-ocean');
          expect(document.documentElement.dataset.glow).toBe('high');
          expect(document.documentElement.dataset.animation).toBe('off');
          expect(document.documentElement.dataset.effects).toBe('off');
        },
        { timeout: 4000 }
      );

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
  }, 15000);
});
