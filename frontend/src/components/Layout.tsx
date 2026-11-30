import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
    Gavel, Shield, FileText, Clock,
    CheckSquare, BarChart3, Settings,
    Search, LogOut, Bell, BrainCircuit,
    Cpu, Activity, Menu, X, Calendar,
    Receipt, WifiOff, AlertTriangle, ArrowUpRight
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useAuth } from '../context/AuthContext';
import { dashboardService, healthService, analysisService } from '../services/api';
import { getRoleProfile, userHasPermission } from '../config/rbac';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

const Layout = ({ children }: { children: React.ReactNode }) => {
    const navigate = useNavigate();
    const { user, isOnline, logout } = useAuth();

    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [searchOpen, setSearchOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(false);
    const [alerts, setAlerts] = useState<any[]>([]);
    const [healthOk, setHealthOk] = useState(true);
    const searchBoxRef = useRef<HTMLDivElement>(null);

    const displayName = user ? `${user.first_name} ${user.last_name}`.trim() : 'Hon. Vance Sterling';
    const displayRole = user?.role || 'Judge';
    const initials = displayName
        .replace(/^Hon\.\s*/i, '')
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase() || 'VS';

    const roleProfile = getRoleProfile(displayRole);

    const navItems = [
        { icon: <Activity size={19} />, label: 'Dashboard', path: '/dashboard', perm: null },
        { icon: <FileText size={19} />, label: 'Cases', path: '/cases', perm: 'cases:read' },
        { icon: <Shield size={19} />, label: 'Evidence', path: '/evidence', perm: 'evidence:read' },
        { icon: <Clock size={19} />, label: 'Timeline', path: '/timeline', perm: 'cases:read' },
        { icon: <CheckSquare size={19} />, label: 'Hearings & Tasks', path: '/tasks', perm: 'tasks:read' },
        { icon: <BarChart3 size={19} />, label: 'Analytics', path: '/analytics', perm: 'analytics:read' },
    ].filter((item) => !item.perm || userHasPermission(user, item.perm));

    const governanceItems = [
        { icon: <BrainCircuit size={19} />, label: 'AI Insights', path: '/ai-assistant', accent: true, perm: 'ai:read' },
        { icon: <Calendar size={19} />, label: 'Session Calendar', path: '/calendar', perm: 'calendar:read' },
        { icon: <Receipt size={19} />, label: 'Financial Ledger', path: '/billing', perm: 'billing:read' },
        { icon: <Settings size={19} />, label: 'Governance & Audit', path: '/admin', perm: 'admin:read' },
    ].filter((item) => !item.perm || userHasPermission(user, item.perm));

    useEffect(() => {
        let active = true;
        const pollStatus = async () => {
            try {
                await healthService.check();
                if (active) setHealthOk(true);
            } catch {
                if (active) setHealthOk(false);
            }
            try {
                const insights = await analysisService.getInsights();
                if (active && insights?.alerts) setAlerts(insights.alerts.slice(0, 6));
            } catch {
                // ignore if offline
            }
        };
        pollStatus();
        const timer = setInterval(pollStatus, 45000);
        return () => {
            active = false;
            clearInterval(timer);
        };
    }, []);

    useEffect(() => {
        const handler = setTimeout(async () => {
            if (searchQuery.trim().length < 2) {
                setSearchResults([]);
                return;
            }
            try {
                const res = await dashboardService.search(searchQuery.trim());
                setSearchResults(res);
                setSearchOpen(true);
            } catch {
                setSearchResults([]);
            }
        }, 250);
        return () => clearTimeout(handler);
    }, [searchQuery]);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
                setSearchOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSearchSelect = (item: any) => {
        setSearchOpen(false);
        setSearchQuery('');
        if (item.type === 'Case') navigate(`/cases?caseId=${item.id}`);
        else if (item.type === 'Evidence') navigate(`/evidence?evidenceId=${item.id}`);
        else if (item.type === 'Task') navigate('/tasks');
        else navigate('/cases');
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <div className="flex h-screen bg-background text-foreground font-sans overflow-hidden">
            {/* Left Sidebar - Matches Images 1-3 */}
            <aside
                className={cn(
                    'border-r border-border bg-white flex flex-col shrink-0 transition-all duration-300',
                    sidebarOpen ? 'w-64' : 'w-20'
                )}
            >
                {/* Branding */}
                <div className="h-20 flex items-center px-5 border-b border-border">
                    <div
                        onClick={() => navigate('/dashboard')}
                        className="w-10 h-10 bg-primary rounded flex items-center justify-center text-white shrink-0 cursor-pointer"
                    >
                        <Gavel size={22} />
                    </div>
                    {sidebarOpen && (
                        <div className="ml-3 overflow-hidden cursor-pointer" onClick={() => navigate('/dashboard')}>
                            <h1 className="font-serif font-bold text-lg leading-tight truncate text-primary">Veritas</h1>
                            <p className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground font-bold">
                                Judicial Intelligence
                            </p>
                        </div>
                    )}
                </div>

                {/* Navigation */}
                <nav className="flex-1 py-6 px-3 space-y-1 overflow-y-auto">
                    <div className={cn('px-3 mb-2', !sidebarOpen && 'hidden')}>
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                            Operations
                        </span>
                    </div>
                    {navItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            className={({ isActive }) =>
                                cn(
                                    'flex items-center gap-3 px-3 py-2.5 rounded transition-all group',
                                    isActive
                                        ? 'bg-primary text-white shadow-judicial'
                                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                )
                            }
                        >
                            <span className={cn('shrink-0', !sidebarOpen && 'mx-auto')}>{item.icon}</span>
                            {sidebarOpen && <span className="text-sm font-medium">{item.label}</span>}
                        </NavLink>
                    ))}

                    <div className={cn('px-3 mt-7 mb-2', !sidebarOpen && 'hidden')}>
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                            Governance
                        </span>
                    </div>
                    {governanceItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            className={({ isActive }) =>
                                cn(
                                    'flex items-center gap-3 px-3 py-2.5 rounded transition-all group',
                                    isActive
                                        ? 'bg-primary text-white shadow-judicial'
                                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                )
                            }
                        >
                            {({ isActive }) => (
                                <>
                                    <span
                                        className={cn(
                                            'shrink-0',
                                            item.accent && !isActive && 'text-amber-500',
                                            !sidebarOpen && 'mx-auto'
                                        )}
                                    >
                                        {item.icon}
                                    </span>
                                    {sidebarOpen && <span className="text-sm font-medium">{item.label}</span>}
                                </>
                            )}
                        </NavLink>
                    ))}
                </nav>

                {/* System Exit */}
                <div className="p-4 border-t border-border">
                    <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded text-sm font-medium text-destructive hover:bg-destructive/5 transition-all"
                    >
                        <LogOut size={19} className={cn(!sidebarOpen && 'mx-auto')} />
                        {sidebarOpen && <span>System Exit</span>}
                    </button>
                </div>
            </aside>

            {/* Main Column */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                {/* Offline PWA Banner */}
                {(!isOnline || !healthOk) && (
                    <div className="bg-amber-50 border-b border-amber-200 px-8 py-2 flex items-center justify-between text-xs text-amber-800">
                        <div className="flex items-center gap-2 font-semibold">
                            <WifiOff size={14} />
                            <span>
                                {!isOnline
                                    ? 'Offline PWA Mode Active — Serving verified local IndexedDB cache. Changes will sync automatically on reconnection.'
                                    : 'API Node reconnecting — Cached judicial records remain available.'}
                            </span>
                        </div>
                    </div>
                )}

                {/* Top Header Bar - Matches Images 1-3 */}
                <header className="h-20 bg-white border-b border-border flex items-center justify-between px-8 shrink-0">
                    <div className="flex items-center flex-1 max-w-2xl">
                        <button
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            className="mr-5 text-muted-foreground hover:text-foreground transition-colors"
                            title="Toggle Navigation"
                        >
                            {sidebarOpen ? <Menu size={20} /> : <X size={20} />}
                        </button>

                        {/* Global Semantic Search */}
                        <div className="relative flex-1 group" ref={searchBoxRef}>
                            <Search
                                className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors"
                                size={17}
                            />
                            <input
                                type="text"
                                placeholder="Search Case ID, Party, or Evidence content..."
                                className="w-full bg-muted border border-transparent focus:border-border rounded-md py-2.5 pl-11 pr-4 text-sm focus:bg-white focus:ring-2 focus:ring-primary/10 outline-none transition-all"
                                value={searchQuery}
                                onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            {searchOpen && (
                                <div className="absolute left-0 right-0 top-12 bg-white border border-border rounded shadow-judicial-lg z-50 max-h-80 overflow-y-auto divide-y divide-border">
                                    {searchResults.length === 0 ? (
                                        <div className="p-4 text-xs text-muted-foreground">
                                            No matching records found for "{searchQuery}".
                                        </div>
                                    ) : (
                                        searchResults.map((res) => (
                                            <button
                                                key={`${res.type}-${res.id}`}
                                                onClick={() => handleSearchSelect(res)}
                                                className="w-full px-4 py-3 text-left hover:bg-muted/60 flex items-center justify-between gap-3 transition-colors"
                                            >
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-primary/10 text-primary">
                                                            {res.type}
                                                        </span>
                                                        <p className="text-sm font-serif font-bold truncate">{res.title}</p>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                                                        {res.description}
                                                    </p>
                                                </div>
                                                <ArrowUpRight size={15} className="text-muted-foreground shrink-0" />
                                            </button>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-5 ml-6">
                        {/* System Health Status Pill */}
                        <div className="hidden lg:flex items-center gap-4 px-4 py-2 bg-muted rounded-full border border-border">
                            <div className="flex items-center gap-2">
                                <div
                                    className={cn(
                                        'w-2 h-2 rounded-full',
                                        healthOk && isOnline ? 'bg-steel-green animate-pulse' : 'bg-amber-500'
                                    )}
                                />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                    {healthOk && isOnline ? 'DB Sync' : 'Offline Cache'}
                                </span>
                            </div>
                            <div className="w-px h-3 bg-border" />
                            <button
                                onClick={() => navigate('/ai-assistant')}
                                className="flex items-center gap-1.5 hover:text-primary transition-colors"
                                title="Open Veritas AI Intelligence Hub"
                            >
                                <Cpu size={14} className="text-primary" />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                    AI Node
                                </span>
                            </button>
                        </div>

                        {/* Notification Bell */}
                        <div className="relative">
                            <button
                                onClick={() => setNotifOpen(!notifOpen)}
                                className="text-muted-foreground hover:text-foreground relative p-1"
                                title="AI Conflict & Governance Alerts"
                            >
                                <Bell size={20} />
                                {alerts.length > 0 && (
                                    <span className="absolute top-0 right-0 w-2 h-2 bg-amber-500 rounded-full border-2 border-white" />
                                )}
                            </button>
                            {notifOpen && (
                                <div className="absolute right-0 top-10 w-80 bg-white border border-border rounded shadow-judicial-lg z-50 overflow-hidden">
                                    <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-muted/40">
                                        <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
                                            Active Intelligence Alerts ({alerts.length})
                                        </span>
                                        <button
                                            onClick={() => { setNotifOpen(false); navigate('/ai-assistant'); }}
                                            className="text-[10px] font-bold text-primary hover:underline"
                                        >
                                            View All
                                        </button>
                                    </div>
                                    <div className="max-h-72 overflow-y-auto divide-y divide-border">
                                        {alerts.length === 0 ? (
                                            <p className="p-4 text-xs text-muted-foreground">No critical alerts detected.</p>
                                        ) : (
                                            alerts.map((a, idx) => (
                                                <div
                                                    key={idx}
                                                    onClick={() => {
                                                        setNotifOpen(false);
                                                        navigate(a.case_id ? `/cases?caseId=${a.case_id}` : '/ai-assistant');
                                                    }}
                                                    className="p-3.5 hover:bg-muted/50 cursor-pointer"
                                                >
                                                    <div className="flex items-center gap-1.5 text-xs font-bold text-destructive mb-0.5">
                                                        <AlertTriangle size={12} />
                                                        <span>{a.type.replace(/_/g, ' ')}</span>
                                                        <span className="ml-auto text-[10px] font-mono text-muted-foreground">
                                                            {a.case_number}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-slate-700 leading-snug">{a.message}</p>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* User Identity & Active Designation Badge */}
                        <div
                            onClick={() => navigate(userHasPermission(user, 'admin:read') ? '/admin' : '/dashboard')}
                            className="flex items-center gap-3 pl-5 border-l border-border cursor-pointer group"
                            title={`${displayRole} — ${roleProfile.workspaceTitle}`}
                        >
                            <div className="text-right hidden sm:block">
                                <p className="text-sm font-bold leading-tight group-hover:text-primary">{displayName}</p>
                                <span className={cn('inline-block mt-0.5 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider', roleProfile.badgeColor)}>
                                    {displayRole}
                                </span>
                            </div>
                            <div className="w-10 h-10 rounded bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                                {initials}
                            </div>
                        </div>
                    </div>
                </header>

                {/* Main Content */}
                <main className="flex-1 overflow-y-auto bg-background p-8">
                    <div className="max-w-[1600px] mx-auto">{children}</div>
                </main>
            </div>
        </div>
    );
};

export default Layout;
