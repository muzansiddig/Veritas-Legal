/**
 * Veritas Enterprise Offline PWA Storage (IndexedDB)
 * Persists firm data for offline judicial work & queues mutations until reconnected.
 */

const DB_NAME = 'veritas_legal_pwa_v2';
const DB_VERSION = 1;
const CACHE_STORE = 'api_cache';
const QUEUE_STORE = 'sync_queue';

export interface SyncQueueItem {
    id?: number;
    method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    url: string;
    payload: any;
    createdAt: string;
    label: string;
}

function openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB unavailable'));
            return;
        }
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(CACHE_STORE)) {
                db.createObjectStore(CACHE_STORE, { keyPath: 'key' });
            }
            if (!db.objectStoreNames.contains(QUEUE_STORE)) {
                db.createObjectStore(QUEUE_STORE, { keyPath: 'id', autoIncrement: true });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export const offlineDb = {
    async setCache(key: string, data: any): Promise<void> {
        try {
            const db = await openDB();
            const tx = db.transaction(CACHE_STORE, 'readwrite');
            tx.objectStore(CACHE_STORE).put({
                key,
                data,
                updatedAt: new Date().toISOString(),
            });
        } catch {
            // Gracefully ignore in restricted contexts
        }
    },

    async getCache<T = any>(key: string): Promise<{ data: T; updatedAt: string } | null> {
        try {
            const db = await openDB();
            return await new Promise((resolve) => {
                const tx = db.transaction(CACHE_STORE, 'readonly');
                const req = tx.objectStore(CACHE_STORE).get(key);
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => resolve(null);
            });
        } catch {
            return null;
        }
    },

    async listCacheStats(): Promise<{ keys: number; lastUpdated: string | null; pendingSync: number }> {
        try {
            const db = await openDB();
            const cacheItems: any[] = await new Promise((resolve) => {
                const tx = db.transaction(CACHE_STORE, 'readonly');
                const req = tx.objectStore(CACHE_STORE).getAll();
                req.onsuccess = () => resolve(req.result || []);
                req.onerror = () => resolve([]);
            });
            const queueItems: any[] = await new Promise((resolve) => {
                const tx = db.transaction(QUEUE_STORE, 'readonly');
                const req = tx.objectStore(QUEUE_STORE).getAll();
                req.onsuccess = () => resolve(req.result || []);
                req.onerror = () => resolve([]);
            });
            const latest = cacheItems.reduce<string | null>((acc, item) => {
                if (!acc || item.updatedAt > acc) return item.updatedAt;
                return acc;
            }, null);
            return {
                keys: cacheItems.length,
                lastUpdated: latest,
                pendingSync: queueItems.length,
            };
        } catch {
            return { keys: 0, lastUpdated: null, pendingSync: 0 };
        }
    },

    async enqueueSync(item: Omit<SyncQueueItem, 'id' | 'createdAt'>): Promise<void> {
        try {
            const db = await openDB();
            const tx = db.transaction(QUEUE_STORE, 'readwrite');
            tx.objectStore(QUEUE_STORE).add({
                ...item,
                createdAt: new Date().toISOString(),
            });
        } catch {
            // Ignore
        }
    },

    async getQueue(): Promise<SyncQueueItem[]> {
        try {
            const db = await openDB();
            return await new Promise((resolve) => {
                const tx = db.transaction(QUEUE_STORE, 'readonly');
                const req = tx.objectStore(QUEUE_STORE).getAll();
                req.onsuccess = () => resolve(req.result || []);
                req.onerror = () => resolve([]);
            });
        } catch {
            return [];
        }
    },

    async removeQueueItem(id: number): Promise<void> {
        try {
            const db = await openDB();
            const tx = db.transaction(QUEUE_STORE, 'readwrite');
            tx.objectStore(QUEUE_STORE).delete(id);
        } catch {
            // Ignore
        }
    },

    async clearAll(): Promise<void> {
        try {
            const db = await openDB();
            const tx = db.transaction([CACHE_STORE, QUEUE_STORE], 'readwrite');
            tx.objectStore(CACHE_STORE).clear();
            tx.objectStore(QUEUE_STORE).clear();
        } catch {
            // Ignore
        }
    },
};
