import { useState, useCallback, useEffect } from 'react';
import type { CalendarEvent } from '../types/task.ts';
import * as taskApi from '../api/taskApi.ts';

export function useCalendar() {
  const [connected, setConnected] = useState(false);
  const [icalUrl, setIcalUrl] = useState('');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);

  const checkStatus = useCallback(async () => {
    try {
      const res = await taskApi.getCalendarStatus();
      setConnected(res.connected);
      setIcalUrl(res.ical_url ?? '');
    } catch {
      setConnected(false);
      setIcalUrl('');
    }
  }, []);

  const fetchEvents = useCallback(async (date: string) => {
    // Always try to fetch events from the API — the backend knows if calendar is connected
    // and will return empty array if not. This avoids race conditions with checkStatus.
    setLoading(true);
    try {
      const res = await taskApi.getCalendarEvents(date);
      setEvents(res.events ?? []);
      // If we got a response, the backend told us whether we're authenticated
      if (res.authenticated !== undefined) {
        setConnected(res.authenticated);
      }
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const connect = useCallback(async (url: string) => {
    const res = await taskApi.connectCalendar(url);
    setConnected(res.connected);
    setIcalUrl(res.ical_url ?? url);
  }, []);

  const refreshEvents = useCallback(async (date: string) => {
    if (!connected) return;
    setLoading(true);
    try {
      const res = await taskApi.refreshCalendarEvents(date);
      setEvents(res.events ?? []);
    } catch {
      // refresh error - keep existing events
    } finally {
      setLoading(false);
    }
  }, [connected]);

  const disconnect = useCallback(async () => {
    try {
      await taskApi.disconnectCalendar();
      setConnected(false);
      setIcalUrl('');
      setEvents([]);
    } catch {
      // disconnect error handled silently
    }
  }, []);

  // Check status on mount
  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  return {
    connected,
    icalUrl,
    events,
    loading,
    checkStatus,
    fetchEvents,
    refreshEvents,
    connect,
    disconnect,
  };
}
