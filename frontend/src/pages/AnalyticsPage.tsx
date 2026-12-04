import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    BarChart3, ShieldCheck, AlertTriangle, DollarSign,
    Cpu, FileCheck2, ArrowUpRight, Scale
} from 'lucide-react';
import { dashboardService } from '../services/api';

const AnalyticsPage = () => {
    const navigate = useNavigate();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        dashboardService
            .getAnalytics()
            .then(setData)
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return <div className="p-16 text-center text-sm text-muted-foreground">Computing judicial and financial analytics...</div>;
    }

    const ov = data?.overview || {};
    const fin = data?.financials || {};
    const caseStatus = data?.case_status_distribution || [];
    const riskDist = data?.risk_distribution || [];
    const matrix = data?.case_risk_matrix || [];
    const maxRiskCount = Math.max(1, ...riskDist.map((r: any) => r.count));
    const maxCaseCount = Math.max(1, ...caseStatus.map((r: any) => r.count));

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            <div>
                <h1 className="text-3xl font-serif font-bold text-primary">Judicial &amp; Financial Analytics</h1>
                <p className="text-muted-foreground text-sm mt-1">
                    Real-time risk scoring, AI clause extraction telemetry, cryptographic integrity, and monetary exposure intelligence.
                </p>
            </div>

            {/* Top Metric Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white border border-border p-6 rounded shadow-sm">
                    <div className="flex justify-between items-center mb-3">
                        <Scale size={20} className="text-primary" />
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-muted rounded">XAI Clauses</span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Clauses Extracted</p>
                    <p className="text-3xl font-serif font-bold text-primary mt-1">{ov.total_clauses_extracted ?? 0}</p>
                    <p className="text-[11px] text-muted-foreground mt-2">{ov.total_ambiguities_flagged ?? 0} ambiguities flagged</p>
                </div>

                <div className="bg-white border border-border p-6 rounded shadow-sm min-w-0">
                    <div className="flex justify-between items-center mb-3">
                        <DollarSign size={20} className="text-steel-green" aria-hidden="true" />
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-steel-green/10 text-steel-green rounded">Exposure</span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Detected Document Exposure</p>
                    <p
                        title={`$${Number(fin.detected_document_exposure_usd || 0).toLocaleString()}`}
                        className="text-xl sm:text-2xl xl:text-[26px] font-serif font-bold text-primary mt-1 tabular-nums truncate"
                    >
                        ${Number(fin.detected_document_exposure_usd || 0).toLocaleString()}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-2 truncate">
                        Settled Ledger: ${Number(fin.settled_revenue_usd || 0).toLocaleString()}
                    </p>
                </div>

                <div className="bg-white border border-border p-6 rounded shadow-sm">
                    <div className="flex justify-between items-center mb-3">
                        <Cpu size={20} className="text-amber-500" />
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-muted rounded">
                            {ov.avg_ai_latency_ms || 0} ms avg
                        </span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">AI Pipeline Jobs</p>
                    <p className="text-3xl font-serif font-bold text-primary mt-1">{ov.total_xai_jobs ?? 0}</p>
                    <p className="text-[11px] text-muted-foreground mt-2">{ov.total_risk_flags ?? 0} total risk flags raised</p>
                </div>

                <div className="bg-white border border-border p-6 rounded shadow-sm">
                    <div className="flex justify-between items-center mb-3">
                        <ShieldCheck size={20} className="text-steel-green" />
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-steel-green/10 text-steel-green rounded">
                            {ov.audit_chain_verified ? 'SHA-256 Valid' : 'Review'}
                        </span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Audit Ledger Records</p>
                    <p className="text-3xl font-serif font-bold text-primary mt-1">{ov.audit_records_count ?? 0}</p>
                    <p className="text-[11px] text-muted-foreground mt-2">
                        Task Completion: {ov.task_completion_rate ?? 0}%
                    </p>
                </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Risk Score Distribution */}
                <div className="bg-white border border-border p-6 rounded shadow-sm space-y-5">
                    <div className="flex items-center justify-between">
                        <h3 className="font-serif font-bold text-lg text-primary flex items-center gap-2">
                            <AlertTriangle size={18} className="text-amber-500" /> Exhibit Risk Score Distribution
                        </h3>
                        <span className="text-[10px] font-mono uppercase text-muted-foreground">0–100 Scale</span>
                    </div>
                    <div className="space-y-4">
                        {riskDist.map((bucket: any) => {
                            const pct = Math.round((bucket.count / maxRiskCount) * 100);
                            const barColor = bucket.label.startsWith('CRITICAL')
                                ? 'bg-destructive'
                                : bucket.label.startsWith('ELEVATED')
                                ? 'bg-amber-500'
                                : bucket.label.startsWith('MODERATE')
                                ? 'bg-primary'
                                : 'bg-steel-green';
                            return (
                                <div key={bucket.label} className="space-y-1.5">
                                    <div className="flex justify-between text-xs font-bold">
                                        <span className="text-slate-700">{bucket.label}</span>
                                        <span className="font-mono text-primary">{bucket.count} exhibit(s)</span>
                                    </div>
                                    <div className="h-3 bg-muted rounded-full overflow-hidden">
                                        <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${Math.max(pct, bucket.count ? 8 : 0)}%` }} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Case Portfolio Distribution + Billing Summary */}
                <div className="bg-white border border-border p-6 rounded shadow-sm space-y-5">
                    <div className="flex items-center justify-between">
                        <h3 className="font-serif font-bold text-lg text-primary flex items-center gap-2">
                            <BarChart3 size={18} className="text-primary" /> Docket Status Breakdown
                        </h3>
                        <span className="text-[10px] font-mono uppercase text-muted-foreground">
                            {ov.total_cases ?? 0} Active Dockets
                        </span>
                    </div>
                    <div className="space-y-4">
                        {caseStatus.map((item: any) => {
                            const pct = Math.round((item.count / maxCaseCount) * 100);
                            return (
                                <div key={item.label} className="space-y-1.5">
                                    <div className="flex justify-between text-xs font-bold">
                                        <span>{item.label}</span>
                                        <span className="font-mono text-primary">{item.count}</span>
                                    </div>
                                    <div className="h-3 bg-muted rounded-full overflow-hidden">
                                        <div className="h-full bg-primary rounded-full" style={{ width: `${Math.max(pct, 10)}%` }} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <div className="pt-4 border-t border-border grid grid-cols-3 gap-3 text-center">
                        <div className="p-3 bg-muted/40 rounded">
                            <p className="text-[9px] font-bold uppercase text-muted-foreground">Settled</p>
                            <p className="text-sm font-mono font-bold text-steel-green mt-0.5">
                                ${Number(fin.settled_revenue_usd || 0).toLocaleString()}
                            </p>
                        </div>
                        <div className="p-3 bg-muted/40 rounded">
                            <p className="text-[9px] font-bold uppercase text-muted-foreground">Unsettled</p>
                            <p className="text-sm font-mono font-bold text-amber-600 mt-0.5">
                                ${Number(fin.unsettled_receivables_usd || 0).toLocaleString()}
                            </p>
                        </div>
                        <div className="p-3 bg-muted/40 rounded">
                            <p className="text-[9px] font-bold uppercase text-muted-foreground">Billable Hrs</p>
                            <p className="text-sm font-mono font-bold text-primary mt-0.5">
                                {fin.verified_billable_hours || 0}h
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Case Risk Matrix Table */}
            <div className="bg-white border border-border rounded shadow-sm overflow-hidden">
                <div className="p-6 border-b border-border flex items-center justify-between">
                    <h3 className="font-serif font-bold text-lg text-primary flex items-center gap-2">
                        <FileCheck2 size={18} /> Matter Risk &amp; Procedural Matrix
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-muted text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                            <tr>
                                <th className="px-6 py-3.5">Docket</th>
                                <th className="px-6 py-3.5">Matter</th>
                                <th className="px-6 py-3.5">Exhibits</th>
                                <th className="px-6 py-3.5">Peak Risk Score</th>
                                <th className="px-6 py-3.5">Conflicts</th>
                                <th className="px-6 py-3.5">Progress</th>
                                <th className="px-6 py-3.5 text-right">Inspect</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-sm">
                            {matrix.map((row: any) => (
                                <tr
                                    key={row.id}
                                    onClick={() => navigate(`/cases?caseId=${row.id}`)}
                                    className="hover:bg-muted/40 cursor-pointer"
                                >
                                    <td className="px-6 py-4 font-mono text-xs font-bold text-primary">{row.case_number}</td>
                                    <td dir="auto" className="px-6 py-4 font-serif font-bold">{row.title}</td>
                                    <td className="px-6 py-4 font-mono text-xs">{row.evidence_count}</td>
                                    <td className="px-6 py-4 font-mono text-xs font-bold">
                                        <span
                                            className={
                                                row.max_risk_score >= 60
                                                    ? 'text-destructive'
                                                    : row.max_risk_score >= 35
                                                    ? 'text-amber-600'
                                                    : 'text-steel-green'
                                            }
                                        >
                                            {row.max_risk_score}/100
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 font-mono text-xs">
                                        {row.conflicts > 0 ? (
                                            <span className="px-2 py-0.5 rounded bg-destructive/10 text-destructive font-bold">
                                                {row.conflicts} Flagged
                                            </span>
                                        ) : (
                                            <span className="text-steel-green font-bold">Clean</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 font-mono text-xs">{row.progress}%</td>
                                    <td className="px-6 py-4 text-right">
                                        <ArrowUpRight size={16} className="inline text-muted-foreground" />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default AnalyticsPage;
