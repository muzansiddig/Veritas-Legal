import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Briefcase, DollarSign, TrendingUp, AlertTriangle,
    Users, ArrowUpRight, Plus, Receipt, ShieldCheck
} from 'lucide-react';
import { dashboardService, billingService, adminService } from '../services/api';

const ManagingPartnerDashboard = () => {
    const navigate = useNavigate();
    const [analytics, setAnalytics] = useState<any>(null);
    const [invoices, setInvoices] = useState<any[]>([]);
    const [teamCount, setTeamCount] = useState<number>(0);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        Promise.all([
            dashboardService.getAnalytics(),
            billingService.list(),
            adminService.getOverview().catch(() => null),
        ])
            .then(([an, invs, ov]) => {
                setAnalytics(an);
                setInvoices(invs || []);
                setTeamCount(ov?.users?.length || 0);
            })
            .finally(() => setLoading(false));
    }, []);

    const fin = analytics?.financials || {};
    const ov = analytics?.overview || {};
    const matrix = analytics?.case_risk_matrix || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            {/* Executive Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-amber-600/10 text-amber-700 text-[10px] font-bold uppercase tracking-widest mb-2">
                        <Briefcase size={12} /> Managing Partner Executive Workspace
                    </div>
                    <h2 className="text-3xl font-serif font-bold text-primary">Firm Command &amp; Financial Oversight</h2>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Portfolio valuation, revenue realization, partner risk exposure, and team governance.
                    </p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <button
                        onClick={() => navigate('/billing')}
                        className="bg-white border border-border px-4 py-2.5 rounded text-xs font-bold flex items-center gap-2 hover:bg-muted"
                    >
                        <Receipt size={15} /> Issue Invoice
                    </button>
                    <button
                        onClick={() => navigate('/admin')}
                        className="bg-white border border-border px-4 py-2.5 rounded text-xs font-bold flex items-center gap-2 hover:bg-muted"
                    >
                        <Users size={15} /> Manage Team RBAC
                    </button>
                    <button
                        onClick={() => navigate('/cases?action=new')}
                        className="bg-primary text-white px-5 py-2.5 rounded text-xs font-bold shadow-judicial flex items-center gap-2 hover:bg-slate-800"
                    >
                        <Plus size={15} /> Open Matter
                    </button>
                </div>
            </div>

            {/* 4 Executive KPIs */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div onClick={() => navigate('/billing')} className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer hover:border-primary/40">
                    <div className="flex justify-between items-center mb-4">
                        <div className="p-2.5 rounded bg-steel-green/10 text-steel-green"><TrendingUp size={20} /></div>
                        <span className="text-[10px] font-bold uppercase bg-muted px-2 py-0.5 rounded">Realized</span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Settled Revenue</p>
                    <p className="text-3xl font-serif font-bold text-primary mt-1">
                        {loading ? '—' : `$${Number(fin.settled_revenue_usd || 0).toLocaleString()}`}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-2">
                        Unsettled: ${Number(fin.unsettled_receivables_usd || 0).toLocaleString()}
                    </p>
                </div>

                <div onClick={() => navigate('/analytics')} className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer hover:border-primary/40">
                    <div className="flex justify-between items-center mb-4">
                        <div className="p-2.5 rounded bg-amber-100 text-amber-700"><DollarSign size={20} /></div>
                        <span className="text-[10px] font-bold uppercase bg-amber-100 text-amber-800 px-2 py-0.5 rounded">AI Valuation</span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Contract Risk Exposure</p>
                    <p className="text-3xl font-serif font-bold text-primary mt-1">
                        {loading ? '—' : `$${Number(fin.detected_document_exposure_usd || 0).toLocaleString()}`}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-2">
                        {fin.verified_billable_hours || 0} verified billable hrs
                    </p>
                </div>

                <div onClick={() => navigate('/ai-assistant')} className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer hover:border-primary/40">
                    <div className="flex justify-between items-center mb-4">
                        <div className="p-2.5 rounded bg-destructive/10 text-destructive"><AlertTriangle size={20} /></div>
                        <span className="text-[10px] font-bold uppercase bg-destructive/10 text-destructive px-2 py-0.5 rounded">Risk Watch</span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Flagged Risk Signals</p>
                    <p className="text-3xl font-serif font-bold text-primary mt-1">{loading ? '—' : ov.total_risk_flags ?? 0}</p>
                    <p className="text-[11px] text-muted-foreground mt-2">
                        {ov.total_ambiguities_flagged ?? 0} ambiguities across {ov.total_cases ?? 0} matters
                    </p>
                </div>

                <div onClick={() => navigate('/admin')} className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer hover:border-primary/40">
                    <div className="flex justify-between items-center mb-4">
                        <div className="p-2.5 rounded bg-primary/10 text-primary"><Users size={20} /></div>
                        <span className="text-[10px] font-bold uppercase bg-steel-green/10 text-steel-green px-2 py-0.5 rounded flex items-center gap-1">
                            <ShieldCheck size={10} /> RBAC Active
                        </span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Authorized Personnel</p>
                    <p className="text-3xl font-serif font-bold text-primary mt-1">{loading ? '—' : String(teamCount).padStart(2, '0')}</p>
                    <p className="text-[11px] text-muted-foreground mt-2">Task Completion: {ov.task_completion_rate ?? 0}%</p>
                </div>
            </div>

            {/* Split: High-Risk Matter Portfolio + Receivables Ledger */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 bg-white border border-border rounded shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-border flex items-center justify-between">
                        <h3 className="font-serif font-bold text-lg text-primary">Matter Portfolio Risk &amp; Progress</h3>
                        <button onClick={() => navigate('/cases')} className="text-xs font-bold text-primary hover:underline">
                            Open Archive
                        </button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-muted text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                                <tr>
                                    <th className="px-6 py-3">Docket</th>
                                    <th className="px-6 py-3">Matter</th>
                                    <th className="px-6 py-3">Peak Risk</th>
                                    <th className="px-6 py-3">Progress</th>
                                    <th className="px-6 py-3 text-right">Open</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {matrix.map((row: any) => (
                                    <tr
                                        key={row.id}
                                        onClick={() => navigate(`/cases?caseId=${row.id}`)}
                                        className="hover:bg-muted/40 cursor-pointer"
                                    >
                                        <td className="px-6 py-4 font-mono text-xs font-bold text-primary">{row.case_number}</td>
                                        <td className="px-6 py-4 font-serif font-bold">{row.title}</td>
                                        <td className="px-6 py-4 font-mono text-xs font-bold">
                                            <span className={row.max_risk_score >= 60 ? 'text-destructive' : 'text-amber-600'}>
                                                {row.max_risk_score}/100
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 font-mono text-xs">{row.progress}%</td>
                                        <td className="px-6 py-4 text-right"><ArrowUpRight size={15} className="inline" /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Recent Disbursements */}
                <div className="bg-primary text-white p-6 rounded shadow-judicial-lg flex flex-col">
                    <div className="flex items-center justify-between mb-5">
                        <div>
                            <h3 className="font-serif font-bold text-lg">Executive Billing Pulse</h3>
                            <p className="text-[10px] uppercase tracking-widest text-white/60">Managing Partner Ledger</p>
                        </div>
                        <DollarSign size={20} className="text-amber-400" />
                    </div>
                    <div className="space-y-3 flex-1">
                        {invoices.slice(0, 4).map((inv: any) => (
                            <div
                                key={inv.id}
                                onClick={() => navigate('/billing')}
                                className="p-3.5 rounded bg-white/5 border border-white/10 hover:bg-white/10 cursor-pointer"
                            >
                                <div className="flex justify-between items-center text-xs">
                                    <span className="font-mono text-amber-400 font-bold">{inv.invoice_number}</span>
                                    <span className="font-mono font-bold">${(inv.total_amount / 100).toLocaleString()}</span>
                                </div>
                                <p className="text-sm font-medium mt-1 truncate">{inv.client_name}</p>
                                <p className="text-[10px] uppercase tracking-wider text-white/60 mt-0.5">{inv.status}</p>
                            </div>
                        ))}
                    </div>
                    <button
                        onClick={() => navigate('/billing')}
                        className="mt-5 w-full py-2.5 bg-white text-primary rounded text-xs font-bold hover:bg-slate-100"
                    >
                        Open Full Financial Ledger
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ManagingPartnerDashboard;
