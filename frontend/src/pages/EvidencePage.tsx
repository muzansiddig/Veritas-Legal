import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    Shield, Search, Upload, FileText, CheckCircle2, AlertTriangle,
    Download, BrainCircuit, X, Loader2, Link2, Scale
} from 'lucide-react';
import { evidenceService, caseService, analysisService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { userHasPermission } from '../config/rbac';

const cn = (...inputs: (string | boolean | undefined)[]) => inputs.filter(Boolean).join(' ');

const EvidencePage = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const canUpload = userHasPermission(user, 'evidence:upload');
    const [searchParams] = useSearchParams();
    const [evidences, setEvidences] = useState<any[]>([]);
    const [cases, setCases] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [selectedEv, setSelectedEv] = useState<any | null>(null);
    const [analyzingId, setAnalyzingId] = useState<string | null>(null);

    // Upload Modal
    const [uploadOpen, setUploadOpen] = useState(false);
    const [uploadFile, setUploadFile] = useState<File | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({
        case_id: '',
        title: '',
        type: 'Contract',
        source: 'Court Filing',
        text_content: '',
        auto_analyze: true,
    });

    const loadAll = async () => {
        setLoading(true);
        try {
            const [evs, cs] = await Promise.all([evidenceService.listAll(), caseService.list()]);
            setEvidences(evs);
            setCases(cs);
            if (cs.length && !form.case_id) {
                setForm((prev) => ({ ...prev, case_id: cs[0].id }));
            }
            const targetId = searchParams.get('evidenceId');
            if (targetId) {
                const found = evs.find((e: any) => e.id === targetId);
                if (found) setSelectedEv(found);
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAll();
    }, []);

    const handleUpload = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.case_id) return;
        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('title', form.title);
            fd.append('type', form.type);
            fd.append('source', form.source);
            fd.append('auto_analyze', String(form.auto_analyze));
            if (form.text_content.trim()) fd.append('text_content', form.text_content.trim());
            if (uploadFile) fd.append('file', uploadFile);
            await caseService.uploadEvidence(form.case_id, fd);
            setUploadOpen(false);
            setUploadFile(null);
            setForm((p) => ({ ...p, title: '', text_content: '' }));
            await loadAll();
        } finally {
            setSubmitting(false);
        }
    };

    const handleAnalyze = async (ev: any) => {
        setAnalyzingId(ev.id);
        try {
            await analysisService.trigger(ev.id);
            await loadAll();
            const updated = (await evidenceService.listAll()).find((x: any) => x.id === ev.id);
            if (updated) setSelectedEv(updated);
        } finally {
            setAnalyzingId(null);
        }
    };

    const handleDownload = async (ev: any) => {
        const blob = await evidenceService.downloadBlob(ev.id);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = ev.file_name || `${ev.title}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const filtered = evidences.filter((ev) => {
        const matchStatus = statusFilter === 'All' || ev.status === statusFilter;
        const q = searchQuery.toLowerCase();
        const matchQuery =
            !q ||
            ev.title.toLowerCase().includes(q) ||
            (ev.case_number || '').toLowerCase().includes(q) ||
            (ev.extracted_text || '').toLowerCase().includes(q) ||
            (ev.file_hash || '').toLowerCase().includes(q);
        return matchStatus && matchQuery;
    });

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-serif font-bold text-primary">Evidence Intelligence Library</h1>
                    <p className="text-muted-foreground text-sm mt-1">
                        Cryptographically chained exhibits (SHA-256) with automated OCR, clause extraction, and conflict detection.
                    </p>
                </div>
                {canUpload && (
                    <button
                        onClick={() => setUploadOpen(true)}
                        className="bg-primary text-white px-5 py-2.5 rounded text-xs font-bold shadow-judicial flex items-center gap-2 hover:bg-slate-800 transition-colors"
                    >
                        <Upload size={15} /> Upload &amp; Analyze Exhibit
                    </button>
                )}
            </div>

            {/* Filters */}
            <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search exhibit titles, OCR content, SHA-256 hash, or case docket..."
                        className="w-full bg-white border border-border pl-12 pr-4 py-2.5 rounded text-sm outline-none focus:ring-1 focus:ring-primary"
                    />
                </div>
                <div className="flex gap-2">
                    {['All', 'Verified', 'Conflict Detected', 'Pending'].map((st) => (
                        <button
                            key={st}
                            onClick={() => setStatusFilter(st)}
                            className={cn(
                                'px-3.5 py-2 rounded text-[10px] font-bold uppercase tracking-wider border transition-colors',
                                statusFilter === st
                                    ? 'bg-primary text-white border-primary'
                                    : 'bg-white text-muted-foreground border-border hover:bg-muted'
                            )}
                        >
                            {st}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Exhibit List */}
                <div className="lg:col-span-2 space-y-4">
                    {loading ? (
                        <div className="p-16 text-center text-sm text-muted-foreground bg-white border border-border rounded">
                            Loading evidentiary vault...
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="p-16 text-center text-sm text-muted-foreground bg-white border border-border rounded">
                            No exhibits match your filter criteria.
                        </div>
                    ) : (
                        filtered.map((ev) => (
                            <div
                                key={ev.id}
                                onClick={() => setSelectedEv(ev)}
                                className={cn(
                                    'bg-white border p-5 rounded shadow-sm cursor-pointer transition-all hover:border-primary/50',
                                    selectedEv?.id === ev.id ? 'border-primary ring-1 ring-primary/20' : 'border-border'
                                )}
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex gap-4 min-w-0">
                                        <div className="w-12 h-12 bg-muted rounded flex items-center justify-center text-primary shrink-0">
                                            <FileText size={24} />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2 mb-1">
                                                <span
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        navigate(`/cases?caseId=${ev.case_id}`);
                                                    }}
                                                    className="text-[10px] font-mono font-bold bg-primary/10 text-primary px-2 py-0.5 rounded hover:underline"
                                                >
                                                    {ev.case_number}
                                                </span>
                                                <span className="text-[10px] font-bold uppercase bg-muted text-muted-foreground px-2 py-0.5 rounded">
                                                    {ev.type}
                                                </span>
                                                <span
                                                    className={cn(
                                                        'text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1',
                                                        ev.status === 'Verified'
                                                            ? 'bg-steel-green/10 text-steel-green'
                                                            : ev.status === 'Conflict Detected'
                                                            ? 'bg-destructive/10 text-destructive'
                                                            : 'bg-amber-100 text-amber-700'
                                                    )}
                                                >
                                                    {ev.status === 'Conflict Detected' ? <AlertTriangle size={10} /> : <CheckCircle2 size={10} />}
                                                    {ev.status}
                                                </span>
                                            </div>
                                            <h3 className="font-serif font-bold text-base text-primary">{ev.title}</h3>
                                            <p className="text-[11px] font-mono text-muted-foreground mt-1 truncate">
                                                SHA-256: {ev.file_hash?.slice(0, 28)}... • Prev: {ev.previous_hash?.slice(0, 12)}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <p className="text-[9px] font-bold uppercase text-muted-foreground">Risk Score</p>
                                        <p
                                            className={cn(
                                                'text-xl font-serif font-bold',
                                                (ev.risk_score || 0) >= 60 ? 'text-destructive' : (ev.risk_score || 0) >= 35 ? 'text-amber-600' : 'text-steel-green'
                                            )}
                                        >
                                            {ev.risk_score || 0}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Right Inspector Panel */}
                <div className="bg-white border border-border rounded shadow-sm p-6 h-fit sticky top-6 space-y-5">
                    {!selectedEv ? (
                        <div className="py-16 text-center space-y-3 text-muted-foreground">
                            <Shield size={36} className="mx-auto opacity-30" />
                            <p className="text-xs font-medium">
                                Select any exhibit to inspect its OCR text, SHA-256 chain of custody, extracted clauses, and XAI risk trace.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-start justify-between gap-2 pb-4 border-b border-border">
                                <div>
                                    <p className="text-[10px] font-mono font-bold text-muted-foreground">{selectedEv.case_number}</p>
                                    <h3 className="font-serif font-bold text-lg text-primary leading-snug">{selectedEv.title}</h3>
                                </div>
                                <button onClick={() => handleDownload(selectedEv)} className="p-2 border border-border rounded hover:bg-muted">
                                    <Download size={15} />
                                </button>
                            </div>

                            {/* Cryptographic Chain */}
                            <div className="p-3.5 bg-muted/40 border border-border rounded space-y-1.5 text-[11px] font-mono">
                                <p className="font-sans text-[10px] font-bold uppercase tracking-widest text-primary flex items-center gap-1.5">
                                    <Link2 size={12} className="text-steel-green" /> Cryptographic Custody Chain
                                </p>
                                <p className="truncate"><span className="text-muted-foreground">Hash:</span> {selectedEv.file_hash}</p>
                                <p className="truncate"><span className="text-muted-foreground">Prev:</span> {selectedEv.previous_hash}</p>
                            </div>

                            {/* Extracted OCR Preview */}
                            <div className="space-y-1.5">
                                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                    OCR / Extracted Text
                                </p>
                                <div className="p-3 bg-slate-50 border border-border rounded text-xs text-slate-700 max-h-36 overflow-y-auto whitespace-pre-wrap font-mono">
                                    {selectedEv.extracted_text || 'No text content stored.'}
                                </div>
                            </div>

                            {/* XAI Findings */}
                            {selectedEv.latest_analysis && (
                                <div className="space-y-3">
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-primary flex items-center gap-1.5">
                                        <Scale size={12} /> XAI Intelligence Summary
                                    </p>
                                    <p className="text-xs text-slate-700 leading-relaxed">
                                        {selectedEv.latest_analysis.summary}
                                    </p>
                                    {(selectedEv.latest_analysis.risk_flags || []).map((f: any, idx: number) => (
                                        <div key={idx} className="p-3 bg-destructive/5 border border-destructive/20 rounded text-xs">
                                            <p className="font-bold text-destructive text-[10px] uppercase">{f.type} • {f.severity}</p>
                                            <p className="text-slate-800 mt-0.5">{f.message}</p>
                                        </div>
                                    ))}
                                    {(selectedEv.latest_analysis.clauses || []).length > 0 && (
                                        <div className="space-y-1.5">
                                            <p className="text-[10px] font-bold uppercase text-muted-foreground">
                                                Extracted Clauses ({selectedEv.latest_analysis.clauses.length})
                                            </p>
                                            <div className="flex flex-wrap gap-1.5">
                                                {selectedEv.latest_analysis.clauses.map((c: any, idx: number) => (
                                                    <span key={idx} className="text-[10px] font-bold px-2 py-0.5 bg-primary/10 text-primary rounded">
                                                        {c.title}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            <button
                                onClick={() => handleAnalyze(selectedEv)}
                                disabled={analyzingId === selectedEv.id}
                                className="w-full py-2.5 bg-primary text-white rounded text-xs font-bold flex items-center justify-center gap-2 hover:bg-slate-800 transition-colors"
                            >
                                {analyzingId === selectedEv.id ? (
                                    <><Loader2 size={14} className="animate-spin" /> Running Veritas XAI...</>
                                ) : (
                                    <><BrainCircuit size={14} /> Run / Refresh XAI Analysis</>
                                )}
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Upload Exhibit Modal */}
            {uploadOpen && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white border border-border rounded shadow-judicial-lg w-full max-w-xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/40">
                            <h3 className="font-serif font-bold text-lg text-primary">Upload Evidence &amp; Run XAI</h3>
                            <button onClick={() => setUploadOpen(false)}><X size={18} /></button>
                        </div>
                        <form onSubmit={handleUpload} className="p-6 space-y-4">
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Case Docket</label>
                                <select
                                    required
                                    value={form.case_id}
                                    onChange={(e) => setForm({ ...form, case_id: e.target.value })}
                                    className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                                >
                                    {cases.map((c) => (
                                        <option key={c.id} value={c.id}>{c.case_number} — {c.title}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Exhibit Title</label>
                                    <input
                                        required
                                        value={form.title}
                                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                                        placeholder="Exhibit E-09 Vendor NDA"
                                        className="w-full px-3 py-2 border border-border rounded text-sm"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Type</label>
                                    <select
                                        value={form.type}
                                        onChange={(e) => setForm({ ...form, type: e.target.value })}
                                        className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                                    >
                                        <option>Contract</option>
                                        <option>Forensic Log</option>
                                        <option>Witness Statement</option>
                                        <option>Document</option>
                                        <option>Image</option>
                                    </select>
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">File (PDF, TXT, Image)</label>
                                <input
                                    type="file"
                                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                                    className="w-full text-xs border border-border rounded p-2 bg-muted/30"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                    Document Text (Optional if file provided)
                                </label>
                                <textarea
                                    rows={5}
                                    value={form.text_content}
                                    onChange={(e) => setForm({ ...form, text_content: e.target.value })}
                                    placeholder="Paste contract clauses, witness testimony, or exhibit content..."
                                    className="w-full px-3 py-2 border border-border rounded text-sm"
                                />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setUploadOpen(false)} className="px-4 py-2 border border-border rounded text-xs font-bold">
                                    Cancel
                                </button>
                                <button type="submit" disabled={submitting} className="px-5 py-2 bg-primary text-white rounded text-xs font-bold">
                                    {submitting ? 'Processing OCR & XAI...' : 'Ingest & Analyze'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default EvidencePage;
