import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    Plus, Search, Filter, AlertCircle, FileText, ArrowLeft,
    CheckCircle2, Clock, Activity, BrainCircuit, ChevronRight,
    Download, Archive, Lock, Users, ShieldCheck, Upload, X,
    Loader2, DollarSign, AlertTriangle, Scale
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { caseService, analysisService, evidenceService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { userHasPermission } from '../config/rbac';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

const CasePage = () => {
    const { user } = useAuth();
    const canCreateCase = userHasPermission(user, 'cases:create');
    const canUpdateCase = userHasPermission(user, 'cases:update');
    const canLockCase = userHasPermission(user, 'cases:lock');
    const canSubmitDecision = userHasPermission(user, 'cases:decision_draft');
    const canUploadEvidence = userHasPermission(user, 'evidence:upload');
    const [searchParams, setSearchParams] = useSearchParams();
    const [cases, setCases] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [showFilterMenu, setShowFilterMenu] = useState(false);

    const [view, setView] = useState<'list' | 'detail'>('list');
    const [selectedCase, setSelectedCase] = useState<any | null>(null);
    const [activeTab, setActiveTab] = useState<'evidence' | 'timeline' | 'parties' | 'audit'>('evidence');
    const [timelineEvents, setTimelineEvents] = useState<any[]>([]);
    const [caseAuditLogs, setCaseAuditLogs] = useState<any[]>([]);
    const [timelineError, setTimelineError] = useState<string | null>(null);
    const [auditError, setAuditError] = useState<string | null>(null);

    // AI Drawer
    const [isAIPanelOpen, setIsAIPanelOpen] = useState(false);
    const [activeXAI, setActiveXAI] = useState<any | null>(null);
    const [analyzingId, setAnalyzingId] = useState<string | null>(null);

    // Modals
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [newCaseForm, setNewCaseForm] = useState({
        title: '',
        case_number: '',
        court: 'District Court of Appeals',
        judge: 'Hon. Vance Sterling',
        status: 'Active',
        procedural_progress: 20,
        plaintiff: '',
        defendant: '',
        description: '',
    });

    const [uploadModalOpen, setUploadModalOpen] = useState(false);
    const [uploadForm, setUploadForm] = useState({
        title: '',
        type: 'Contract',
        source: 'Court Filing',
        text_content: '',
        auto_analyze: true,
    });
    const [uploadFile, setUploadFile] = useState<File | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const [decisionModalOpen, setDecisionModalOpen] = useState(false);
    const [decisionDraft, setDecisionDraft] = useState('');
    const [toast, setToast] = useState<string | null>(null);

    const showToast = (msg: string) => {
        setToast(msg);
        setTimeout(() => setToast(null), 4000);
    };

    const loadCases = async () => {
        setLoading(true);
        try {
            const list = await caseService.list({
                status_filter: statusFilter === 'All' ? undefined : statusFilter,
                search: searchQuery || undefined,
            });
            setCases(list);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const openCaseDetail = async (caseId: string) => {
        setTimelineError(null);
        setAuditError(null);
        try {
            const fullCase = await caseService.get(caseId);
            setSelectedCase(fullCase);
            setDecisionDraft(fullCase.decision_draft || '');
            setView('detail');
            const reports = fullCase.metadata_fields?.xai_reports || [];
            setActiveXAI(reports.length > 0 ? reports[reports.length - 1] : null);

            const [tlRes, auditRes] = await Promise.allSettled([
                caseService.getTimeline(caseId),
                caseService.getAudit(caseId),
            ]);
            if (tlRes.status === 'fulfilled') {
                setTimelineEvents(tlRes.value);
            } else {
                setTimelineEvents([]);
                setTimelineError('Unable to load procedural timeline events for this docket.');
            }
            if (auditRes.status === 'fulfilled') {
                setCaseAuditLogs(auditRes.value);
            } else {
                setCaseAuditLogs([]);
                setAuditError('Unable to load system audit logs for this docket.');
            }
        } catch (err) {
            console.error(err);
            showToast('Failed to load case docket details.');
        }
    };

    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setCreateModalOpen(false);
                setUploadModalOpen(false);
                setDecisionModalOpen(false);
                setIsAIPanelOpen(false);
            }
        };
        document.addEventListener('keydown', handleEsc);
        return () => document.removeEventListener('keydown', handleEsc);
    }, []);

    useEffect(() => {
        loadCases();
    }, [statusFilter]);

    useEffect(() => {
        const cid = searchParams.get('caseId');
        const action = searchParams.get('action');
        if (cid) {
            openCaseDetail(cid);
        }
        if (action === 'new') {
            setCreateModalOpen(true);
        }
    }, [searchParams]);

    const filteredCases = cases.filter(
        (c) =>
            !searchQuery ||
            c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            c.case_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (c.court || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleCreateCase = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const created = await caseService.create({
                title: newCaseForm.title,
                case_number: newCaseForm.case_number,
                court: newCaseForm.court,
                judge: newCaseForm.judge,
                status: newCaseForm.status,
                procedural_progress: Number(newCaseForm.procedural_progress),
                description: newCaseForm.description,
                case_types: ['Litigation'],
                parties: {
                    plaintiff: newCaseForm.plaintiff || 'Petitioner',
                    defendant: newCaseForm.defendant || 'Respondent',
                },
            });
            setCreateModalOpen(false);
            setNewCaseForm({
                title: '',
                case_number: '',
                court: 'District Court of Appeals',
                judge: 'Hon. Vance Sterling',
                status: 'Active',
                procedural_progress: 20,
                plaintiff: '',
                defendant: '',
                description: '',
            });
            await loadCases();
            await openCaseDetail(created.id);
            showToast(`Docket ${created.case_number} registered and logged.`);
        } catch (err: any) {
            showToast(err.response?.data?.detail || 'Failed to create case.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleUploadEvidence = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedCase) return;
        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('title', uploadForm.title);
            fd.append('type', uploadForm.type);
            fd.append('source', uploadForm.source);
            fd.append('auto_analyze', String(uploadForm.auto_analyze));
            if (uploadForm.text_content.trim()) {
                fd.append('text_content', uploadForm.text_content.trim());
            }
            if (uploadFile) {
                fd.append('file', uploadFile);
            }
            await caseService.uploadEvidence(selectedCase.id, fd);
            setUploadModalOpen(false);
            setUploadForm({ title: '', type: 'Contract', source: 'Court Filing', text_content: '', auto_analyze: true });
            setUploadFile(null);
            await openCaseDetail(selectedCase.id);
            await loadCases();
            setIsAIPanelOpen(true);
            showToast('Exhibit hashed (SHA-256), chained, and analyzed by Veritas XAI.');
        } catch (err: any) {
            showToast(err.response?.data?.detail || 'Evidence upload failed.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleRunXAI = async (evId: string) => {
        setAnalyzingId(evId);
        try {
            const job = await analysisService.trigger(evId);
            if (job?.result) {
                setActiveXAI(job.result);
                setIsAIPanelOpen(true);
            }
            if (selectedCase) await openCaseDetail(selectedCase.id);
            showToast('Veritas XAI analysis completed.');
        } finally {
            setAnalyzingId(null);
        }
    };

    const handleInspectEvidenceXAI = async (ev: any) => {
        try {
            const job = await analysisService.status(ev.id);
            setActiveXAI({ ...job.result, evidence_title: ev.title });
            setIsAIPanelOpen(true);
        } catch {
            await handleRunXAI(ev.id);
        }
    };

    const handleDownloadEvidence = async (ev: any) => {
        try {
            const blob = await evidenceService.downloadBlob(ev.id);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = ev.file_name || `${ev.title}.txt`;
            a.click();
            URL.revokeObjectURL(url);
        } catch {
            showToast('Unable to download exhibit.');
        }
    };

    const handleExportDossier = async () => {
        if (!selectedCase) return;
        try {
            const html = await caseService.exportDossierHtml(selectedCase.id);
            const blob = new Blob([html], { type: 'text/html' });
            const url = URL.createObjectURL(blob);
            const win = window.open(url, '_blank');
            if (!win) {
                const a = document.createElement('a');
                a.href = url;
                a.download = `Veritas_Dossier_${selectedCase.case_number}.html`;
                a.click();
            }
            showToast('Official HTML Case Dossier generated.');
        } catch {
            showToast('Failed to export HTML dossier.');
        }
    };

    const handleLockCase = async () => {
        if (!selectedCase) return;
        try {
            await caseService.lock(selectedCase.id);
            await openCaseDetail(selectedCase.id);
            await loadCases();
            showToast(`Case ${selectedCase.case_number} cryptographically LOCKED.`);
        } catch (err: any) {
            showToast(err.response?.data?.detail || 'Requires Judge, Owner, or Admin role.');
        }
    };

    const handleSubmitDecision = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedCase) return;
        setSubmitting(true);
        try {
            await caseService.update(selectedCase.id, {
                decision_draft: decisionDraft,
                procedural_progress: Math.min(100, Math.max(selectedCase.procedural_progress || 0, 85)),
            });
            setDecisionModalOpen(false);
            await openCaseDetail(selectedCase.id);
            await loadCases();
            showToast('Judicial decision draft recorded to dossier.');
        } finally {
            setSubmitting(false);
        }
    };

    // Aggregate NER entities across all case XAI reports
    const caseEntities: any[] = [];
    if (selectedCase?.metadata_fields?.xai_reports) {
        const seen = new Set<string>();
        for (const rep of selectedCase.metadata_fields.xai_reports) {
            for (const ent of rep.entities || []) {
                const key = `${ent.label}:${ent.text}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    caseEntities.push(ent);
                }
            }
        }
    }

    return (
        <div className="flex h-full min-h-0 overflow-hidden -m-4 sm:-m-6 lg:-m-8">
            <div className="flex-1 flex flex-col min-w-0 bg-background overflow-y-auto">
                <div className="p-4 sm:p-6 md:p-10 max-w-6xl mx-auto w-full space-y-6 sm:space-y-8">
                    {toast && (
                        <div role="status" aria-live="polite" className="bg-primary text-white px-4 py-3 rounded shadow-judicial text-xs font-bold flex items-center justify-between">
                            <span className="flex items-center gap-2"><ShieldCheck size={15} className="text-emerald-400" aria-hidden="true" /> {toast}</span>
                            <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification"><X size={14} aria-hidden="true" /></button>
                        </div>
                    )}

                    {/* Header - Matches Image 1 */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                            {view === 'detail' && (
                                <button
                                    type="button"
                                    aria-label="Back to Judicial Archive"
                                    onClick={() => {
                                        setView('list');
                                        setSearchParams({});
                                    }}
                                    className="p-2 hover:bg-muted rounded transition-colors border border-border bg-white shrink-0"
                                >
                                    <ArrowLeft size={18} aria-hidden="true" />
                                </button>
                            )}
                            <div className="min-w-0">
                                <h1 dir="auto" className="text-2xl sm:text-3xl font-serif font-bold text-primary truncate">
                                    {view === 'list' ? 'Judicial Archive' : selectedCase?.title}
                                </h1>
                                <p dir="auto" className="text-muted-foreground text-sm font-medium mt-1">
                                    {view === 'list'
                                        ? 'Repository of active and archived legal matters.'
                                        : `Case ID: ${selectedCase?.case_number} • ${selectedCase?.court}`}
                                </p>
                            </div>
                        </div>
                        {view === 'list' ? (
                            canCreateCase && (
                                <button
                                    onClick={() => setCreateModalOpen(true)}
                                    className="bg-primary text-white px-6 py-2.5 rounded text-sm font-bold shadow-judicial flex items-center gap-2 hover:bg-slate-800 transition-colors"
                                >
                                    <Plus size={18} /> New Case Entry
                                </button>
                            )
                        ) : (
                            <div className="flex flex-wrap gap-2.5">
                                <button
                                    onClick={handleExportDossier}
                                    className="bg-white border border-border px-4 py-2 rounded text-xs font-bold flex items-center gap-2 hover:bg-muted transition-colors"
                                >
                                    <Download size={15} /> Export HTML Dossier
                                </button>
                                {canLockCase && selectedCase?.status !== 'Locked' && (
                                    <button
                                        onClick={handleLockCase}
                                        className="bg-white border border-border px-4 py-2 rounded text-xs font-bold flex items-center gap-2 hover:bg-destructive/5 hover:text-destructive transition-colors"
                                    >
                                        <Lock size={14} /> Lock Case
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {view === 'list' ? (
                        <div className="space-y-6">
                            {/* Search & Filter - Matches Image 1 */}
                            <div className="flex gap-4 relative">
                                <div className="relative flex-1">
                                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={19} />
                                    <input
                                        type="text"
                                        placeholder="Search archive..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full bg-white border border-border pl-12 pr-4 py-3 rounded text-sm focus:ring-1 focus:ring-primary outline-none"
                                    />
                                </div>
                                <div className="relative">
                                    <button
                                        onClick={() => setShowFilterMenu(!showFilterMenu)}
                                        className="px-5 py-3 border border-border rounded bg-white hover:bg-muted font-bold text-xs uppercase tracking-widest flex items-center gap-2"
                                    >
                                        <Filter size={15} /> {statusFilter === 'All' ? 'Filter' : statusFilter}
                                    </button>
                                    {showFilterMenu && (
                                        <div className="absolute right-0 top-12 w-44 bg-white border border-border rounded shadow-judicial-lg z-20 py-1">
                                            {['All', 'Active', 'Hearing Set', 'In Review', 'Conflict', 'Locked'].map((st) => (
                                                <button
                                                    key={st}
                                                    onClick={() => {
                                                        setStatusFilter(st);
                                                        setShowFilterMenu(false);
                                                    }}
                                                    className={cn(
                                                        'w-full text-left px-4 py-2 text-xs font-bold hover:bg-muted',
                                                        statusFilter === st ? 'text-primary bg-muted/60' : 'text-muted-foreground'
                                                    )}
                                                >
                                                    {st}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* 2-Column Case Cards Grid - Matches Image 1 */}
                            {loading ? (
                                <div className="p-16 text-center text-sm text-muted-foreground">Loading judicial archive...</div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {filteredCases.map((c) => {
                                        const hasConflict = (c.evidence || []).some((e: any) => e.status === 'Conflict Detected');
                                        return (
                                            <div
                                                key={c.id}
                                                onClick={() => openCaseDetail(c.id)}
                                                className="bg-white border border-border p-6 rounded shadow-sm hover:shadow-judicial hover:border-primary/40 transition-all cursor-pointer group flex flex-col"
                                            >
                                                <div className="flex justify-between items-start mb-4">
                                                    <span
                                                        className={cn(
                                                            'px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider text-white',
                                                            c.status === 'Conflict' ? 'bg-destructive' : 'bg-primary'
                                                        )}
                                                    >
                                                        {c.status}
                                                    </span>
                                                    <Lock
                                                        size={14}
                                                        className={cn(
                                                            c.status === 'Locked' ? 'text-primary' : 'text-muted-foreground'
                                                        )}
                                                    />
                                                </div>
                                                <h3 className="text-xl font-serif font-bold group-hover:text-primary transition-colors">
                                                    {c.title}
                                                </h3>
                                                <p className="font-mono text-[11px] text-muted-foreground mb-5 mt-0.5">
                                                    {c.case_number}
                                                </p>

                                                <div className="flex items-center justify-between mt-auto pt-5 border-t border-border">
                                                    <div className="space-y-1">
                                                        <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest leading-none">
                                                            Integrity
                                                        </p>
                                                        {hasConflict ? (
                                                            <div className="flex items-center gap-1 text-destructive">
                                                                <AlertTriangle size={12} />
                                                                <span className="text-xs font-bold font-mono">Conflict Flagged</span>
                                                            </div>
                                                        ) : (
                                                            <div className="flex items-center gap-1 text-steel-green">
                                                                <CheckCircle2 size={12} />
                                                                <span className="text-xs font-bold font-mono">Verified</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest leading-none">
                                                            Progress
                                                        </p>
                                                        <p className="text-xs font-bold font-mono text-primary mt-1">
                                                            {c.procedural_progress ?? 0}%
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    ) : (
                        /* Case Detail View */
                        selectedCase && (
                            <div className="space-y-8 animate-in fade-in duration-300">
                                {/* Context Bar */}
                                <div className="bg-white border border-border p-7 rounded shadow-sm flex flex-col lg:flex-row lg:items-center gap-8">
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-widest">
                                            Presiding Judge
                                        </p>
                                        <p className="font-serif font-bold text-primary">{selectedCase.judge}</p>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-widest">
                                            Parties
                                        </p>
                                        <p className="text-sm font-medium">
                                            {selectedCase.parties?.plaintiff || 'Petitioner'} v.{' '}
                                            {selectedCase.parties?.defendant || 'Respondent'}
                                        </p>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-widest">
                                            Status / Progress
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <select
                                                disabled={!canUpdateCase || selectedCase.status === 'Locked'}
                                                value={selectedCase.status}
                                                onChange={async (e) => {
                                                    const newStatus = e.target.value;
                                                    await caseService.update(selectedCase.id, { status: newStatus });
                                                    await openCaseDetail(selectedCase.id);
                                                    await loadCases();
                                                    showToast(`Docket status updated to ${newStatus}.`);
                                                }}
                                                className="text-xs font-mono font-bold text-primary border border-border rounded px-2 py-1 bg-white disabled:opacity-60"
                                            >
                                                {['Active', 'Hearing Set', 'In Review', 'Conflict', 'Pending', 'Closed', 'Locked'].map((st) => (
                                                    <option key={st} value={st}>{st}</option>
                                                ))}
                                            </select>
                                            <input
                                                type="number"
                                                min={0}
                                                max={100}
                                                disabled={!canUpdateCase || selectedCase.status === 'Locked'}
                                                defaultValue={selectedCase.procedural_progress || 0}
                                                key={`${selectedCase.id}-${selectedCase.procedural_progress}`}
                                                onBlur={async (e) => {
                                                    const val = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                                                    if (val !== selectedCase.procedural_progress) {
                                                        await caseService.update(selectedCase.id, { procedural_progress: val });
                                                        await openCaseDetail(selectedCase.id);
                                                        await loadCases();
                                                        showToast(`Procedural progress saved (${val}%).`);
                                                    }
                                                }}
                                                className="w-16 text-xs font-mono font-bold text-primary border border-border rounded px-2 py-1 bg-white disabled:opacity-60"
                                                title="Procedural Progress %"
                                            />
                                            <span className="text-xs font-mono text-muted-foreground">%</span>
                                        </div>
                                    </div>
                                    <div className="flex-1 flex flex-wrap justify-end gap-3">
                                        <button
                                            onClick={() => setIsAIPanelOpen(!isAIPanelOpen)}
                                            className="bg-muted border border-border px-4 py-2 rounded text-xs font-bold flex items-center gap-2 hover:bg-slate-200 transition-colors"
                                        >
                                            <BrainCircuit size={15} className="text-primary" /> AI Insights Drawer
                                        </button>
                                        {canSubmitDecision && (
                                            <button
                                                onClick={() => setDecisionModalOpen(true)}
                                                className="bg-primary text-white px-5 py-2 rounded text-xs font-bold shadow-judicial hover:bg-slate-800 transition-colors"
                                            >
                                                Submit Decision Draft
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {selectedCase.decision_draft && (
                                    <div className="bg-white border-l-4 border-primary border border-border p-5 rounded shadow-sm">
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">
                                            Recorded Judicial Decision Draft
                                        </p>
                                        <p className="text-sm text-slate-800 whitespace-pre-wrap">{selectedCase.decision_draft}</p>
                                    </div>
                                )}

                                {/* Sub-Navigation Tabs */}
                                <div className="flex gap-8 border-b border-border px-1 overflow-x-auto">
                                    {[
                                        { id: 'evidence', label: `Judicial Library (${selectedCase.evidence?.length || 0})`, icon: <Archive size={15} /> },
                                        { id: 'timeline', label: 'Procedural Events', icon: <Clock size={15} /> },
                                        { id: 'parties', label: `Affiliated Entities (${caseEntities.length})`, icon: <Users size={15} /> },
                                        { id: 'audit', label: `System Logs (${caseAuditLogs.length})`, icon: <Activity size={15} /> },
                                    ].map((tab) => (
                                        <button
                                            key={tab.id}
                                            onClick={() => setActiveTab(tab.id as any)}
                                            className={cn(
                                                'flex items-center gap-2 pb-3.5 text-xs font-bold uppercase tracking-widest transition-all border-b-2 whitespace-nowrap',
                                                activeTab === tab.id
                                                    ? 'border-primary text-primary'
                                                    : 'border-transparent text-muted-foreground hover:text-foreground'
                                            )}
                                        >
                                            {tab.icon} {tab.label}
                                        </button>
                                    ))}
                                </div>

                                {/* Tab 1: Judicial Library (Evidence) */}
                                {activeTab === 'evidence' && (
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-16">
                                        {(selectedCase.evidence || []).map((ev: any) => (
                                            <div
                                                key={ev.id}
                                                className={cn(
                                                    'bg-white border p-6 rounded shadow-sm hover:border-primary/40 transition-all flex gap-5',
                                                    ev.status === 'Conflict Detected' ? 'border-destructive/40' : 'border-border'
                                                )}
                                            >
                                                <div className="w-14 h-14 bg-muted rounded flex items-center justify-center text-primary shrink-0">
                                                    <FileText size={28} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-start justify-between gap-2 mb-1">
                                                        <h4 className="font-serif font-bold text-base leading-snug">{ev.title}</h4>
                                                        <button
                                                            onClick={() => handleDownloadEvidence(ev)}
                                                            className="text-muted-foreground hover:text-primary shrink-0"
                                                            title="Download Exhibit"
                                                        >
                                                            <Download size={16} />
                                                        </button>
                                                    </div>
                                                    <p className="text-[11px] text-muted-foreground font-mono mb-3 truncate">
                                                        SHA-256: {(ev.file_hash || '').slice(0, 22)}...
                                                    </p>
                                                    <div className="flex flex-wrap items-center gap-2 mb-4">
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
                                                        <span className="text-[10px] font-bold bg-muted text-muted-foreground px-2 py-0.5 rounded uppercase">
                                                            {ev.type}
                                                        </span>
                                                        <span className="text-[10px] font-mono font-bold bg-primary/5 text-primary px-2 py-0.5 rounded">
                                                            Risk: {ev.risk_score ?? 0}/100
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-2 pt-3 border-t border-border">
                                                        <button
                                                            onClick={() => handleInspectEvidenceXAI(ev)}
                                                            className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
                                                        >
                                                            <BrainCircuit size={13} /> View XAI Report
                                                        </button>
                                                        <span className="text-border">|</span>
                                                        <button
                                                            onClick={() => handleRunXAI(ev.id)}
                                                            disabled={analyzingId === ev.id}
                                                            className="text-[11px] font-bold text-muted-foreground hover:text-primary flex items-center gap-1"
                                                        >
                                                            {analyzingId === ev.id ? (
                                                                <><Loader2 size={12} className="animate-spin" /> Analyzing...</>
                                                            ) : (
                                                                'Re-Run XAI'
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}

                                        {canUploadEvidence && selectedCase.status !== 'Locked' && (
                                            <button
                                                onClick={() => setUploadModalOpen(true)}
                                                className="border border-border border-dashed p-10 rounded flex flex-col items-center justify-center text-center hover:bg-white hover:border-primary/50 transition-all group"
                                            >
                                                <div className="w-12 h-12 bg-muted rounded flex items-center justify-center text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors mb-2">
                                                    <Plus size={24} />
                                                </div>
                                                <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground group-hover:text-primary">
                                                    Add New Exhibit (OCR + XAI)
                                                </span>
                                            </button>
                                        )}
                                    </div>
                                )}

                                {/* Tab 2: Procedural Timeline */}
                                {activeTab === 'timeline' && (
                                    <div className="pb-16 pt-2">
                                        {timelineError ? (
                                            <div role="alert" className="bg-destructive/5 border border-destructive/30 rounded p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                <div className="flex items-center gap-2.5 text-destructive text-xs font-bold">
                                                    <AlertCircle size={16} aria-hidden="true" />
                                                    <span>{timelineError}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => selectedCase && openCaseDetail(selectedCase.id)}
                                                    className="px-4 py-2 bg-primary text-white rounded text-xs font-bold hover:bg-slate-800 shrink-0"
                                                >
                                                    Retry Fetch
                                                </button>
                                            </div>
                                        ) : timelineEvents.length === 0 ? (
                                            <div className="bg-white border border-border rounded p-8 text-center text-xs text-muted-foreground">
                                                No procedural events logged for this docket yet.
                                            </div>
                                        ) : (
                                            <div className="relative pl-10">
                                                <div className="absolute left-[18px] top-0 bottom-0 w-0.5 bg-border" />
                                                <div className="space-y-8">
                                                    {timelineEvents.map((ev, i) => (
                                                        <div key={i} className="relative">
                                                            <div
                                                                className={cn(
                                                                    'absolute -left-[28px] top-2 w-3 h-3 rounded-full border-2 border-white shadow-sm',
                                                                    ev.conflict ? 'bg-destructive animate-pulse' : 'bg-primary'
                                                                )}
                                                            />
                                                            <div
                                                                className={cn(
                                                                    'bg-white border p-5 rounded shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4',
                                                                    ev.conflict ? 'border-destructive/40 bg-destructive/[0.02]' : 'border-border'
                                                                )}
                                                            >
                                                                <div className="min-w-0">
                                                                    <p className="text-[11px] font-mono font-bold text-muted-foreground">
                                                                        {new Date(ev.date).toLocaleString()}
                                                                    </p>
                                                                    <h4 dir="auto" className="font-serif font-bold text-base mt-0.5">{ev.title}</h4>
                                                                    <p dir="auto" className="text-xs text-muted-foreground mt-1">{ev.description}</p>
                                                                </div>
                                                                {ev.conflict ? (
                                                                    <div className="flex items-center gap-1.5 text-destructive shrink-0">
                                                                        <AlertCircle size={15} aria-hidden="true" />
                                                                        <span className="text-[10px] font-bold uppercase tracking-widest">
                                                                            Inconsistency Found
                                                                        </span>
                                                                    </div>
                                                                ) : (
                                                                    <div className="flex items-center gap-1.5 text-steel-green shrink-0">
                                                                        <Lock size={13} aria-hidden="true" />
                                                                        <span className="text-[10px] font-bold uppercase tracking-widest">
                                                                            Immutable
                                                                        </span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Tab 3: Affiliated Entities (Parties + NER) */}
                                {activeTab === 'parties' && (
                                    <div className="space-y-6 pb-16">
                                        <div className="grid md:grid-cols-2 gap-6">
                                            <div className="bg-white border border-border p-6 rounded">
                                                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                                    Plaintiff / Petitioner
                                                </p>
                                                <p className="text-lg font-serif font-bold text-primary mt-1">
                                                    {selectedCase.parties?.plaintiff || 'Petitioner'}
                                                </p>
                                            </div>
                                            <div className="bg-white border border-border p-6 rounded">
                                                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                                    Defendant / Respondent
                                                </p>
                                                <p className="text-lg font-serif font-bold text-primary mt-1">
                                                    {selectedCase.parties?.defendant || 'Respondent'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="bg-white border border-border p-6 rounded">
                                            <h4 className="font-serif font-bold text-base text-primary mb-4">
                                                AI-Extracted Named Entities (NER) Across Case Exhibits
                                            </h4>
                                            {caseEntities.length === 0 ? (
                                                <p className="text-xs text-muted-foreground">
                                                    Upload and analyze exhibits to extract organizations, statutes, dates, and monetary entities.
                                                </p>
                                            ) : (
                                                <div className="flex flex-wrap gap-2.5">
                                                    {caseEntities.map((ent, idx) => (
                                                        <span
                                                            key={idx}
                                                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded border border-border bg-muted/40 text-xs"
                                                        >
                                                            <span className="text-[9px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                                                                {ent.label}
                                                            </span>
                                                            <span className="font-semibold">{ent.text}</span>
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Tab 4: Case Cryptographic Audit Logs */}
                                {activeTab === 'audit' && (
                                    <div className="mb-16">
                                        {auditError ? (
                                            <div role="alert" className="bg-destructive/5 border border-destructive/30 rounded p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                <div className="flex items-center gap-2.5 text-destructive text-xs font-bold">
                                                    <AlertCircle size={16} aria-hidden="true" />
                                                    <span>{auditError}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => selectedCase && openCaseDetail(selectedCase.id)}
                                                    className="px-4 py-2 bg-primary text-white rounded text-xs font-bold hover:bg-slate-800 shrink-0"
                                                >
                                                    Retry Fetch
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="bg-white border border-border rounded shadow-sm overflow-x-auto">
                                                <table className="w-full text-left">
                                                    <thead className="bg-muted text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                                                        <tr>
                                                            <th className="px-5 py-3">Timestamp</th>
                                                            <th className="px-5 py-3">Action</th>
                                                            <th className="px-5 py-3">Table</th>
                                                            <th className="px-5 py-3">SHA-256 Row Hash</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-border text-xs">
                                                        {caseAuditLogs.length === 0 ? (
                                                            <tr>
                                                                <td colSpan={4} className="px-5 py-8 text-center text-muted-foreground">
                                                                    No audit logs recorded for this docket yet.
                                                                </td>
                                                            </tr>
                                                        ) : (
                                                            caseAuditLogs.map((l) => (
                                                                <tr key={l.id}>
                                                                    <td className="px-5 py-3 font-mono text-muted-foreground">
                                                                {new Date(l.timestamp).toLocaleString()}
                                                            </td>
                                                            <td className="px-5 py-3 font-bold text-primary">{l.action}</td>
                                                            <td className="px-5 py-3 uppercase text-[10px]">{l.table_name}</td>
                                                            <td className="px-5 py-3 font-mono text-[11px] text-steel-green">
                                                                {(l.row_hash || '').slice(0, 24)}...
                                                            </td>
                                                                </tr>
                                                            ))
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )
                    )}
                </div>
            </div>

            {/* Right Slide-Over: Veritas XAI Report Drawer */}
            <aside
                className={cn(
                    'w-[440px] max-w-full bg-white border-l border-border transition-all duration-300 transform fixed right-0 top-20 bottom-0 z-40 shadow-2xl flex flex-col',
                    isAIPanelOpen ? 'translate-x-0' : 'translate-x-full'
                )}
            >
                <div className="p-5 border-b border-border flex items-center justify-between bg-primary text-white">
                    <div className="flex items-center gap-2.5">
                        <BrainCircuit size={20} className="text-amber-400" />
                        <div>
                            <h3 className="font-serif font-bold text-base leading-tight">Veritas XAI Report</h3>
                            <p className="text-[10px] uppercase tracking-widest text-white/60">
                                {activeXAI?.model_used || 'Veritas-XAI-Ensemble-v2'}
                            </p>
                        </div>
                    </div>
                    <button onClick={() => setIsAIPanelOpen(false)} className="hover:bg-white/10 p-1 rounded">
                        <ChevronRight size={20} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {!activeXAI ? (
                        <p className="text-sm text-muted-foreground italic">
                            Select an exhibit and click "View XAI Report" to inspect extracted clauses, ambiguities, contradictions, and reasoning traces.
                        </p>
                    ) : (
                        <>
                            {/* Risk & Integrity Header */}
                            <div className="grid grid-cols-3 gap-3">
                                <div className="p-3 rounded border border-border bg-muted/40">
                                    <p className="text-[9px] font-bold uppercase text-muted-foreground">Risk Score</p>
                                    <p className="text-xl font-serif font-bold text-primary mt-0.5">
                                        {activeXAI.overall_risk_score ?? 0}/100
                                    </p>
                                    <p className="text-[9px] font-bold text-amber-600">{activeXAI.risk_grade}</p>
                                </div>
                                <div className="p-3 rounded border border-border bg-muted/40">
                                    <p className="text-[9px] font-bold uppercase text-muted-foreground">Integrity</p>
                                    <p className="text-xl font-serif font-bold text-steel-green mt-0.5">
                                        {activeXAI.integrity_score ?? 100}%
                                    </p>
                                </div>
                                <div className="p-3 rounded border border-border bg-muted/40">
                                    <p className="text-[9px] font-bold uppercase text-muted-foreground">Exposure</p>
                                    <p className="text-base font-mono font-bold text-primary mt-1">
                                        ${Number(activeXAI.financial_exposure_usd || 0).toLocaleString()}
                                    </p>
                                </div>
                            </div>

                            {/* Summary */}
                            <div className="space-y-1.5">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                    Intelligence Summary
                                </span>
                                <p className="text-xs leading-relaxed text-slate-700 bg-muted/30 p-3.5 rounded border border-border">
                                    {activeXAI.summary}
                                </p>
                            </div>

                            {/* Risk Flags & Contradictions */}
                            {(activeXAI.risk_flags || []).length > 0 && (
                                <div className="space-y-2.5">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-destructive flex items-center gap-1.5">
                                        <AlertTriangle size={12} /> Contradictions &amp; Risk Flags ({activeXAI.risk_flags.length})
                                    </span>
                                    {activeXAI.risk_flags.map((flag: any, idx: number) => (
                                        <div key={idx} className="p-3.5 border border-destructive/30 bg-destructive/[0.03] rounded space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] font-bold text-destructive uppercase">
                                                    {flag.type.replace(/_/g, ' ')}
                                                </span>
                                                <span className="text-[9px] font-bold px-1.5 py-0.5 bg-destructive text-white rounded">
                                                    {flag.severity}
                                                </span>
                                            </div>
                                            <p className="text-xs font-medium text-slate-800">{flag.message}</p>
                                            {flag.recommendation && (
                                                <p className="text-[11px] text-muted-foreground italic">
                                                    Recommendation: {flag.recommendation}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Extracted Clauses */}
                            {(activeXAI.clauses || []).length > 0 && (
                                <div className="space-y-2.5">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                                        <Scale size={12} /> Extracted Clauses ({activeXAI.clauses.length})
                                    </span>
                                    {activeXAI.clauses.map((cl: any, idx: number) => (
                                        <div key={idx} className="p-3 border border-border rounded bg-white space-y-1">
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs font-bold text-primary">{cl.title}</span>
                                                <span className="text-[9px] font-mono bg-muted px-1.5 py-0.5 rounded">
                                                    {cl.section_ref}
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-muted-foreground leading-snug">{cl.excerpt}</p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Ambiguities */}
                            {(activeXAI.ambiguities || []).length > 0 && (
                                <div className="space-y-2.5">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-amber-700">
                                        Ambiguity Findings ({activeXAI.ambiguities.length})
                                    </span>
                                    {activeXAI.ambiguities.map((amb: any, idx: number) => (
                                        <div key={idx} className="p-3 border border-amber-200 bg-amber-50/50 rounded space-y-1">
                                            <p className="text-xs font-bold text-amber-900">"{amb.phrase}" [{amb.severity}]</p>
                                            <p className="text-[11px] text-slate-700">{amb.reason}</p>
                                            <p className="text-[11px] text-steel-green font-medium">
                                                Redline: {amb.suggested_redline}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Financial Insights */}
                            {(activeXAI.financial_insights || []).length > 0 && (
                                <div className="space-y-2.5">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1">
                                        <DollarSign size={12} /> Financial Insights
                                    </span>
                                    {activeXAI.financial_insights.map((fin: any, idx: number) => (
                                        <div key={idx} className="p-3 border border-border rounded bg-muted/30">
                                            <div className="flex justify-between">
                                                <span className="text-[10px] font-bold uppercase text-primary">{fin.category}</span>
                                                <span className="text-xs font-mono font-bold text-steel-green">{fin.amount_text}</span>
                                            </div>
                                            <p className="text-[11px] text-muted-foreground mt-1">{fin.risk_note}</p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* XAI Reasoning Path */}
                            {(activeXAI.reasoning_path || []).length > 0 && (
                                <div className="space-y-2">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                        Explainable Reasoning Path (XAI Trace)
                                    </span>
                                    <ol className="space-y-2">
                                        {activeXAI.reasoning_path.map((st: any, idx: number) => (
                                            <li key={idx} className="text-[11px] p-2.5 bg-muted/40 border border-border rounded">
                                                <div className="flex justify-between font-bold text-primary">
                                                    <span>{idx + 1}. {st.step}</span>
                                                    <span className="font-mono text-[10px] text-steel-green">{st.status}</span>
                                                </div>
                                                <p className="text-muted-foreground mt-0.5">{st.details}</p>
                                            </li>
                                        ))}
                                    </ol>
                                </div>
                            )}
                        </>
                    )}
                </div>

                <div className="p-4 border-t border-border bg-muted/50">
                    <button
                        onClick={handleExportDossier}
                        className="w-full bg-primary text-white py-3 rounded text-xs font-bold uppercase tracking-widest shadow-judicial hover:bg-slate-800 transition-colors"
                    >
                        Export Official HTML Dossier
                    </button>
                </div>
            </aside>

            {isAIPanelOpen && (
                <div onClick={() => setIsAIPanelOpen(false)} className="fixed inset-0 bg-black/40 z-30" />
            )}

            {/* Modal: Create New Case */}
            {createModalOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="modal-create-case-title"
                    className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
                >
                    <div className="bg-white border border-border rounded shadow-judicial-lg w-full max-w-xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/40">
                            <h3 id="modal-create-case-title" className="font-serif font-bold text-lg text-primary">Register New Case Entry</h3>
                            <button type="button" onClick={() => setCreateModalOpen(false)} aria-label="Close modal"><X size={18} aria-hidden="true" /></button>
                        </div>
                        <form onSubmit={handleCreateCase} className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Matter Title</label>
                                    <input
                                        required
                                        value={newCaseForm.title}
                                        onChange={(e) => setNewCaseForm({ ...newCaseForm, title: e.target.value })}
                                        placeholder="State vs. Acme Corp"
                                        className="w-full px-3 py-2 border border-border rounded text-sm"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Case Number</label>
                                    <input
                                        required
                                        value={newCaseForm.case_number}
                                        onChange={(e) => setNewCaseForm({ ...newCaseForm, case_number: e.target.value })}
                                        placeholder="CR-2025-0299-S"
                                        className="w-full px-3 py-2 border border-border rounded text-sm font-mono"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Court / Jurisdiction</label>
                                    <input
                                        required
                                        value={newCaseForm.court}
                                        onChange={(e) => setNewCaseForm({ ...newCaseForm, court: e.target.value })}
                                        className="w-full px-3 py-2 border border-border rounded text-sm"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Presiding Judge</label>
                                    <input
                                        required
                                        value={newCaseForm.judge}
                                        onChange={(e) => setNewCaseForm({ ...newCaseForm, judge: e.target.value })}
                                        className="w-full px-3 py-2 border border-border rounded text-sm"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Plaintiff</label>
                                    <input
                                        value={newCaseForm.plaintiff}
                                        onChange={(e) => setNewCaseForm({ ...newCaseForm, plaintiff: e.target.value })}
                                        placeholder="The People"
                                        className="w-full px-3 py-2 border border-border rounded text-sm"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Defendant</label>
                                    <input
                                        value={newCaseForm.defendant}
                                        onChange={(e) => setNewCaseForm({ ...newCaseForm, defendant: e.target.value })}
                                        placeholder="Acme Corp"
                                        className="w-full px-3 py-2 border border-border rounded text-sm"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Executive Summary</label>
                                <textarea
                                    rows={3}
                                    value={newCaseForm.description}
                                    onChange={(e) => setNewCaseForm({ ...newCaseForm, description: e.target.value })}
                                    className="w-full px-3 py-2 border border-border rounded text-sm"
                                />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setCreateModalOpen(false)} className="px-4 py-2 border border-border rounded text-xs font-bold">
                                    Cancel
                                </button>
                                <button type="submit" disabled={submitting} className="px-5 py-2 bg-primary text-white rounded text-xs font-bold">
                                    {submitting ? 'Creating...' : 'Create Case Docket'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Upload Exhibit */}
            {uploadModalOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="modal-upload-exhibit-title"
                    className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
                >
                    <div className="bg-white border border-border rounded shadow-judicial-lg w-full max-w-xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/40">
                            <h3 id="modal-upload-exhibit-title" className="font-serif font-bold text-lg text-primary flex items-center gap-2">
                                <Upload size={18} aria-hidden="true" /> Add Exhibit to Chain of Custody
                            </h3>
                            <button type="button" onClick={() => setUploadModalOpen(false)} aria-label="Close modal"><X size={18} aria-hidden="true" /></button>
                        </div>
                        <form onSubmit={handleUploadEvidence} className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Exhibit Title</label>
                                    <input
                                        required
                                        value={uploadForm.title}
                                        onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                                        placeholder="Exhibit C-05 Master Agreement"
                                        className="w-full px-3 py-2 border border-border rounded text-sm"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Category</label>
                                    <select
                                        value={uploadForm.type}
                                        onChange={(e) => setUploadForm({ ...uploadForm, type: e.target.value })}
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
                                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Source / Filing Party</label>
                                <input
                                    required
                                    value={uploadForm.source}
                                    onChange={(e) => setUploadForm({ ...uploadForm, source: e.target.value })}
                                    className="w-full px-3 py-2 border border-border rounded text-sm"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                    Upload File (PDF, TXT, DOC, Image)
                                </label>
                                <input
                                    type="file"
                                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                                    className="w-full text-xs border border-border rounded p-2 bg-muted/30"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                    Or Paste Legal Document / Testimony Text for Immediate OCR &amp; XAI
                                </label>
                                <textarea
                                    rows={5}
                                    value={uploadForm.text_content}
                                    onChange={(e) => setUploadForm({ ...uploadForm, text_content: e.target.value })}
                                    placeholder="Paste contract clauses, witness testimony, or forensic log excerpts..."
                                    className="w-full px-3 py-2 border border-border rounded text-sm"
                                />
                            </div>
                            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={uploadForm.auto_analyze}
                                    onChange={(e) => setUploadForm({ ...uploadForm, auto_analyze: e.target.checked })}
                                />
                                Automatically run Veritas XAI (Clause Extraction, Ambiguity, Contradictions &amp; Risk Score)
                            </label>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setUploadModalOpen(false)} className="px-4 py-2 border border-border rounded text-xs font-bold">
                                    Cancel
                                </button>
                                <button type="submit" disabled={submitting} className="px-5 py-2 bg-primary text-white rounded text-xs font-bold">
                                    {submitting ? 'Hashing & Analyzing...' : 'Upload & Hash Exhibit'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Submit Decision Draft */}
            {decisionModalOpen && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white border border-border rounded shadow-judicial-lg w-full max-w-xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/40">
                            <h3 className="font-serif font-bold text-lg text-primary">Submit Judicial Decision Draft</h3>
                            <button onClick={() => setDecisionModalOpen(false)}><X size={18} /></button>
                        </div>
                        <form onSubmit={handleSubmitDecision} className="p-6 space-y-4">
                            <textarea
                                rows={7}
                                required
                                value={decisionDraft}
                                onChange={(e) => setDecisionDraft(e.target.value)}
                                placeholder="Record formal judicial opinion, admissibility orders, and relief granted..."
                                className="w-full px-3.5 py-2.5 border border-border rounded text-sm"
                            />
                            <div className="flex justify-end gap-3">
                                <button type="button" onClick={() => setDecisionModalOpen(false)} className="px-4 py-2 border border-border rounded text-xs font-bold">
                                    Cancel
                                </button>
                                <button type="submit" disabled={submitting} className="px-5 py-2 bg-primary text-white rounded text-xs font-bold">
                                    {submitting ? 'Saving...' : 'Save Decision Draft'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CasePage;
