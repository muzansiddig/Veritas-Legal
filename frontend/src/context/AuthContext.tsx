import React, { createContext, useContext, useEffect, useState } from 'react';
import { authService, flushOfflineSyncQueue } from '../services/api';

export interface FirmInfo {
    id: string;
    name: string;
    jurisdiction: string;
    timezone: string;
    currency: string;
    practice_areas: string[];
}

export interface AuthUser {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    role: string;
    firm_id?: string | null;
    is_active: boolean;
    firm?: FirmInfo | null;
    permissions?: string[];
}

interface AuthContextValue {
    user: AuthUser | null;
    loading: boolean;
    isOnline: boolean;
    refreshUser: () => Promise<void>;
    setSession: (token: string, user?: AuthUser | null) => Promise<void>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<AuthUser | null>(() => {
        try {
            const raw = localStorage.getItem('veritas_user');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });
    const [loading, setLoading] = useState<boolean>(!!localStorage.getItem('token'));
    const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);

    const refreshUser = async () => {
        const token = localStorage.getItem('token');
        if (!token) {
            setUser(null);
            setLoading(false);
            return;
        }
        try {
            const me = await authService.me();
            setUser(me);
            localStorage.setItem('veritas_user', JSON.stringify(me));
        } catch {
            // Keep cached user if offline
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        refreshUser();
    }, []);

    useEffect(() => {
        const handleOnline = () => {
            setIsOnline(true);
            flushOfflineSyncQueue();
        };
        const handleOffline = () => setIsOnline(false);

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    const setSession = async (token: string, sessionUser?: AuthUser | null) => {
        localStorage.setItem('token', token);
        if (sessionUser) {
            setUser(sessionUser);
            localStorage.setItem('veritas_user', JSON.stringify(sessionUser));
        } else {
            await refreshUser();
        }
    };

    const logout = () => {
        if (localStorage.getItem('token')) {
            authService.logout().catch(() => {
                // Best-effort server revocation if offline
            });
        }
        localStorage.removeItem('token');
        localStorage.removeItem('veritas_user');
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, loading, isOnline, refreshUser, setSession, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
    return ctx;
};
