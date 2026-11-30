import { useEffect, useState } from 'react';
import {
    Plus, Search, TrendingUp, FileText, Download,
    Clock, ShieldCheck, CheckCircle2, X
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { billingService, caseService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { userHasPermission } from '../config/rbac';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

const BillingPage = () => {
    const { user } = useAuth();
    const canWriteBilling = userHasPermission(user, 'billing:write');
    const [invoices, setInvoices] = useState<any[]>([]);
    const [cases, setCases] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [modalOpen, setModalOpen] = useState(false);
    const [formError, setFormError] = useState('');

    const [form, setForm] = useState({
        client_name: '',
        case_id: '',
        description: 'Legal Representation & Evidence XAI Audit',
        amount_usd: '5000',
        billable_hours: '12.5',
        due_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    });

    const loadData = async () => {
        try {
            const [invs, cs] = await Promise.all([billingService.list(), caseService.list()]);
            setInvoices(invs);
            setCases(cs);
            if (cs.length && !form.case_id) {
                setForm((p) => ({ ...p, case_id: cs[0].id }));
            }
        } catch (err) {
            console.error(err);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');
        const parsedUsd = parseFloat(form.amount_usd || '0');
        const parsedHrs = parseFloat(form.billable_hours || '0');
        if (isNaN(parsedUsd) || parsedUsd < 0 || isNaN(parsedHrs) || parsedHrs < 0) {
            setFormError('Amount and billable hours must be non-negative numbers.');
            return;
        }
        try {
            const cents = Math.round(parsedUsd * 100);
            await billingService.create({
                client_name: form.client_name,
                case_id: form.case_id || null,
                total_amount: cents,
                billable_hours: parsedHrs,
                status: 'Pending',
                due_date: new Date(form.due_date).toISOString(),
                items: [{ description: form.description, amount: cents }],
            });
            setModalOpen(false);
            setForm((p) => ({ ...p, client_name: '' }));
            await loadData();
        } catch (err: any) {
            setFormError(err.response?.data?.detail || 'Failed to issue invoice.');
        }
    };

    const handleStatusUpdate = async (invId: string, status: string) => {
        await billingService.update(invId, { status });
        await loadData();
    };

    const handleExportInvoice = async (inv: any) => {
        const html = await billingService.exportHtml(inv.id);
        const blob = new Blob([html], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
    };

    const totalRevenue = invoices
        .filter((i) => i.status === 'Settled' || i.status === 'Paid')
        .reduce((acc, i) => acc + i.total_amount / 100, 0);
    const unsettled = invoices
        .filter((i) => i.status !== 'Settled' && i.status !== 'Paid')
        .reduce((acc, i) => acc + i.total_amount / 100, 0);
    const totalHours = invoices.reduce((acc, i) => acc + (i.billable_hours || 0), 0);

    const filtered = invoices.filter((inv) => {
        const matchSt = statusFilter === 'All' || inv.status === statusFilter;
        const q = searchQuery.toLowerCase();
        const matchQ =
            !q ||
            (inv.invoice_number || inv.id).toLowerCase().includes(q) ||
            (inv.client_name || '').toLowerCase().includes(q) ||
            inv.status.toLowerCase().includes(q);
        return matchSt && matchQ;
    });

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-serif font-bold text-primary">Financial Ledger</h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Official oversight of judicial fees, billable hours, and institutional settlements.
                    </p>
                </div>
                {canWriteBilling && (
                    <button
                        onClick={() => setModalOpen(true)}
                        className="bg-primary text-white px-6 py-2.5 rounded text-xs font-bold shadow-judicial flex items-center gap-2 hover:bg-slate-800 transition-colors"
                    >
                        <Plus size={16} /> New Disbursement
                    </button>
                )}
            </div>

            {/* Metrics */}
            <div className="grid md:grid-cols-3 gap-6">
                <div className="bg-white border border-border p-6 rounded shadow-sm">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-muted rounded text-primary"><TrendingUp size={22} /></div>
                        <span className="text-[9px] font-bold text-steel-green bg-steel-green/10 px-2 py-0.5 rounded uppercase">
                            Settled Funds
                        </span>
                    </div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Settled Institutional Revenue</p>
                    <h2 className="text-3xl font-serif font-bold mt-2 text-primary">${totalRevenue.toLocaleString()}</h2>
                </div>

                <div className="bg-white border border-border p-6 rounded shadow-sm">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-muted rounded text-amber-500"><Clock size={22} /></div>
                        <span className="text-[9px] font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded uppercase font-mono">
                            ACCOUNTS RECEIVABLE
                        </span>
                    </div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Unsettled Invoices</p>
                    <h2 className="text-3xl font-serif font-bold mt-2 text-amber-600">${unsettled.toLocaleString()}</h2>
                </div>

                <div className="bg-white border border-border p-6 rounded shadow-sm">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-muted rounded text-primary"><FileText size={22} /></div>
                        <span className="flex items-center gap-1 text-[9px] font-bold text-steel-green bg-steel-green/10 px-2 py-0.5 rounded uppercase">
                            <ShieldCheck size={10} /> Certified
                        </span>
                    </div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Verified Billable Hours</p>
                    <h2 className="text-3xl font-serif font-bold mt-2 text-primary">
                        {totalHours.toFixed(1)} <span className="text-sm font-sans font-medium text-muted-foreground">HRS</span>
                    </h2>
                </div>
            </div>

            {/* Filter & Table */}
            <div className="space-y-4">
                <div className="flex flex-col md:flex-row gap-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Filter ledger by reference, client entity, or status..."
                            className="w-full bg-white border border-border pl-12 pr-4 py-2.5 rounded text-sm outline-none focus:ring-1 focus:ring-primary"
                        />
                    </div>
                    <div className="flex gap-2">
                        {['All', 'Settled', 'Pending', 'Contested'].map((st) => (
                            <button
                                key={st}
                                onClick={() => setStatusFilter(st)}
                                className={cn(
                                    'px-3.5 py-2 rounded text-[10px] font-bold uppercase tracking-wider border',
                                    statusFilter === st ? 'bg-primary text-white border-primary' : 'bg-white border-border text-muted-foreground'
                                )}
                            >
                                {st}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="bg-white border border-border rounded shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-muted text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em]">
                                <tr>
                                    <th className="px-6 py-4 border-b border-border">System ID</th>
                                    <th className="px-6 py-4 border-b border-border">Target Entity</th>
                                    <th className="px-6 py-4 border-b border-border">Amount (USD)</th>
                                    <th className="px-6 py-4 border-b border-border">Due Date</th>
                                    <th className="px-6 py-4 border-b border-border">Ledger State</th>
                                    <th className="px-6 py-4 border-b border-border text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {filtered.map((inv) => (
                                    <tr key={inv.id} className="hover:bg-muted/40 transition-colors">
                                        <td className="px-6 py-4 font-mono text-xs font-bold text-primary">
                                            {inv.invoice_number || inv.id.slice(0, 10)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="font-serif font-bold text-sm">{inv.client_name || 'Client'}</p>
                                            <p className="text-[10px] text-muted-foreground">{inv.billable_hours || 0} billable hrs</p>
                                        </td>
                                        <td className="px-6 py-4 font-mono font-bold text-sm">
                                            ${(inv.total_amount / 100).toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4 font-mono text-xs text-muted-foreground">
                                            {inv.due_date?.slice(0, 10)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span
                                                className={cn(
                                                    'px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider',
                                                    inv.status === 'Settled' || inv.status === 'Paid'
                                                        ? 'bg-steel-green/10 text-steel-green'
                                                        : inv.status === 'Pending'
                                                        ? 'bg-amber-100 text-amber-700'
                                                        : 'bg-destructive/10 text-destructive'
                                                )}
                                            >
                                                {inv.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                {canWriteBilling && inv.status !== 'Settled' && (
                                                    <button
                                                        onClick={() => handleStatusUpdate(inv.id, 'Settled')}
                                                        className="text-[10px] font-bold px-2.5 py-1 rounded bg-steel-green/10 text-steel-green hover:bg-steel-green hover:text-white transition-colors flex items-center gap-1"
                                                    >
                                                        <CheckCircle2 size={11} /> Mark Settled
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleExportInvoice(inv)}
                                                    className="p-1.5 text-muted-foreground hover:text-primary"
                                                    title="Export Statement"
                                                >
                                                    <Download size={15} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* New Disbursement Modal */}
            {modalOpen && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white border border-border rounded shadow-judicial-lg w-full max-w-lg overflow-hidden">
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/40">
                            <h3 className="font-serif font-bold text-lg text-primary">Create Legal Disbursement / Invoice</h3>
                            <button onClick={() => setModalOpen(false)}><X size={18} /></button>
                        </div>
                        <form onSubmit={handleCreate} className="p-6 space-y-4">
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-muted-foreground">Client / Entity</label>
                                <input
                                    required
                                    value={form.client_name}
                                    onChange={(e) => setForm({ ...form, client_name: e.target.value })}
                                    placeholder="Sterling Global Corp"
                                    className="w-full px-3 py-2 border border-border rounded text-sm"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-muted-foreground">Associated Case</label>
                                <select
                                    value={form.case_id}
                                    onChange={(e) => setForm({ ...form, case_id: e.target.value })}
                                    className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                                >
                                    <option value="">General Retainer</option>
                                    {cases.map((c) => (
                                        <option key={c.id} value={c.id}>{c.case_number} — {c.title}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-muted-foreground">Amount (USD)</label>
                                    <input
                                        type="number"
                                        required
                                        value={form.amount_usd}
                                        onChange={(e) => setForm({ ...form, amount_usd: e.target.value })}
                                        className="w-full px-3 py-2 border border-border rounded text-sm"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-muted-foreground">Billable Hrs</label>
                                    <input
                                        type="number"
                                        step="0.5"
                                        value={form.billable_hours}
                                        onChange={(e) => setForm({ ...form, billable_hours: e.target.value })}
                                        className="w-full px-3 py-2 border border-border rounded text-sm"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-muted-foreground">Due Date</label>
                                    <input
                                        type="date"
                                        required
                                        value={form.due_date}
                                        onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                                        className="w-full px-3 py-2 border border-border rounded text-sm"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-muted-foreground">Line Item Description</label>
                                <input
                                    required
                                    value={form.description}
                                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                                    className="w-full px-3 py-2 border border-border rounded text-sm"
                                />
                            </div>
                            {formError && (
                                <p className="text-xs font-bold text-destructive bg-destructive/5 border border-destructive/20 p-2.5 rounded">
                                    {formError}
                                </p>
                            )}
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border border-border rounded text-xs font-bold">
                                    Cancel
                                </button>
                                <button type="submit" className="px-5 py-2 bg-primary text-white rounded text-xs font-bold">
                                    Issue Invoice
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BillingPage;
