import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Settings, Users, ShieldCheck, Cpu, Database,
    Building2, ArrowUpRight, UserPlus, Activity
} from 'lucide-react';
import { adminService, dashboardService, healthService } from '../services/api';
import { offlineDb } from '../services/offlineDb';

const AdminDashboard = () => {
    const navigate = useNavigate();
    const [overview, setOverview] = useState<any>(null);
    const [analytics, setAnalytics] = useState<any>(null);
    const [health, setHealth] = useState<any>(null);
    const [cacheStats, setCacheStats] = useState<any>({ keys: 0, pendingSync: 0 });

    useEffect(() => {
        Promise.all([
            adminService.getOverview(),
            dashboardService.getAnalytics(),
            healthService.check().catch(() => null),
            offlineDb.listCacheStats(),
        ]).then(([ov, an, h, cs]) => {
            setOverview(ov);
            setAnalytics(an);
            setHealth(h);
            setCacheStats(cs);
        });
    }, []);

    const users = overview?.users || [];
    const roleCounts: Record<string, number> = {};
    for (const u of users) {
        roleCounts[u.role] = (roleCounts[u.role] || 0) + 1;
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-primary text-white text-[10px] font-bold uppercase tracking-widest mb-2">
                        <Settings size={12} /> System Administrator — Full Enterprise Governance
                    </div>
                    <h2 className="text-3xl font-serif font-bold text-primary">Enterprise System Control Center</h2>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Multi-tenant isolation health, RBAC officer directory, AI engine telemetry, and cryptographic audit integrity.
                    </p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => navigate('/analytics')}
                        className="bg-white border border-border px-4 py-2.5 rounded text-xs font-bold hover:bg-muted"
                    >
                        Platform Analytics
                    </button>
                    <button
                        onClick={() => navigate('/admin')}
                        className="bg-primary text-white px-5 py-2.5 rounded text-xs font-bold shadow-judicial flex items-center gap-2 hover:bg-slate-800"
                    >
                        <UserPlus size={15} /> RBAC &amp; Audit Console
                    </button>
                </div>
            </div>

            {/* 4 System Telemetry Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white border border-border p-6 rounded shadow-sm">
                    <div className="flex justify-between mb-3">
                        <Building2 size={20} className="text-primary" />
                        <span className="text-[10px] font-bold uppercase bg-steel-green/10 text-steel-green px-2 py-0.5 rounded">Isolated</span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Active Tenant</p>
                    <p className="text-base font-serif font-bold text-primary mt-1 truncate">{overview?.firm?.name || 'Veritas Chambers'}</p>
                    <p className="text-[11px] font-mono text-muted-foreground mt-2">{health?.database?.database_type || 'PostgreSQL / SQLite'}</p>
                </div>

                <div onClick={() => navigate('/admin')} className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer">
                    <div className="flex justify-between mb-3">
                        <Users size={20} className="text-sky-700" />
                        <span className="text-[10px] font-bold uppercase bg-muted px-2 py-0.5 rounded">RBAC</span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Provisioned Officers</p>
                    <p className="text-3xl font-serif font-bold text-primary mt-1">{String(users.length).padStart(2, '0')}</p>
                    <p className="text-[11px] text-muted-foreground mt-2">{Object.keys(roleCounts).length} active designations</p>
                </div>

                <div className="bg-white border border-border p-6 rounded shadow-sm">
                    <div className="flex justify-between mb-3">
                        <Cpu size={20} className="text-amber-500" />
                        <span className="text-[10px] font-mono font-bold bg-muted px-2 py-0.5 rounded">
                            {analytics?.overview?.avg_ai_latency_ms || 0} ms
                        </span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">AI Engine Node</p>
                    <p className="text-base font-mono font-bold text-primary mt-1">{health?.ai_engine || 'Veritas-XAI-v2'}</p>
                    <p className="text-[11px] text-muted-foreground mt-2">{analytics?.overview?.total_xai_jobs ?? 0} XAI jobs completed</p>
                </div>

                <div className="bg-white border border-border p-6 rounded shadow-sm">
                    <div className="flex justify-between mb-3">
                        <ShieldCheck size={20} className="text-steel-green" />
                        <span className="text-[10px] font-bold uppercase bg-steel-green/10 text-steel-green px-2 py-0.5 rounded">
                            {overview?.audit_verification?.verified ? 'Intact' : 'Check'}
                        </span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Audit &amp; Offline PWA</p>
                    <p className="text-3xl font-serif font-bold text-primary mt-1">
                        {overview?.audit_verification?.total_records ?? 0}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-2">
                        <Database size={10} className="inline mr-1" /> {cacheStats.keys} cached offline keys
                    </p>
                </div>
            </div>

            {/* Role Distribution & Quick Governance Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 bg-white border border-border rounded shadow-sm p-6 space-y-5">
                    <div className="flex items-center justify-between">
                        <h3 className="font-serif font-bold text-lg text-primary flex items-center gap-2">
                            <Activity size={18} /> Active RBAC Designation Matrix
                        </h3>
                        <button onClick={() => navigate('/admin')} className="text-xs font-bold text-primary hover:underline">
                            Edit Permissions &amp; Roles
                        </button>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        {Object.entries(roleCounts).map(([role, count]) => (
                            <div key={role} className="p-4 rounded border border-border bg-muted/30">
                                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{role}</p>
                                <p className="text-2xl font-serif font-bold text-primary mt-1">{count}</p>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="bg-primary text-white p-6 rounded shadow-judicial-lg space-y-4">
                    <h3 className="font-serif font-bold text-lg">Full-Access Modules</h3>
                    <p className="text-xs text-white/70">
                        As System Administrator, all judicial, financial, AI, and security modules are unlocked.
                    </p>
                    <div className="space-y-2 pt-2">
                        {[
                            { label: 'Governance, RBAC & SHA-256 Audit', path: '/admin' },
                            { label: 'Judicial Archive & Case Locks', path: '/cases' },
                            { label: 'Veritas AI Intelligence Hub', path: '/ai-assistant' },
                            { label: 'Financial Ledger & Invoices', path: '/billing' },
                        ].map((link) => (
                            <button
                                key={link.path}
                                onClick={() => navigate(link.path)}
                                className="w-full p-3 rounded bg-white/10 hover:bg-white/20 text-left text-xs font-bold flex items-center justify-between transition-colors"
                            >
                                <span>{link.label}</span>
                                <ArrowUpRight size={14} />
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
