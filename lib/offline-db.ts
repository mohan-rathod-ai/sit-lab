/**
 * ClassFlow AI — Offline IndexedDB Cache
 *
 * Provides persistent storage for timetable slots, tasks, and notes
 * so the app works fully offline with locally-cached data.
 */

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { SharedTimetableSlot } from './supabase-timetable';

interface ClassFlowDB extends DBSchema {
  timetable_slots: {
    key: number;
    value: SharedTimetableSlot;
    indexes: {
      'by-section': string;
      'by-day': number;
    };
  };
  offline_sync_queue: {
    key: string;
    value: {
      id: string;
      table: string;
      action: 'INSERT' | 'UPDATE' | 'DELETE';
      payload: Record<string, unknown>;
      timestamp: string;
      retries: number;
    };
  };
  app_cache: {
    key: string;
    value: {
      key: string;
      data: unknown;
      cachedAt: string;
      expiresAt?: string;
    };
  };
}

const DB_NAME = 'classflow-ai-offline';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<ClassFlowDB>> | null = null;

function getDB(): Promise<IDBPDatabase<ClassFlowDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ClassFlowDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Timetable slots store
        const slotsStore = db.createObjectStore('timetable_slots', {
          keyPath: 'id',
          autoIncrement: false,
        });
        slotsStore.createIndex('by-section', 'section_id');
        slotsStore.createIndex('by-day', 'day_of_week');

        // Offline sync queue
        db.createObjectStore('offline_sync_queue', { keyPath: 'id' });

        // Generic cache (for notifications, faculty data, etc.)
        db.createObjectStore('app_cache', { keyPath: 'key' });
      },
    });
  }
  return dbPromise;
}

// ─── Timetable Slots ──────────────────────────────────────────────────────────

export async function cacheSlots(slots: SharedTimetableSlot[]): Promise<void> {
  try {
    const db = await getDB();
    const tx = db.transaction('timetable_slots', 'readwrite');
    await Promise.all([
      ...slots.map((slot) => tx.store.put(slot)),
      tx.done,
    ]);
  } catch (e) {
    console.warn('[OfflineDB] Failed to cache slots:', e);
  }
}

export async function getCachedSlots(sectionId: string): Promise<SharedTimetableSlot[]> {
  try {
    const db = await getDB();
    return db.getAllFromIndex('timetable_slots', 'by-section', sectionId);
  } catch (e) {
    console.warn('[OfflineDB] Failed to get cached slots:', e);
    return [];
  }
}

export async function clearCachedSlots(sectionId: string): Promise<void> {
  try {
    const db = await getDB();
    const slots = await db.getAllFromIndex('timetable_slots', 'by-section', sectionId);
    const tx = db.transaction('timetable_slots', 'readwrite');
    await Promise.all([
      ...slots.map((s) => tx.store.delete(s.id)),
      tx.done,
    ]);
  } catch (e) {
    console.warn('[OfflineDB] Failed to clear cached slots:', e);
  }
}

// ─── Offline Sync Queue ───────────────────────────────────────────────────────

export interface SyncQueueItem {
  id: string;
  table: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  payload: Record<string, unknown>;
  timestamp: string;
  retries: number;
}

export async function queueOfflineChange(item: Omit<SyncQueueItem, 'timestamp' | 'retries'>): Promise<void> {
  try {
    const db = await getDB();
    await db.put('offline_sync_queue', {
      ...item,
      timestamp: new Date().toISOString(),
      retries: 0,
    });
  } catch (e) {
    console.warn('[OfflineDB] Failed to queue offline change:', e);
  }
}

export async function getPendingSync(): Promise<SyncQueueItem[]> {
  try {
    const db = await getDB();
    return db.getAll('offline_sync_queue');
  } catch {
    return [];
  }
}

export async function removeSyncItem(id: string): Promise<void> {
  try {
    const db = await getDB();
    await db.delete('offline_sync_queue', id);
  } catch (e) {
    console.warn('[OfflineDB] Failed to remove sync item:', e);
  }
}

// ─── Generic App Cache ────────────────────────────────────────────────────────

export async function setCacheItem(key: string, data: unknown, ttlMinutes?: number): Promise<void> {
  try {
    const db = await getDB();
    const now = new Date();
    const expiresAt = ttlMinutes
      ? new Date(now.getTime() + ttlMinutes * 60 * 1000).toISOString()
      : undefined;
    await db.put('app_cache', {
      key,
      data,
      cachedAt: now.toISOString(),
      expiresAt,
    });
  } catch (e) {
    console.warn('[OfflineDB] Failed to set cache item:', e);
  }
}

export async function getCacheItem<T>(key: string): Promise<T | null> {
  try {
    const db = await getDB();
    const item = await db.get('app_cache', key);
    if (!item) return null;
    if (item.expiresAt && new Date(item.expiresAt) < new Date()) {
      await db.delete('app_cache', key);
      return null;
    }
    return item.data as T;
  } catch {
    return null;
  }
}

// ─── Connectivity helpers ─────────────────────────────────────────────────────

export function isOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine;
}

export function addOnlineListener(cb: () => void): () => void {
  window.addEventListener('online', cb);
  return () => window.removeEventListener('online', cb);
}

export function addOfflineListener(cb: () => void): () => void {
  window.addEventListener('offline', cb);
  return () => window.removeEventListener('offline', cb);
}
