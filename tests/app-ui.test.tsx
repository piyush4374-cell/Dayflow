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

  it('navigates Overview -> Smart Planner (no duplicates), creates tasks, generates timetable, tracks progress, deletes session while keeping task, and survives page refresh', async () => {
    const db = new PlannerDatabase(':memory:');
    const teardown = setupLiveApiBackedFetch(db);

    try {
      const firstMount = render(<App />);

      // Starts on Overview with sidebar containing Overview then Smart Planner directly below it
      await waitFor(() => {
        expect(screen.getByText('Study Overview')).toBeInTheDocument();
      });

      const primaryNav = screen.getByRole('navigation', { name: 'Primary navigation' });
      const navButtons = within(primaryNav).getAllByRole('button');
      expect(navButtons.map((b) => b.textContent)).toEqual([
        expect.stringContaining('Overview'),
        expect.stringContaining('My Day'),
        expect.stringContaining('Smart Planner'),
      ]);

      // Navigate to Smart Planner via sidebar
      fireEvent.click(within(primaryNav).getByRole('button', { name: /Smart Planner/i }));

      await waitFor(() => {
        expect(screen.getByText('Study Timetable')).toBeInTheDocument();
      });

      // Add a study task via the Task Creation UI
      fireEvent.change(screen.getByLabelText('Task Title'), {
        target: { value: 'Distributed Systems Notes' },
      });
      fireEvent.change(screen.getByLabelText('Estimated Duration (min)'), {
        target: { value: '60' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Add Task to Queue/i }));

      await waitFor(() => {
        expect(screen.getByText('Distributed Systems Notes')).toBeInTheDocument();
      });

      // Generate study plan using exact header button
      fireEvent.click(screen.getByRole('button', { name: /^Generate Plan$/i }));

      await waitFor(() => {
        expect(screen.getByTestId('total-planned-time')).toHaveTextContent('1h');
      });

      // Mark session completed and verify live progress tracking
      fireEvent.click(
        screen.getByRole('button', { name: 'Mark Distributed Systems Notes completed' })
      );

      await waitFor(() => {
        expect(screen.getByTestId('daily-completion-percentage')).toHaveTextContent('100%');
        expect(screen.getByTestId('completed-sessions-count')).toHaveTextContent('1 / 1');
      });

      // Switch views: Weekly Calendar and Task List
      const weeklyTab = screen.getByRole('tab', { name: /Weekly Calendar/i });
      fireEvent.click(weeklyTab);
      expect(weeklyTab).toHaveAttribute('aria-selected', 'true');
      expect(screen.getAllByText('Distributed Systems Notes').length).toBeGreaterThanOrEqual(2);

      const listTab = screen.getByRole('tab', { name: /Task List/i });
      fireEvent.click(listTab);
      expect(listTab).toHaveAttribute('aria-selected', 'true');
      expect(screen.getAllByText('Distributed Systems Notes').length).toBeGreaterThanOrEqual(2);

      // Switch back to timeline and save snapshot
      fireEvent.click(screen.getByRole('tab', { name: /Daily Timeline/i }));
      fireEvent.click(screen.getByRole('button', { name: /^Save Schedule$/i }));

      await waitFor(() => {
        expect(screen.getByText(/Daily Plan \(/i)).toBeInTheDocument();
      });

      // Simulate page refresh on #smart-planner by unmounting and remounting <App />
      firstMount.unmount();
      render(<App />);

      await waitFor(() => {
        expect(screen.getByTestId('daily-completion-percentage')).toHaveTextContent('100%');
        expect(screen.getByTestId('completed-sessions-count')).toHaveTextContent('1 / 1');
      });

      // Delete session without deleting original task
      fireEvent.click(
        screen.getByRole('button', { name: 'Delete session Distributed Systems Notes' })
      );

      await waitFor(() => {
        expect(screen.getByText(/Unscheduled Tasks \(1\)/i)).toBeInTheDocument();
        expect(screen.getByText('Tasks (1)')).toBeInTheDocument();
      });

      // Add unscheduled task back into timetable
      fireEvent.click(screen.getByRole('button', { name: /Auto-Add/i }));

      await waitFor(() => {
        expect(screen.queryByText(/Unscheduled Tasks/i)).not.toBeInTheDocument();
        expect(screen.getByTestId('total-planned-time')).toHaveTextContent('1h');
      });
    } finally {
      teardown();
      db.close();
    }
  });

  it('supports My Day empty state, add/edit/filter/complete/delete task, Focus Timer, and cross-page sync', async () => {
    const db = new PlannerDatabase(':memory:');
    const teardown = setupLiveApiBackedFetch(db);
    window.localStorage.clear();

    try {
      render(<App />);

      const primaryNav = await screen.findByRole('navigation', { name: 'Primary navigation' });
      fireEvent.click(within(primaryNav).getByRole('button', { name: /My Day/i }));

      // Empty state visible with Add Task and Open Smart Planner shortcuts
      await waitFor(() => {
        expect(screen.getByText('Your day is clear')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Open Smart Planner/i })).toBeInTheDocument();
      });

      // Add a new task via modal — first verify accessible dialog & Escape-to-close
      fireEvent.click(screen.getAllByRole('button', { name: /^Add Task$/i })[0]);
      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveAttribute('aria-modal', 'true');
      fireEvent.keyDown(document, { key: 'Escape' });
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });

      // Re-open and create task
      fireEvent.click(screen.getAllByRole('button', { name: /^Add Task$/i })[0]);
      fireEvent.change(screen.getByLabelText('Task Name'), {
        target: { value: 'Compiler Design Notes' },
      });
      fireEvent.change(screen.getByLabelText('Duration (min)'), {
        target: { value: '45' },
      });
      fireEvent.change(screen.getByLabelText('Priority'), {
        target: { value: 'Urgent' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Create Task/i }));

      await waitFor(() => {
        expect(screen.getByTestId('myday-total-tasks')).toHaveTextContent('1');
        expect(screen.getByTestId('myday-pending-tasks')).toHaveTextContent('1');
        expect(screen.getAllByText('Compiler Design Notes').length).toBeGreaterThanOrEqual(1);
      });

      // Edit task via modal
      fireEvent.click(screen.getByRole('button', { name: 'Edit task Compiler Design Notes' }));
      fireEvent.change(screen.getByLabelText('Task Name'), {
        target: { value: 'Compiler Design Ch. 3' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Save Task/i }));

      await waitFor(() => {
        expect(screen.getAllByText('Compiler Design Ch. 3').length).toBeGreaterThanOrEqual(1);
      });

      // Filter by priority (Low hides Urgent task; Urgent shows it)
      fireEvent.change(screen.getByLabelText('Filter by priority'), { target: { value: 'Low' } });
      expect(screen.getByText('No tasks match the current filters')).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('Filter by priority'), { target: { value: 'Urgent' } });
      expect(screen.getAllByText('Compiler Design Ch. 3').length).toBeGreaterThanOrEqual(1);

      // Focus button starts timer for selected task
      fireEvent.click(screen.getByRole('button', { name: /^Focus$/i }));
      expect(screen.getByRole('button', { name: /Pause Focus/i })).toBeInTheDocument();

      // Mark task complete (persists without duplicating task record)
      fireEvent.click(
        screen.getByRole('button', { name: 'Mark task Compiler Design Ch. 3 complete' })
      );

      await waitFor(() => {
        expect(screen.getByTestId('myday-completed-tasks')).toHaveTextContent('1');
        expect(screen.getByTestId('myday-pending-tasks')).toHaveTextContent('0');
        expect(screen.getByTestId('myday-progress-percentage')).toHaveTextContent('100% complete');
      });

      // Verify exact sync in Overview (Planned, Done, and Weekly Allocation bar)
      fireEvent.click(within(primaryNav).getByRole('button', { name: /Overview/i }));
      await waitFor(() => {
        expect(screen.getByText('100%')).toBeInTheDocument();
        expect(screen.getAllByText('45m')).toHaveLength(3);
      });

      // Switch back to My Day and delete task
      fireEvent.click(within(primaryNav).getByRole('button', { name: /My Day/i }));
      fireEvent.click(
        await screen.findByRole('button', { name: 'Delete task Compiler Design Ch. 3' })
      );

      await waitFor(() => {
        expect(screen.getByText('Your day is clear')).toBeInTheDocument();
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
        expect(screen.getByText('Study Overview')).toBeInTheDocument();
      });
      expect(document.documentElement.dataset.theme).toBe('emerald-galaxy');

      // Open Settings -> Appearance -> Ambient Themes
      fireEvent.click(screen.getAllByRole('button', { name: /Settings/i })[0]);
      await waitFor(() => {
        expect(screen.getByText('Ambient Theme Studio')).toBeInTheDocument();
      });

      // Verify all 6 theme cards are rendered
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

      // Click preview on Arctic (instant switch without saving yet)
      fireEvent.click(screen.getByRole('button', { name: 'Preview Arctic theme' }));
      await waitFor(() => {
        expect(document.documentElement.dataset.theme).toBe('arctic');
        expect(document.documentElement.dataset.themeMode).toBe('light');
      });
      expect(screen.getByTestId('theme-active-badge-emerald-galaxy')).toBeInTheDocument();

      // Revert back to saved Emerald Galaxy
      fireEvent.click(screen.getByRole('button', { name: /Revert to Emerald Galaxy/i }));
      await waitFor(() => {
        expect(document.documentElement.dataset.theme).toBe('emerald-galaxy');
      });

      // Apply Midnight Ocean directly from its card
      const oceanCard = screen.getByTestId('theme-card-midnight-ocean');
      fireEvent.click(within(oceanCard).getByRole('button', { name: /^Apply Theme$/i }));
      await waitFor(() => {
        expect(screen.getByTestId('theme-active-badge-midnight-ocean')).toBeInTheDocument();
        expect(document.documentElement.dataset.theme).toBe('midnight-ocean');
      });

      // Customize glow intensity, animation, and effects
      fireEvent.click(screen.getByRole('button', { name: /^High$/i }));
      fireEvent.click(screen.getByRole('switch', { name: 'Toggle background animation' }));
      fireEvent.click(screen.getByRole('switch', { name: 'Toggle background effects' }));

      await waitFor(() => {
        expect(document.documentElement.dataset.glow).toBe('high');
        expect(document.documentElement.dataset.animation).toBe('off');
        expect(document.documentElement.dataset.effects).toBe('off');
      });

      // Simulate full page refresh (clear localStorage so restoration proves SQLite source of truth)
      firstMount.unmount();
      window.localStorage.clear();
      render(<App />);

      await waitFor(() => {
        expect(document.documentElement.dataset.theme).toBe('midnight-ocean');
        expect(document.documentElement.dataset.glow).toBe('high');
        expect(document.documentElement.dataset.animation).toBe('off');
        expect(document.documentElement.dataset.effects).toBe('off');
      });

      // Navigate to Settings and click Reset to Default
      await waitFor(() => {
        expect(screen.getByText('Ambient Theme Studio')).toBeInTheDocument();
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
