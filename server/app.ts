import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { PlannerDatabase } from './db';
import type {
  CreateCustomSlotInput,
  CreateDreamInput,
  CreateDreamMilestoneInput,
  CreateFixedCommitmentInput,
  CreateStudyTaskInput,
  PlanningMode,
  ThemePreferences,
  Weekday,
} from '../shared/types';

export function createPlannerApp(db: PlannerDatabase, staticDir?: string) {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/planner', (_req, res) => {
    res.json(db.getBootstrapState());
  });

  app.patch('/api/preferences', (req, res) => {
    try {
      const { planningDate, planningMode, themePreferences } = req.body as {
        planningDate?: string;
        planningMode?: PlanningMode;
        themePreferences?: Partial<ThemePreferences>;
      };
      db.updatePreferences({ planningDate, planningMode, themePreferences });
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.post('/api/tasks', (req, res) => {
    try {
      const task = db.createTask(req.body as CreateStudyTaskInput);
      res.status(201).json({ task, state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.patch('/api/tasks/:id', (req, res) => {
    try {
      const task = db.updateTask(req.params.id, req.body as Partial<CreateStudyTaskInput>);
      res.json({ task, state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.delete('/api/tasks/:id', (req, res) => {
    try {
      db.deleteTask(req.params.id);
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.post('/api/tasks/:id/complete', (req, res) => {
    try {
      const { date, completed } = (req.body ?? {}) as { date?: string; completed?: boolean };
      const state = db.getBootstrapState();
      db.setTaskCompletion(req.params.id, {
        date: date ?? state.planningDate,
        completed: completed !== false,
      });
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.post('/api/tasks/:id/move', (req, res) => {
    try {
      const { slotId, scheduledDate, sortOrder } = (req.body ?? {}) as {
        slotId?: string | null;
        scheduledDate?: string | null;
        sortOrder?: number;
      };
      const task = db.moveTaskToSlot(req.params.id, {
        slotId: slotId ?? null,
        scheduledDate,
        sortOrder,
      });
      res.json({ task, state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.post('/api/slots', (req, res) => {
    try {
      const slot = db.createSlot(req.body as CreateCustomSlotInput);
      res.status(201).json({ slot, state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.patch('/api/slots/:id', (req, res) => {
    try {
      const slot = db.updateSlot(req.params.id, req.body as Partial<CreateCustomSlotInput>);
      res.json({ slot, state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.post('/api/slots/:id/move', (req, res) => {
    try {
      const { direction } = (req.body ?? {}) as { direction?: 'up' | 'down' };
      db.moveSlot(req.params.id, direction === 'up' ? 'up' : 'down');
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.delete('/api/slots/:id', (req, res) => {
    try {
      const taskAction = req.query.taskAction === 'delete' ? 'delete' : 'unassign';
      db.deleteSlot(req.params.id, taskAction);
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.post('/api/dreams', (req, res) => {
    try {
      const dream = db.createDream(req.body as CreateDreamInput);
      res.status(201).json({ dream, state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.patch('/api/dreams/:id', (req, res) => {
    try {
      const dream = db.updateDream(req.params.id, req.body as Partial<CreateDreamInput>);
      res.json({ dream, state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.post('/api/dreams/:id/achieve', (req, res) => {
    try {
      const { achieved } = (req.body ?? {}) as { achieved?: boolean };
      const dream = db.setDreamAchieved(req.params.id, achieved !== false);
      res.json({ dream, state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.delete('/api/dreams/:id', (req, res) => {
    try {
      db.deleteDream(req.params.id);
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.post('/api/dreams/:id/milestones', (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        title?: string;
        description?: string;
        targetDate?: string | null;
      };
      const milestone = db.createMilestone(req.params.id, {
        title: body.title ?? '',
        description: body.description,
        targetDate: body.targetDate,
      });
      res.status(201).json({ milestone, state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.patch('/api/milestones/:id', (req, res) => {
    try {
      const milestone = db.updateMilestone(
        req.params.id,
        (req.body ?? {}) as Partial<CreateDreamMilestoneInput> & { completed?: boolean }
      );
      res.json({ milestone, state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.delete('/api/milestones/:id', (req, res) => {
    try {
      db.deleteMilestone(req.params.id);
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.put('/api/availability/:weekday', (req, res) => {
    try {
      const weekday = Number(req.params.weekday);
      if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
        res.status(400).json({ error: 'Weekday must be an integer between 0 and 6.' });
        return;
      }
      const availability = db.upsertAvailability(weekday as Weekday, req.body);
      res.json({ availability, state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.post('/api/commitments', (req, res) => {
    try {
      const commitment = db.createCommitment(req.body as CreateFixedCommitmentInput);
      res.status(201).json({ commitment, state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.delete('/api/commitments/:id', (req, res) => {
    try {
      db.deleteCommitment(req.params.id);
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.post('/api/schedule/generate', (req, res) => {
    try {
      const { planningDate, mode, preserveCompleted } = req.body as {
        planningDate: string;
        mode: PlanningMode;
        preserveCompleted?: boolean;
      };
      db.generateActiveSchedule({
        planningDate,
        mode: mode === 'weekly' ? 'weekly' : 'daily',
        preserveCompleted,
      });
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.patch('/api/sessions/:id', (req, res) => {
    try {
      db.updateSession(req.params.id, req.body);
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.delete('/api/sessions/:id', (req, res) => {
    try {
      db.deleteSession(req.params.id);
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.post('/api/schedule/reschedule', (req, res) => {
    try {
      db.rescheduleTaskOrSession(req.body);
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.post('/api/schedule/save', (req, res) => {
    try {
      const { name } = (req.body ?? {}) as { name?: string };
      const savedSchedule = db.saveScheduleSnapshot(name);
      res.status(201).json({ savedSchedule, state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.post('/api/schedule/saved/:id/load', (req, res) => {
    try {
      db.loadSavedSchedule(req.params.id);
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      const message = (error as Error).message;
      res.status(message.includes('not found') ? 404 : 400).json({ error: message });
    }
  });

  app.delete('/api/schedule/saved/:id', (req, res) => {
    try {
      db.deleteSavedSchedule(req.params.id);
      res.json({ state: db.getBootstrapState() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  if (staticDir && fs.existsSync(staticDir)) {
    app.use(
      express.static(staticDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('/{*path}', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  return app;
}
