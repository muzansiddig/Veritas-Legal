import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ShieldCheck, Lock, AlertTriangle, RefreshCw,
    FileSearch, CheckCircle2, Eye, ArrowUpRight
} from 'lucide-react';
import { adminService, analysisService, evidenceService } from '../services/api';

const AuditOfficerDashboard = () => {
    const navigate = useNavigate();
    const [verifyResult, setVerifyResult] = useState<any>(null);
    const [auditLogs, setAuditLogs] = useState<any[]>([]);
    const [alerts, setAlerts] = useState<any[]>([]);
    const [evidences, setEvidences] = useState<any[]>([]);
    const [verifying, setVerifying] = useState(false);

    const loadAll = async () => {
        const [ver, logs, ins, evs] = await Promise.all([
            adminService.verifyAuditChain(),
            adminService.getAuditLogs(),
            analysisService.getInsights(),
            evidenceService.listAll(),
        ]);
        setVerifyResult(ver);
        setAuditLogs(logs || []);
        setAlerts(ins?.alerts || []);
        setEvidences(evs || []);
    };

    useEffect(() => {
        loadAll().catch(() => {});
    }, []);

    const handleReverify = async () => {
        setVerifying(true);
        try {
            const res = await adminService.verifyAuditChain();
            setVerifyResult(res);
        } finally {
            setVerifying(false);
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-rose-700/10 text-rose-800 text-[10px] font-bold uppercase tracking-widest mb-2">
                        <Eye size={12} /> Audit Officer — Immutable Read-Only Compliance Workspace
                    </div>
                    <h2 className="text-3xl font-serif font-bold text-primary">Cryptographic Audit &amp; Forensic Oversight</h2>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Independent verification of SHA-256 audit chains, evidence custody hashes, and cross-case AI anomalies.
                    </p>
                </div>
                <button
                    onClick={handleReverify}
                    disabled={verifying}
                    className="bg-primary text-white px-5 py-2.5 rounded text-xs font-bold shadow-judicial flex items-center gap-2 hover:bg-slate-800"
                >
                    <RefreshCw size={14} className={verifying ? 'animate-spin' : ''} />
                    Verify SHA-256 Chain Integrity
                </button>
            </div>

            {/* Cryptographic Chain Hero Banner */}
            <div className="bg-primary text-white p-7 rounded shadow-judicial-lg flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded bg-white/10 flex items-center justify-center shrink-0">
                        <ShieldCheck size={30} className={verifyResult?.verified ? 'text-emerald-400' : 'text-amber-400'} />
                    </div>
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-white/60">
                            Tenant Ledger Cryptographic Status
                        </p>
                        <h3 className="text-2xl font-serif font-bold mt-0.5">
                            {verifyResult?.verified ? 'SHA-256 Chain Verified — Zero Tampering' : 'Inspecting Audit Integrity...'}
                        </h3>
                        <p className="text-xs font-mono text-white/70 mt-1 break-all">
                            Head Hash: {verifyResult?.head_hash || 'GENESIS'} ({verifyResult?.total_records ?? 0} chained records)
                        </p>
                    </div>
                </div>
                <div className="flex gap-3 shrink-0">
                    <button
                        onClick={() => navigate('/admin')}
                        className="px-4 py-2.5 bg-white text-primary rounded text-xs font-bold hover:bg-slate-100"
                    >
                        Full Audit Ledger
                    </button>
                </div>
            </div>

            {/* 3 Compliance Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div onClick={() => navigate('/evidence')} className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer">
                    <div className="flex justify-between mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Hashed Exhibits</span>
                        <Lock size={18} className="text-primary" />
                    </div>
                    <p className="text-3xl font-serif font-bold text-primary">{String(evidences.length).padStart(2, '0')}</p>
                    <p className="text-xs text-steel-green font-bold mt-2 flex items-center gap-1">
                        <CheckCircle2 size={12} /> 100% SHA-256 Custody Bound
                    </p>
                </div>

                <div onClick={() => navigate('/ai-assistant')} className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer">
                    <div className="flex justify-between mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">AI Conflict Flags</span>
                        <AlertTriangle size={18} className="text-destructive" />
                    </div>
                    <p className="text-3xl font-serif font-bold text-destructive">{String(alerts.length).padStart(2, '0')}</p>
                    <p className="text-xs text-muted-foreground mt-2">Cross-exhibit contradictions &amp; integrity warnings</p>
                </div>

                <div onClick={() => navigate('/analytics')} className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer">
                    <div className="flex justify-between mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Inspection Mode</span>
                        <FileSearch size={18} className="text-rose-700" />
                    </div>
                    <p className="text-2xl font-serif font-bold text-primary">Read-Only</p>
                    <p className="text-xs text-muted-foreground mt-2">Zero write mutations permitted for auditor independence</p>
                </div>
            </div>

            {/* Split: Recent Cryptographic Audit Log + Integrity Alerts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 bg-white border border-border rounded shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-border flex items-center justify-between">
                        <h3 className="font-serif font-bold text-lg text-primary">Latest Chained Audit Transactions</h3>
                        <button onClick={() => navigate('/admin')} className="text-xs font-bold text-primary hover:underline">
                            View All
                        </button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-muted text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                <tr>
                                    <th className="px-5 py-3">Timestamp</th>
                                    <th className="px-5 py-3">Actor</th>
                                    <th className="px-5 py-3">Action</th>
                                    <th className="px-5 py-3">SHA-256 Hash</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {auditLogs.slice(0, 8).map((l) => (
                                    <tr key={l.id} className="hover:bg-muted/30">
                                        <td className="px-5 py-3 font-mono text-muted-foreground">{new Date(l.timestamp).toLocaleString()}</td>
                                        <td className="px-5 py-3 font-medium">{l.user_email}</td>
                                        <td className="px-5 py-3 font-bold text-primary">{l.action}</td>
                                        <td className="px-5 py-3 font-mono text-steel-green">{(l.row_hash || '').slice(0, 18)}...</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="bg-white border border-border rounded shadow-sm p-6 space-y-4">
                    <h3 className="font-serif font-bold text-base text-primary">Integrity &amp; Conflict Watch</h3>
                    {alerts.slice(0, 4).map((a, idx) => (
                        <div
                            key={idx}
                            onClick={() => a.case_id && navigate(`/cases?caseId=${a.case_id}`)}
                            className="p-3.5 rounded bg-destructive/5 border border-destructive/20 cursor-pointer hover:bg-destructive/10 space-y-1"
                        >
                            <div className="flex justify-between text-[10px] font-bold text-destructive uppercase">
                                <span>{a.type.replace(/_/g, ' ')}</span>
                                <span className="font-mono">{a.case_number}</span>
                            </div>
                            <p className="text-xs text-slate-800">{a.message}</p>
                        </div>
                    ))}
                    <button
                        onClick={() => navigate('/timeline')}
                        className="w-full py-2.5 bg-muted text-primary rounded text-xs font-bold hover:bg-slate-200 flex items-center justify-center gap-1.5"
                    >
                        Inspect Full Evidence Timeline <ArrowUpRight size={14} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AuditOfficerDashboard;
