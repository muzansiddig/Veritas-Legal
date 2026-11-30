import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Gavel, Users, Clock, AlertTriangle,
    ArrowUpRight, BrainCircuit, X, CheckCircle2, Loader2
} from 'lucide-react';
import { dashboardService, caseService, analysisService } from '../services/api';

const cn = (...inputs: (string | boolean | undefined)[]) => inputs.filter(Boolean).join(' ');

const JudgeDashboard = () => {
    const navigate = useNavigate();
    const [summary, setSummary] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [scanning, setScanning] = useState(false);
    const [scanBanner, setScanBanner] = useState<string | null>(null);

    // Decision Draft Modal
    const [draftModalOpen, setDraftModalOpen] = useState(false);
    const [draftCaseId, setDraftCaseId] = useState('');
    const [draftText, setDraftText] = useState('');
    const [savingDraft, setSavingDraft] = useState(false);

    const loadSummary = async () => {
        try {
            const data = await dashboardService.getSummary();
            setSummary(data);
            if (data.active_filings?.length && !draftCaseId) {
                setDraftCaseId(data.active_filings[0].id);
            }
        } catch (err) {
            console.error('Failed to load dashboard summary', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadSummary();
    }, []);

    const handleLaunchSystemAnalysis = async () => {
        setScanning(true);
        setScanBanner(null);
        try {
            const res = await analysisService.scanAll();
            setScanBanner(`Veritas XAI scanned ${res.processed} exhibit(s) — ${res.conflicts_detected} conflict/risk alert(s) updated.`);
            await loadSummary();
        } catch {
            setScanBanner('Unable to run system scan while offline.');
        } finally {
            setScanning(false);
        }
    };

    const handleSaveDraft = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!draftCaseId || !draftText.trim()) return;
        setSavingDraft(true);
        try {
            await caseService.update(draftCaseId, {
                decision_draft: draftText.trim(),
                status: 'In Review',
            });
            setDraftModalOpen(false);
            setDraftText('');
            setScanBanner('Judicial decision draft recorded and cryptographically logged to audit ledger.');
            await loadSummary();
        } finally {
            setSavingDraft(false);
        }
    };

    const kpis = summary?.kpis || {
        active_cases: 0,
        hearings_scheduled: 0,
        pending_decisions: 0,
        conflict_alerts: 0,
    };

    const filings = summary?.active_filings || [];
    const aiAlerts = summary?.ai_alerts || [];

    const pad2 = (n: number) => String(n).padStart(2, '0');

    const statusDotColor = (status: string) => {
        if (status === 'Active' || status === 'Verified') return 'bg-steel-green';
        if (status === 'Conflict') return 'bg-destructive';
        if (status === 'Locked') return 'bg-slate-600';
        return 'bg-amber-500';
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            {/* Header - Matches Image 2 */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-serif font-bold text-primary">Judicial Oversight</h2>
                    <p className="text-muted-foreground mt-1 text-sm">
                        High-level summary of active cases and procedural health.
                    </p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => navigate('/calendar')}
                        className="bg-white border border-border px-4 py-2.5 rounded text-sm font-bold hover:bg-muted transition-colors"
                    >
                        Session Calendar
                    </button>
                    <button
                        onClick={() => setDraftModalOpen(true)}
                        className="bg-primary text-white px-5 py-2.5 rounded text-sm font-bold shadow-judicial hover:bg-slate-800 transition-colors"
                    >
                        New Decision Draft
                    </button>
                </div>
            </div>

            {scanBanner && (
                <div className="bg-steel-green/10 border border-steel-green/20 text-steel-green px-4 py-3 rounded text-xs font-bold flex items-center justify-between">
                    <span className="flex items-center gap-2"><CheckCircle2 size={15} /> {scanBanner}</span>
                    <button onClick={() => setScanBanner(null)}><X size={14} /></button>
                </div>
            )}

            {/* 4 KPI Stat Cards - Matches Image 2 */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                    {
                        label: 'Active Cases',
                        value: pad2(kpis.active_cases),
                        icon: <Gavel size={22} />,
                        color: 'text-primary',
                        trend: `${kpis.readiness_score || 0}% avg progress`,
                        onClick: () => navigate('/cases'),
                    },
                    {
                        label: 'Hearings Today',
                        value: pad2(kpis.hearings_scheduled),
                        icon: <Users size={22} />,
                        color: 'text-steel-green',
                        trend: 'Next in 45m',
                        onClick: () => navigate('/calendar'),
                    },
                    {
                        label: 'Pending Decisions',
                        value: pad2(kpis.pending_decisions),
                        icon: <Clock size={22} />,
                        color: 'text-amber-500',
                        trend: 'Awaiting Ruling',
                        onClick: () => navigate('/cases'),
                    },
                    {
                        label: 'Conflict Alerts',
                        value: pad2(kpis.conflict_alerts),
                        icon: <AlertTriangle size={22} />,
                        color: 'text-destructive',
                        trend: kpis.conflict_alerts > 0 ? 'Action Required' : 'All Clear',
                        onClick: () => navigate('/ai-assistant'),
                    },
                ].map((stat, i) => (
                    <div
                        key={i}
                        onClick={stat.onClick}
                        className="bg-white p-6 border border-border rounded shadow-sm hover:shadow-judicial hover:border-primary/40 transition-all cursor-pointer group"
                    >
                        <div className="flex items-center justify-between mb-5">
                            <div className={cn('p-2.5 rounded bg-muted group-hover:bg-primary/5 transition-colors', stat.color)}>
                                {stat.icon}
                            </div>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground bg-muted px-2.5 py-1 rounded">
                                {stat.trend}
                            </span>
                        </div>
                        <h4 className="text-muted-foreground text-xs font-bold uppercase tracking-wider">{stat.label}</h4>
                        <p className="text-3xl font-serif font-bold mt-1 text-primary">
                            {loading ? '—' : stat.value}
                        </p>
                    </div>
                ))}
            </div>

            {/* Bottom 2-Column Split - Matches Image 2 */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Active Sessions & Filings */}
                <div className="lg:col-span-2 bg-white border border-border rounded shadow-sm flex flex-col">
                    <div className="p-6 border-b border-border flex items-center justify-between">
                        <h3 className="font-serif font-bold text-lg text-primary">Active Sessions &amp; Filings</h3>
                        <button
                            onClick={() => navigate('/cases')}
                            className="text-primary text-sm font-bold hover:underline"
                        >
                            View All
                        </button>
                    </div>
                    <div className="overflow-x-auto flex-1">
                        <table className="w-full text-left">
                            <thead className="bg-muted/70 text-[11px] font-bold text-muted-foreground uppercase tracking-widest">
                                <tr>
                                    <th className="px-6 py-3.5">Case ID</th>
                                    <th className="px-6 py-3.5">Parties</th>
                                    <th className="px-6 py-3.5">Status</th>
                                    <th className="px-6 py-3.5 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {loading ? (
                                    <tr>
                                        <td colSpan={4} className="px-6 py-10 text-center text-sm text-muted-foreground">
                                            Synchronizing judicial dockets...
                                        </td>
                                    </tr>
                                ) : filings.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="px-6 py-10 text-center text-sm text-muted-foreground">
                                            No active filings yet. Create a new case entry in Judicial Archive.
                                        </td>
                                    </tr>
                                ) : (
                                    filings.map((item: any) => (
                                        <tr
                                            key={item.id}
                                            onClick={() => navigate(`/cases?caseId=${item.id}`)}
                                            className="hover:bg-muted/50 transition-colors cursor-pointer"
                                        >
                                            <td className="px-6 py-4 text-sm font-mono font-bold text-primary">
                                                {item.case_number}
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="text-sm font-semibold text-foreground">{item.title}</p>
                                                <p className="text-[11px] text-muted-foreground">
                                                    {item.court} • {item.evidence_count} exhibit(s)
                                                </p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    <div className={cn('w-2 h-2 rounded-full', statusDotColor(item.status))} />
                                                    <span className="text-xs font-bold">{item.status}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        navigate(`/cases?caseId=${item.id}`);
                                                    }}
                                                    className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-primary transition-colors"
                                                    title="Open Case Dossier"
                                                >
                                                    <ArrowUpRight size={18} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Dark Navy Veritas AI Insights Panel - Matches Image 2 */}
                <div className="bg-primary text-white p-7 rounded shadow-judicial-lg flex flex-col">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-white/10 rounded flex items-center justify-center shrink-0">
                            <BrainCircuit size={22} className="text-amber-400" />
                        </div>
                        <div>
                            <h3 className="font-serif font-bold text-lg leading-tight">Veritas AI Insights</h3>
                            <p className="text-white/60 text-[10px] uppercase font-bold tracking-widest">
                                Analysis Engine Active
                            </p>
                        </div>
                    </div>

                    <div className="space-y-3.5 flex-1">
                        {aiAlerts.length === 0 ? (
                            <div className="bg-white/5 border border-white/10 p-4 rounded">
                                <p className="text-xs text-emerald-400 font-bold mb-1">Integrity Nominal</p>
                                <p className="text-sm text-white/80">
                                    All indexed exhibits verified clean. Run a full XAI scan to re-evaluate cross-case filings.
                                </p>
                            </div>
                        ) : (
                            aiAlerts.slice(0, 3).map((alert: any, idx: number) => (
                                <div
                                    key={idx}
                                    onClick={() => navigate(alert.case_id ? `/cases?caseId=${alert.case_id}` : '/ai-assistant')}
                                    className="bg-white/5 border border-white/10 p-4 rounded hover:bg-white/10 transition-colors cursor-pointer"
                                >
                                    <div className="flex items-center justify-between mb-1">
                                        <p
                                            className={cn(
                                                'text-xs font-bold',
                                                alert.severity === 'CRITICAL' || alert.severity === 'HIGH'
                                                    ? 'text-amber-400'
                                                    : 'text-emerald-400'
                                            )}
                                        >
                                            {alert.title}
                                        </p>
                                        <span className="text-[10px] font-mono text-white/50">{alert.case_number}</span>
                                    </div>
                                    <p className="text-sm font-medium text-white/90 leading-snug">{alert.message}</p>
                                </div>
                            ))
                        )}
                    </div>

                    <button
                        onClick={handleLaunchSystemAnalysis}
                        disabled={scanning}
                        className="mt-6 w-full bg-white text-primary py-3 rounded text-sm font-bold hover:bg-slate-100 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                        {scanning ? (
                            <>
                                <Loader2 size={16} className="animate-spin" /> Running XAI Contradiction Scan...
                            </>
                        ) : (
                            'Launch System Analysis'
                        )}
                    </button>
                </div>
            </div>

            {/* New Decision Draft Modal */}
            {draftModalOpen && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white border border-border rounded shadow-judicial-lg w-full max-w-xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/40">
                            <h3 className="font-serif font-bold text-lg text-primary">New Judicial Decision Draft</h3>
                            <button onClick={() => setDraftModalOpen(false)} className="text-muted-foreground hover:text-foreground">
                                <X size={18} />
                            </button>
                        </div>
                        <form onSubmit={handleSaveDraft} className="p-6 space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                    Target Case Docket
                                </label>
                                <select
                                    value={draftCaseId}
                                    onChange={(e) => setDraftCaseId(e.target.value)}
                                    required
                                    className="w-full px-3.5 py-2.5 border border-border rounded text-sm bg-white"
                                >
                                    {filings.map((f: any) => (
                                        <option key={f.id} value={f.id}>
                                            {f.case_number} — {f.title}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                    Opinion / Ruling Text
                                </label>
                                <textarea
                                    rows={6}
                                    required
                                    value={draftText}
                                    onChange={(e) => setDraftText(e.target.value)}
                                    placeholder="Enter judicial findings, evidentiary admissibility rulings, and procedural directives..."
                                    className="w-full px-3.5 py-2.5 border border-border rounded text-sm outline-none focus:ring-1 focus:ring-primary"
                                />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setDraftModalOpen(false)}
                                    className="px-4 py-2 border border-border rounded text-xs font-bold hover:bg-muted"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingDraft}
                                    className="px-5 py-2 bg-primary text-white rounded text-xs font-bold shadow-judicial"
                                >
                                    {savingDraft ? 'Recording...' : 'Record Decision Draft'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default JudgeDashboard;
