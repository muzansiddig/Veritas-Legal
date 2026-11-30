import { useEffect, useState } from 'react';
import {
    ShieldCheck, Users, Building2, Lock, CheckCircle2,
    AlertTriangle, UserPlus, RefreshCw, Database, X
} from 'lucide-react';
import { adminService } from '../services/api';
import { offlineDb } from '../services/offlineDb';
import { useAuth } from '../context/AuthContext';
import { userHasPermission } from '../config/rbac';

const AdminPage = () => {
    const { user } = useAuth();
    const [overview, setOverview] = useState<any>(null);
    const [auditLogs, setAuditLogs] = useState<any[]>([]);
    const [verifyResult, setVerifyResult] = useState<any>(null);
    const [cacheStats, setCacheStats] = useState<{ keys: number; lastUpdated: string | null; pendingSync: number }>({
        keys: 0,
        lastUpdated: null,
        pendingSync: 0,
    });
    const [loading, setLoading] = useState(true);
    const [verifying, setVerifying] = useState(false);

    // Invite Modal
    const [inviteOpen, setInviteOpen] = useState(false);
    const [inviteForm, setInviteForm] = useState({
        first_name: '',
        last_name: '',
        email: '',
        password: 'veritas2025',
        role: 'Lawyer',
    });
    const [msg, setMsg] = useState<string | null>(null);

    const isPrivileged = userHasPermission(user, 'admin:manage_users');

    const loadAll = async () => {
        setLoading(true);
        try {
            const [ov, logs, stats] = await Promise.all([
                adminService.getOverview(),
                adminService.getAuditLogs(),
                offlineDb.listCacheStats(),
            ]);
            setOverview(ov);
            setAuditLogs(logs);
            setVerifyResult(ov.audit_verification);
            setCacheStats(stats);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAll();
    }, []);

    const handleVerifyChain = async () => {
        setVerifying(true);
        try {
            const res = await adminService.verifyAuditChain();
            setVerifyResult(res);
            setMsg(
                res.verified
                    ? `Cryptographic SHA-256 chain verified intact across ${res.total_records} audit records.`
                    : `Tampering detected in ${res.tampered_records.length} record(s)!`
            );
        } finally {
            setVerifying(false);
        }
    };

    const handleInvite = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await adminService.inviteUser(inviteForm);
            setInviteOpen(false);
            setInviteForm({ first_name: '', last_name: '', email: '', password: 'veritas2025', role: 'Lawyer' });
            setMsg('Team member provisioned under isolated tenant RBAC.');
            await loadAll();
        } catch (err: any) {
            setMsg(err.response?.data?.detail || 'Failed to provision user.');
        }
    };

    const handleRoleChange = async (userId: string, newRole: string) => {
        try {
            await adminService.updateUser(userId, { role: newRole });
            setMsg(`Role updated to ${newRole} and recorded in SHA-256 audit log.`);
            await loadAll();
        } catch (err: any) {
            setMsg(err.response?.data?.detail || 'Insufficient privileges.');
        }
    };

    if (loading) {
        return <div className="p-16 text-center text-sm text-muted-foreground">Loading governance console...</div>;
    }

    const firm = overview?.firm;
    const users = overview?.users || [];
    const roles = overview?.available_roles || ['Judge', 'Managing Partner', 'Lawyer', 'Paralegal', 'Audit Officer', 'Admin'];

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-serif font-bold text-primary">Enterprise Governance &amp; Audit</h1>
                    <p className="text-muted-foreground text-sm mt-1">
                        Multi-tenant isolation profile, Role-Based Access Control (RBAC), cryptographic SHA-256 audit verification, and PWA offline storage.
                    </p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={handleVerifyChain}
                        disabled={verifying}
                        className="bg-white border border-border px-4 py-2.5 rounded text-xs font-bold flex items-center gap-2 hover:bg-muted"
                    >
                        <RefreshCw size={14} className={verifying ? 'animate-spin' : ''} />
                        Verify SHA-256 Audit Chain
                    </button>
                    {isPrivileged && (
                        <button
                            onClick={() => setInviteOpen(true)}
                            className="bg-primary text-white px-5 py-2.5 rounded text-xs font-bold shadow-judicial flex items-center gap-2 hover:bg-slate-800"
                        >
                            <UserPlus size={14} /> Provision Officer
                        </button>
                    )}
                </div>
            </div>

            {msg && (
                <div className="bg-primary text-white px-4 py-3 rounded text-xs font-bold flex items-center justify-between">
                    <span className="flex items-center gap-2"><ShieldCheck size={15} className="text-emerald-400" /> {msg}</span>
                    <button onClick={() => setMsg(null)}><X size={14} /></button>
                </div>
            )}

            {/* Top 3 Governance Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Tenant Isolation Card */}
                <div className="bg-white border border-border p-6 rounded shadow-sm space-y-3">
                    <div className="flex items-center gap-2 text-primary font-serif font-bold text-base">
                        <Building2 size={18} /> Tenant Firm Isolation
                    </div>
                    <p className="text-lg font-serif font-bold text-primary">{firm?.name || 'Veritas Chambers'}</p>
                    <p className="text-xs text-muted-foreground">
                        Jurisdiction: <strong className="text-foreground">{firm?.jurisdiction}</strong> • Currency: {firm?.currency}
                    </p>
                    <p className="text-[11px] font-mono text-muted-foreground truncate">
                        Tenant ID: {firm?.id}
                    </p>
                </div>

                {/* Cryptographic Audit Status Card */}
                <div className="bg-white border border-border p-6 rounded shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-primary font-serif font-bold text-base">
                            <Lock size={18} /> Cryptographic Integrity
                        </span>
                        {verifyResult?.verified ? (
                            <span className="px-2 py-0.5 rounded bg-steel-green/10 text-steel-green text-[10px] font-bold uppercase flex items-center gap-1">
                                <CheckCircle2 size={11} /> Verified Intact
                            </span>
                        ) : (
                            <span className="px-2 py-0.5 rounded bg-destructive/10 text-destructive text-[10px] font-bold uppercase flex items-center gap-1">
                                <AlertTriangle size={11} /> Anomaly
                            </span>
                        )}
                    </div>
                    <p className="text-2xl font-serif font-bold text-primary">
                        {verifyResult?.total_records ?? auditLogs.length} Chained Entries
                    </p>
                    <p className="text-[11px] font-mono text-muted-foreground truncate">
                        Head SHA-256: {verifyResult?.head_hash || 'GENESIS'}
                    </p>
                </div>

                {/* Offline PWA IndexedDB Card */}
                <div className="bg-white border border-border p-6 rounded shadow-sm space-y-3">
                    <div className="flex items-center gap-2 text-primary font-serif font-bold text-base">
                        <Database size={18} /> Offline PWA IndexedDB Cache
                    </div>
                    <p className="text-2xl font-serif font-bold text-primary">{cacheStats.keys} Cached Endpoints</p>
                    <p className="text-xs text-muted-foreground">
                        Pending Sync Queue: <strong className="font-mono">{cacheStats.pendingSync}</strong>
                    </p>
                    <p className="text-[11px] font-mono text-muted-foreground">
                        Last Sync: {cacheStats.lastUpdated ? new Date(cacheStats.lastUpdated).toLocaleTimeString() : 'Live'}
                    </p>
                </div>
            </div>

            {/* RBAC Team Directory */}
            <div className="bg-white border border-border rounded shadow-sm overflow-hidden">
                <div className="p-6 border-b border-border flex items-center justify-between">
                    <h3 className="font-serif font-bold text-lg text-primary flex items-center gap-2">
                        <Users size={18} /> Role-Based Access Control (RBAC) Directory
                    </h3>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        {users.length} Authorized Officers
                    </span>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-muted text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                            <tr>
                                <th className="px-6 py-3.5">Officer</th>
                                <th className="px-6 py-3.5">Institutional Email</th>
                                <th className="px-6 py-3.5">Assigned Role</th>
                                <th className="px-6 py-3.5">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-sm">
                            {users.map((u: any) => (
                                <tr key={u.id} className="hover:bg-muted/30">
                                    <td className="px-6 py-4 font-serif font-bold text-primary">
                                        {u.first_name} {u.last_name}
                                    </td>
                                    <td className="px-6 py-4 font-mono text-xs text-muted-foreground">{u.email}</td>
                                    <td className="px-6 py-4">
                                        {isPrivileged ? (
                                            <select
                                                value={u.role}
                                                onChange={(e) => handleRoleChange(u.id, e.target.value)}
                                                className="px-2.5 py-1 border border-border rounded text-xs font-bold bg-white"
                                            >
                                                {roles.map((r: string) => (
                                                    <option key={r} value={r}>{r}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <span className="text-xs font-bold bg-muted px-2.5 py-1 rounded">{u.role}</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-steel-green/10 text-steel-green">
                                            {u.is_active ? 'Active' : 'Suspended'}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Cryptographic Audit Ledger */}
            <div className="bg-white border border-border rounded shadow-sm overflow-hidden">
                <div className="p-6 border-b border-border flex items-center justify-between">
                    <h3 className="font-serif font-bold text-lg text-primary">Immutable Cryptographic Audit Ledger</h3>
                    <span className="text-[10px] font-mono text-muted-foreground">SHA-256 Hash-Chained Log</span>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-muted text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                            <tr>
                                <th className="px-6 py-3.5">Timestamp</th>
                                <th className="px-6 py-3.5">Actor</th>
                                <th className="px-6 py-3.5">Action</th>
                                <th className="px-6 py-3.5">Target</th>
                                <th className="px-6 py-3.5">Row SHA-256 Hash</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-xs">
                            {auditLogs.slice(0, 25).map((log: any) => (
                                <tr key={log.id} className="hover:bg-muted/30">
                                    <td className="px-6 py-3 font-mono text-muted-foreground whitespace-nowrap">
                                        {new Date(log.timestamp).toLocaleString()}
                                    </td>
                                    <td className="px-6 py-3 font-medium">{log.user_email}</td>
                                    <td className="px-6 py-3 font-bold text-primary">{log.action}</td>
                                    <td className="px-6 py-3 uppercase text-[10px] text-muted-foreground">{log.table_name}</td>
                                    <td className="px-6 py-3 font-mono text-[11px] text-steel-green">
                                        {(log.row_hash || '').slice(0, 26)}...
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Invite Officer Modal */}
            {inviteOpen && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white border border-border rounded shadow-judicial-lg w-full max-w-md overflow-hidden">
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/40">
                            <h3 className="font-serif font-bold text-lg text-primary">Provision Tenant Officer</h3>
                            <button onClick={() => setInviteOpen(false)}><X size={18} /></button>
                        </div>
                        <form onSubmit={handleInvite} className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                <input
                                    required
                                    placeholder="First Name"
                                    value={inviteForm.first_name}
                                    onChange={(e) => setInviteForm({ ...inviteForm, first_name: e.target.value })}
                                    className="px-3 py-2 border border-border rounded text-sm"
                                />
                                <input
                                    required
                                    placeholder="Last Name"
                                    value={inviteForm.last_name}
                                    onChange={(e) => setInviteForm({ ...inviteForm, last_name: e.target.value })}
                                    className="px-3 py-2 border border-border rounded text-sm"
                                />
                            </div>
                            <input
                                required
                                type="email"
                                placeholder="officer@court.gov"
                                value={inviteForm.email}
                                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                                className="w-full px-3 py-2 border border-border rounded text-sm"
                            />
                            <input
                                required
                                type="password"
                                placeholder="Initial Password"
                                value={inviteForm.password}
                                onChange={(e) => setInviteForm({ ...inviteForm, password: e.target.value })}
                                className="w-full px-3 py-2 border border-border rounded text-sm"
                            />
                            <select
                                value={inviteForm.role}
                                onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                                className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                            >
                                {roles.map((r: string) => (
                                    <option key={r} value={r}>{r}</option>
                                ))}
                            </select>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setInviteOpen(false)} className="px-4 py-2 border border-border rounded text-xs font-bold">
                                    Cancel
                                </button>
                                <button type="submit" className="px-5 py-2 bg-primary text-white rounded text-xs font-bold">
                                    Provision Account
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminPage;
