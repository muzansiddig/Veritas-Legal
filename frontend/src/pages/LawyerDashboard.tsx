import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Clock, Zap, Plus, Search, ArrowUpRight } from 'lucide-react';
import { dashboardService } from '../services/api';

const LawyerDashboard = () => {
    const navigate = useNavigate();
    const [summary, setSummary] = useState<any>(null);
    const [filterText, setFilterText] = useState('');

    useEffect(() => {
        dashboardService.getSummary().then(setSummary).catch(() => {});
    }, []);

    const kpis = summary?.kpis || {};
    const filings = (summary?.active_filings || []).filter(
        (f: any) =>
            !filterText ||
            f.title.toLowerCase().includes(filterText.toLowerCase()) ||
            f.case_number.toLowerCase().includes(filterText.toLowerCase())
    );
    const aiAlerts = summary?.ai_alerts || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-serif font-bold text-primary">Case Preparation</h2>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Management of active firm matters, evidence submissions, and XAI risk review.
                    </p>
                </div>
                <button
                    onClick={() => navigate('/cases?action=new')}
                    className="bg-primary text-white px-6 py-2.5 rounded text-sm font-bold shadow-judicial flex items-center gap-2 hover:bg-slate-800 transition-colors"
                >
                    <Plus size={18} />
                    New Case File
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div
                    onClick={() => navigate('/cases')}
                    className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer hover:border-primary/40 transition-all"
                >
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                            My Active Cases
                        </span>
                        <FileText size={18} className="text-primary" />
                    </div>
                    <p className="text-3xl font-serif font-bold text-primary">{String(kpis.active_cases || 0).padStart(2, '0')}</p>
                    <div className="mt-4 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className="bg-primary h-full" style={{ width: `${kpis.readiness_score || 0}%` }} />
                    </div>
                    <p className="text-[10px] font-medium text-muted-foreground mt-2">
                        {kpis.readiness_score || 0}% Readiness score across all files
                    </p>
                </div>

                <div
                    onClick={() => navigate('/evidence')}
                    className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer hover:border-primary/40 transition-all"
                >
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                            Flagged / Pending Evidence
                        </span>
                        <Zap size={18} className="text-amber-500" />
                    </div>
                    <p className="text-3xl font-serif font-bold text-primary">{String(kpis.pending_evidence || 0).padStart(2, '0')}</p>
                    <p className="text-[10px] font-medium text-muted-foreground mt-4">
                        {kpis.conflict_alerts || 0} conflict(s) • {kpis.verified_evidence || 0} verified exhibits
                    </p>
                </div>

                <div
                    onClick={() => navigate('/tasks')}
                    className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer hover:border-primary/40 transition-all"
                >
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                            Open Court Deadlines
                        </span>
                        <Clock size={18} className="text-destructive" />
                    </div>
                    <p className="text-3xl font-serif font-bold text-primary">{String(kpis.open_tasks || 0).padStart(2, '0')}</p>
                    <div className="mt-4">
                        <span className="text-[10px] bg-destructive/10 text-destructive font-bold px-2 py-0.5 rounded">
                            {kpis.hearings_scheduled || 0} Upcoming Hearings
                        </span>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <div className="lg:col-span-3 bg-white border border-border rounded shadow-sm">
                    <div className="p-6 border-b border-border flex items-center justify-between">
                        <h3 className="font-serif font-bold text-lg text-primary">Active Case Load</h3>
                        <div className="relative">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="text"
                                placeholder="Filter cases..."
                                value={filterText}
                                onChange={(e) => setFilterText(e.target.value)}
                                className="pl-9 pr-3 py-1.5 bg-muted border-none rounded text-xs w-52 outline-none"
                            />
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-muted text-[11px] font-bold text-muted-foreground uppercase tracking-widest">
                                <tr>
                                    <th className="px-6 py-3">Case Reference</th>
                                    <th className="px-6 py-3">Matter / Parties</th>
                                    <th className="px-6 py-3">Progress</th>
                                    <th className="px-6 py-3">Status</th>
                                    <th className="px-6 py-3 text-right">Open</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {filings.map((item: any) => (
                                    <tr
                                        key={item.id}
                                        onClick={() => navigate(`/cases?caseId=${item.id}`)}
                                        className="hover:bg-muted/50 transition-colors cursor-pointer"
                                    >
                                        <td className="px-6 py-4 text-sm font-mono font-bold text-primary">{item.case_number}</td>
                                        <td className="px-6 py-4 text-sm font-medium">{item.title}</td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="flex-1 h-1.5 bg-muted rounded-full max-w-[100px]">
                                                    <div
                                                        className="bg-steel-green h-full rounded-full"
                                                        style={{ width: `${item.procedural_progress || 0}%` }}
                                                    />
                                                </div>
                                                <span className="text-[10px] font-bold text-muted-foreground">
                                                    {item.procedural_progress || 0}%
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-xs font-bold bg-muted px-2 py-1 rounded border border-border">
                                                {item.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <ArrowUpRight size={16} className="inline text-muted-foreground" />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="bg-white border border-border rounded shadow-sm p-6">
                        <h4 className="font-serif font-bold mb-4 text-primary">AI Risk Recommendations</h4>
                        <div className="space-y-4">
                            {aiAlerts.slice(0, 3).map((a: any, i: number) => (
                                <div
                                    key={i}
                                    onClick={() => navigate('/ai-assistant')}
                                    className="border-l-2 border-amber-500 pl-3.5 py-1 cursor-pointer hover:bg-muted/40"
                                >
                                    <p className="text-xs font-bold text-primary mb-1">{a.title}</p>
                                    <p className="text-xs text-muted-foreground leading-snug">{a.message}</p>
                                </div>
                            ))}
                        </div>
                        <button
                            onClick={() => navigate('/ai-assistant')}
                            className="w-full mt-5 py-2.5 bg-muted text-foreground text-xs font-bold rounded hover:bg-slate-200 transition-colors"
                        >
                            Open Veritas AI Hub
                        </button>
                    </div>

                    <div className="bg-primary text-white rounded p-6 shadow-judicial">
                        <div className="flex items-center gap-2 mb-3">
                            <Zap size={16} className="text-amber-400" />
                            <h4 className="text-sm font-bold">Cryptographic Integrity</h4>
                        </div>
                        <p className="text-xs text-white/75 leading-relaxed">
                            Every uploaded contract and exhibit is automatically hashed with SHA-256 and chained to previous filings for judicial admissibility.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LawyerDashboard;
