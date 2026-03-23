import { useState, useEffect, useCallback } from 'react';
import type { WorkSettings } from '../types/task.ts';
import * as taskApi from '../api/taskApi.ts';

const DEFAULT_SETTINGS: WorkSettings = { work_start: '09:00', work_end: '18:00' };

export function useWorkSettings() {
  const [settings, setSettings] = useState<WorkSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    taskApi.getWorkSettings().then((s) => {
      setSettings(s);
      setLoaded(true);
    }).catch(() => {
      setLoaded(true);
    });
  }, []);

  const update = useCallback(async (newSettings: WorkSettings) => {
    const saved = await taskApi.updateWorkSettings(newSettings);
    setSettings(saved);
    return saved;
  }, []);

  return { settings, loaded, update };
}
