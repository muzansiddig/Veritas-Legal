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

const MOBILE_BREAKPOINT = 1024;

const Layout = ({ children }: { children: React.ReactNode }) => {
    const navigate = useNavigate();
    const { user, isOnline, logout } = useAuth();

    const [isMobile, setIsMobile] = useState<boolean>(
        typeof window !== 'undefined' ? window.innerWidth < MOBILE_BREAKPOINT : false
    );
    const [sidebarOpen, setSidebarOpen] = useState<boolean>(
        typeof window !== 'undefined' ? window.innerWidth >= MOBILE_BREAKPOINT : true
    );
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
        { icon: <Activity size={19} aria-hidden="true" />, label: 'Dashboard', path: '/dashboard', perm: null },
        { icon: <FileText size={19} aria-hidden="true" />, label: 'Cases', path: '/cases', perm: 'cases:read' },
        { icon: <Shield size={19} aria-hidden="true" />, label: 'Evidence', path: '/evidence', perm: 'evidence:read' },
        { icon: <Clock size={19} aria-hidden="true" />, label: 'Timeline', path: '/timeline', perm: 'cases:read' },
        { icon: <CheckSquare size={19} aria-hidden="true" />, label: 'Hearings & Tasks', path: '/tasks', perm: 'tasks:read' },
        { icon: <BarChart3 size={19} aria-hidden="true" />, label: 'Analytics', path: '/analytics', perm: 'analytics:read' },
    ].filter((item) => !item.perm || userHasPermission(user, item.perm));

    const governanceItems = [
        { icon: <BrainCircuit size={19} aria-hidden="true" />, label: 'AI Insights', path: '/ai-assistant', accent: true, perm: 'ai:read' },
        { icon: <Calendar size={19} aria-hidden="true" />, label: 'Session Calendar', path: '/calendar', perm: 'calendar:read' },
        { icon: <Receipt size={19} aria-hidden="true" />, label: 'Financial Ledger', path: '/billing', perm: 'billing:read' },
        { icon: <Settings size={19} aria-hidden="true" />, label: 'Governance & Audit', path: '/admin', perm: 'admin:read' },
    ].filter((item) => !item.perm || userHasPermission(user, item.perm));

    useEffect(() => {
        const handleResize = () => {
            const mobile = window.innerWidth < MOBILE_BREAKPOINT;
            setIsMobile(mobile);
            if (!mobile) {
                setSidebarOpen(true);
            } else {
                setSidebarOpen(false);
            }
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setSearchOpen(false);
                setNotifOpen(false);
                if (isMobile) setSidebarOpen(false);
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isMobile]);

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

    const handleNavClick = () => {
        if (isMobile) setSidebarOpen(false);
    };

    const showLabels = isMobile ? true : sidebarOpen;

    return (
        <div className="flex h-screen bg-background text-foreground font-sans overflow-hidden relative">
            {/* Mobile Drawer Backdrop */}
            {isMobile && sidebarOpen && (
                <div
                    role="presentation"
                    onClick={() => setSidebarOpen(false)}
                    className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px] z-40 lg:hidden"
                />
            )}

            {/* Left Sidebar - Responsive Drawer on Mobile, Collapsible Rail on Desktop */}
            <aside
                id="veritas-sidebar"
                aria-label="Primary judicial navigation"
                className={cn(
                    'border-r border-border bg-white flex flex-col shrink-0 transition-all duration-300',
                    isMobile
                        ? cn(
                              'fixed inset-y-0 left-0 z-50 w-64 shadow-2xl',
                              sidebarOpen ? 'translate-x-0' : '-translate-x-full'
                          )
                        : cn(sidebarOpen ? 'w-64' : 'w-20')
                )}
            >
                {/* Branding */}
                <div className="h-16 sm:h-20 flex items-center justify-between px-5 border-b border-border">
                    <button
                        type="button"
                        onClick={() => {
                            navigate('/dashboard');
                            handleNavClick();
                        }}
                        aria-label="Go to Veritas Dashboard"
                        className="flex items-center text-left min-w-0"
                    >
                        <div className="w-10 h-10 bg-primary rounded flex items-center justify-center text-white shrink-0">
                            <Gavel size={22} aria-hidden="true" />
                        </div>
                        {showLabels && (
                            <div className="ml-3 overflow-hidden">
                                <h1 className="font-serif font-bold text-lg leading-tight truncate text-primary">Veritas</h1>
                                <p className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground font-bold">
                                    Judicial Intelligence
                                </p>
                            </div>
                        )}
                    </button>
                    {isMobile && (
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(false)}
                            aria-label="Close navigation menu"
                            className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted lg:hidden"
                        >
                            <X size={20} aria-hidden="true" />
                        </button>
                    )}
                </div>

                {/* Navigation */}
                <nav className="flex-1 py-6 px-3 space-y-1 overflow-y-auto" aria-label="Workspace modules">
                    <div className={cn('px-3 mb-2', !showLabels && 'hidden')}>
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                            Operations
                        </span>
                    </div>
                    {navItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            onClick={handleNavClick}
                            title={!showLabels ? item.label : undefined}
                            className={({ isActive }) =>
                                cn(
                                    'flex items-center gap-3 px-3 py-2.5 rounded transition-all group',
                                    isActive
                                        ? 'bg-primary text-white shadow-judicial'
                                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                )
                            }
                        >
                            <span className={cn('shrink-0', !showLabels && 'mx-auto')}>{item.icon}</span>
                            {showLabels && <span className="text-sm font-medium">{item.label}</span>}
                        </NavLink>
                    ))}

                    {governanceItems.length > 0 && (
                        <>
                            <div className={cn('px-3 mt-7 mb-2', !showLabels && 'hidden')}>
                                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                                    Governance
                                </span>
                            </div>
                            {governanceItems.map((item) => (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    onClick={handleNavClick}
                                    title={!showLabels ? item.label : undefined}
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
                                                    !showLabels && 'mx-auto'
                                                )}
                                            >
                                                {item.icon}
                                            </span>
                                            {showLabels && <span className="text-sm font-medium">{item.label}</span>}
                                        </>
                                    )}
                                </NavLink>
                            ))}
                        </>
                    )}
                </nav>

                {/* System Exit */}
                <div className="p-4 border-t border-border">
                    <button
                        type="button"
                        onClick={handleLogout}
                        aria-label="System Exit and revoke session"
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded text-sm font-medium text-destructive hover:bg-destructive/5 transition-all"
                    >
                        <LogOut size={19} className={cn(!showLabels && 'mx-auto')} aria-hidden="true" />
                        {showLabels && <span>System Exit</span>}
                    </button>
                </div>
            </aside>

            {/* Main Column */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                {/* Offline PWA Banner */}
                {(!isOnline || !healthOk) && (
                    <div
                        role="status"
                        aria-live="polite"
                        className="bg-amber-50 border-b border-amber-200 px-4 sm:px-8 py-2 flex items-center justify-between text-xs text-amber-800"
                    >
                        <div className="flex items-center gap-2 font-semibold">
                            <WifiOff size={14} aria-hidden="true" />
                            <span>
                                {!isOnline
                                    ? 'Offline PWA Mode Active — Serving verified local IndexedDB cache. Changes will sync automatically on reconnection.'
                                    : 'API Node reconnecting — Cached judicial records remain available.'}
                            </span>
                        </div>
                    </div>
                )}

                {/* Top Header Bar */}
                <header className="h-16 sm:h-20 bg-white border-b border-border flex items-center justify-between px-3 sm:px-6 lg:px-8 shrink-0 gap-2 sm:gap-4">
                    <div className="flex items-center flex-1 min-w-0 max-w-2xl gap-2 sm:gap-4">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            aria-label={sidebarOpen ? 'Collapse navigation sidebar' : 'Open navigation sidebar'}
                            aria-expanded={sidebarOpen}
                            aria-controls="veritas-sidebar"
                            className="p-2 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
                            title="Toggle Navigation"
                        >
                            {isMobile && sidebarOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
                        </button>

                        {/* Global Semantic Search */}
                        <div className="relative flex-1 min-w-0 group" ref={searchBoxRef} role="search">
                            <Search
                                className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors pointer-events-none"
                                size={16}
                                aria-hidden="true"
                            />
                            <input
                                type="search"
                                dir="auto"
                                aria-label="Search Case ID, Party, or Evidence content"
                                placeholder="Search Case ID, Party, or Evidence..."
                                className="w-full bg-muted border border-transparent focus:border-border rounded-md py-2 sm:py-2.5 pl-9 sm:pl-11 pr-3 sm:pr-4 text-xs sm:text-sm focus:bg-white focus:ring-2 focus:ring-primary/10 outline-none transition-all"
                                value={searchQuery}
                                onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            {searchOpen && (
                                <div
                                    role="listbox"
                                    aria-label="Search results"
                                    className="absolute left-0 right-0 top-11 sm:top-12 bg-white border border-border rounded shadow-judicial-lg z-50 max-h-80 overflow-y-auto divide-y divide-border"
                                >
                                    {searchResults.length === 0 ? (
                                        <div className="p-4 text-xs text-muted-foreground" dir="auto">
                                            No matching records found for "{searchQuery}".
                                        </div>
                                    ) : (
                                        searchResults.map((res) => (
                                            <button
                                                type="button"
                                                role="option"
                                                key={`${res.type}-${res.id}`}
                                                onClick={() => handleSearchSelect(res)}
                                                className="w-full px-4 py-3 text-left hover:bg-muted/60 flex items-center justify-between gap-3 transition-colors"
                                            >
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-primary/10 text-primary shrink-0">
                                                            {res.type}
                                                        </span>
                                                        <p dir="auto" className="text-sm font-serif font-bold truncate">
                                                            {res.title}
                                                        </p>
                                                    </div>
                                                    <p dir="auto" className="text-xs text-muted-foreground truncate mt-0.5">
                                                        {res.description}
                                                    </p>
                                                </div>
                                                <ArrowUpRight size={15} className="text-muted-foreground shrink-0" aria-hidden="true" />
                                            </button>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-4 lg:gap-5 shrink-0">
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
                                type="button"
                                onClick={() => navigate('/ai-assistant')}
                                className="flex items-center gap-1.5 hover:text-primary transition-colors"
                                aria-label="Open Veritas AI Intelligence Hub"
                                title="Open Veritas AI Intelligence Hub"
                            >
                                <Cpu size={14} className="text-primary" aria-hidden="true" />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                    AI Node
                                </span>
                            </button>
                        </div>

                        {/* Notification Bell */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setNotifOpen(!notifOpen)}
                                aria-label={`Active intelligence alerts (${alerts.length})`}
                                aria-expanded={notifOpen}
                                className="text-muted-foreground hover:text-foreground relative p-1.5 rounded hover:bg-muted transition-colors"
                                title="AI Conflict & Governance Alerts"
                            >
                                <Bell size={19} aria-hidden="true" />
                                {alerts.length > 0 && (
                                    <span className="absolute top-1 right-1 w-2 h-2 bg-amber-500 rounded-full border-2 border-white" />
                                )}
                            </button>
                            {notifOpen && (
                                <div
                                    role="dialog"
                                    aria-label="Active Intelligence Alerts"
                                    className="absolute right-0 top-11 w-[calc(100vw-2rem)] sm:w-80 max-w-sm bg-white border border-border rounded shadow-judicial-lg z-50 overflow-hidden"
                                >
                                    <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-muted/40">
                                        <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
                                            Active Intelligence Alerts ({alerts.length})
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setNotifOpen(false);
                                                navigate('/ai-assistant');
                                            }}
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
                                                <button
                                                    type="button"
                                                    key={idx}
                                                    onClick={() => {
                                                        setNotifOpen(false);
                                                        navigate(a.case_id ? `/cases?caseId=${a.case_id}` : '/ai-assistant');
                                                    }}
                                                    className="w-full text-left p-3.5 hover:bg-muted/50 cursor-pointer block"
                                                >
                                                    <div className="flex items-center gap-1.5 text-xs font-bold text-destructive mb-0.5">
                                                        <AlertTriangle size={12} aria-hidden="true" />
                                                        <span>{a.type.replace(/_/g, ' ')}</span>
                                                        <span className="ml-auto text-[10px] font-mono text-muted-foreground">
                                                            {a.case_number}
                                                        </span>
                                                    </div>
                                                    <p dir="auto" className="text-xs text-slate-700 leading-snug">
                                                        {a.message}
                                                    </p>
                                                </button>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* User Identity & Active Designation Badge */}
                        <button
                            type="button"
                            onClick={() => navigate(userHasPermission(user, 'admin:read') ? '/admin' : '/dashboard')}
                            aria-label={`${displayName}, ${displayRole}`}
                            className="flex items-center gap-2.5 sm:gap-3 pl-2 sm:pl-4 lg:pl-5 border-l border-border cursor-pointer group text-right"
                            title={`${displayRole} — ${roleProfile.workspaceTitle}`}
                        >
                            <div className="text-right hidden sm:block">
                                <p className="text-sm font-bold leading-tight group-hover:text-primary">{displayName}</p>
                                <span
                                    className={cn(
                                        'inline-block mt-0.5 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider',
                                        roleProfile.badgeColor
                                    )}
                                >
                                    {displayRole}
                                </span>
                            </div>
                            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded bg-primary/10 flex items-center justify-center text-primary font-bold text-xs sm:text-sm shrink-0">
                                {initials}
                            </div>
                        </button>
                    </div>
                </header>

                {/* Main Content */}
                <main className="flex-1 overflow-y-auto bg-background p-4 sm:p-6 lg:p-8">
                    <div className="max-w-[1600px] mx-auto">{children}</div>
                </main>
            </div>
        </div>
    );
};

export default Layout;
