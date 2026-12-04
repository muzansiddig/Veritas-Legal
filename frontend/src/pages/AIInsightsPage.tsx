import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    BrainCircuit, Upload, Sparkles, AlertTriangle, Scale,
    DollarSign, CheckCircle2, Send, Loader2, FileText, RefreshCw
} from 'lucide-react';
import { analysisService, caseService } from '../services/api';
import SafeMarkdown from '../components/SafeMarkdown';

const SAMPLE_CONTRACT = `MASTER ENTERPRISE CLOUD SERVICES & LICENSING AGREEMENT
Date: 2025-11-18
Between Sterling Global Corp ("Client") and CloudCorp Solutions ("Vendor").

Section 5.1 Indemnification & Liability: Vendor shall defend and indemnify Client with unlimited liability at Client's sole discretion for any intellectual property or patent infringement claim.
Section 6.2 Payment Terms & Penalties: Client shall remit $850,000 Net 30. Late remittance triggers a $45,000 liquidated damages penalty.
Section 8.1 Termination: Either party may terminate for material breach if not cured promptly or as soon as practicable using reasonable efforts.
Section 11.4 Governing Law: Disputes shall be resolved under District Court of Appeals jurisdiction and binding arbitration under Rule 26.`;

const SAMPLE_ARABIC_CONTRACT = `عقد توريد وترخيص خدمات سحابية مؤسسية — قضية رقم AR-2025-0114-C
التاريخ: 2025-11-10
بين شركة النيل للتقنية ("الطرف الأول") ومجموعة الأفق القابضة ("الطرف الثاني") أمام المحكمة التجارية العليا.

المادة 5: التعويض وتحديد المسؤولية — يتحمل المورد مسؤولية غير محدودة عن أي انتهاك لبراءات الاختراع أو الملكية الفكرية، ويحق للعميل فسخ العقد حسب تقديره المنفرد.
المادة 7: شروط الدفع والغرامات — تبلغ قيمة العقد 1,800,000 دولار أمريكي مع غرامة تأخير قدرها 150,000 دولار عند التأخر عن السداد.
المادة 9: الالتزامات والأداء — يلتزم الطرفان بـ بذل الجهود المعقولة لمعالجة أي إخلال جوهري في أقرب وقت ممكن وفق القانون الواجب التطبيق وقواعد التحكيم.`;

const AIInsightsPage = () => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<'analyzer' | 'alerts' | 'assistant'>('analyzer');

    // Live Contract / Document Intelligence Analyzer
    const [cases, setCases] = useState<any[]>([]);
    const [docTitle, setDocTitle] = useState('Master Cloud Services Agreement');
    const [docType] = useState('Contract');
    const [docCaseId, setDocCaseId] = useState('');
    const [docContent, setDocContent] = useState(SAMPLE_CONTRACT);
    const [docFile, setDocFile] = useState<File | null>(null);
    const [analyzing, setAnalyzing] = useState(false);
    const [analysisResult, setAnalysisResult] = useState<any | null>(null);

    // Firm Insights Feed
    const [insights, setInsights] = useState<any>(null);
    const [scanningAll, setScanningAll] = useState(false);

    // Grounded Legal AI Assistant
    const [question, setQuestion] = useState('');
    const [asking, setAsking] = useState(false);
    const [chatHistory, setChatHistory] = useState<Array<{ role: 'user' | 'ai'; text: string; meta?: any }>>([
        {
            role: 'ai',
            text: 'Veritas Legal Intelligence Assistant is online. Ask about active conflicts, contract ambiguities, financial exposure, or procedural deadlines across your firm tenant.',
        },
    ]);

    const loadInsights = async () => {
        try {
            const [ins, cs] = await Promise.all([analysisService.getInsights(), caseService.list()]);
            setInsights(ins);
            setCases(cs);
        } catch {
            // ignore offline
        }
    };

    useEffect(() => {
        loadInsights();
    }, []);

    const handleRunQuickAnalysis = async (e: React.FormEvent) => {
        e.preventDefault();
        setAnalyzing(true);
        try {
            let res;
            if (docFile) {
                const fd = new FormData();
                fd.append('file', docFile);
                if (docCaseId) fd.append('case_id', docCaseId);
                res = await analysisService.quickAnalyzeFile(fd);
            } else {
                res = await analysisService.quickAnalyze({
                    title: docTitle,
                    document_type: docType,
                    content: docContent,
                    case_id: docCaseId || undefined,
                });
            }
            setAnalysisResult(res);
        } finally {
            setAnalyzing(false);
        }
    };

    const handleScanAll = async () => {
        setScanningAll(true);
        try {
            await analysisService.scanAll();
            await loadInsights();
        } finally {
            setScanningAll(false);
        }
    };

    const handleAsk = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!question.trim()) return;
        const q = question.trim();
        setChatHistory((prev) => [...prev, { role: 'user', text: q }]);
        setQuestion('');
        setAsking(true);
        try {
            const res = await analysisService.ask(q, docCaseId || undefined);
            setChatHistory((prev) => [...prev, { role: 'ai', text: res.answer, meta: res }]);
        } catch {
            setChatHistory((prev) => [
                ...prev,
                { role: 'ai', text: 'Unable to reach Veritas AI Node. Check connection.' },
            ]);
        } finally {
            setAsking(false);
        }
    };

    const summary = insights?.summary || {};
    const alerts = insights?.alerts || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-serif font-bold text-primary flex items-center gap-3">
                        <BrainCircuit size={28} className="text-amber-500" /> Veritas AI Intelligence Hub
                    </h1>
                    <p className="text-muted-foreground text-sm mt-1">
                        OCR extraction, clause analysis, ambiguity detection, cross-exhibit contradiction scanning, risk scoring, and Explainable AI (XAI).
                    </p>
                </div>
                <button
                    onClick={handleScanAll}
                    disabled={scanningAll}
                    className="bg-primary text-white px-5 py-2.5 rounded text-xs font-bold shadow-judicial flex items-center gap-2 hover:bg-slate-800 transition-colors"
                >
                    {scanningAll ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                    Run Firm-Wide XAI Scan
                </button>
            </div>

            {/* Sub-Navigation */}
            <div className="flex flex-wrap gap-2 sm:gap-3 border-b border-border pb-3" role="tablist" aria-label="AI Intelligence Hub sections">
                {[
                    { id: 'analyzer', label: 'Contract & Document XAI Analyzer' },
                    { id: 'alerts', label: `Cross-Case Conflict Monitor (${alerts.length})` },
                    { id: 'assistant', label: 'Grounded Legal AI Assistant' },
                ].map((t) => (
                    <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === t.id}
                        onClick={() => setActiveTab(t.id as any)}
                        className={`px-3 sm:px-4 py-2 rounded text-xs font-bold uppercase tracking-wider transition-all ${
                            activeTab === t.id
                                ? 'bg-primary text-white shadow-judicial'
                                : 'bg-white border border-border text-muted-foreground hover:text-primary'
                        }`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* Tab 1: Contract & Document Analyzer */}
            {activeTab === 'analyzer' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <form onSubmit={handleRunQuickAnalysis} className="lg:col-span-5 bg-white border border-border p-6 rounded shadow-sm space-y-4 h-fit">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="font-serif font-bold text-lg text-primary">Document Input</h3>
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDocFile(null);
                                        setDocTitle('Master Cloud Services Agreement');
                                        setDocContent(SAMPLE_CONTRACT);
                                    }}
                                    className="text-[10px] font-bold uppercase text-primary hover:underline flex items-center gap-1"
                                >
                                    <Sparkles size={12} /> EN Sample
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDocFile(null);
                                        setDocTitle('عقد توريد وترخيص خدمات سحابية');
                                        setDocContent(SAMPLE_ARABIC_CONTRACT);
                                    }}
                                    className="text-[10px] font-bold text-amber-700 hover:underline flex items-center gap-1"
                                >
                                    <Sparkles size={12} /> عقد عربي تجريبي
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label htmlFor="ai-doc-title" className="block text-[10px] font-bold uppercase text-muted-foreground">
                                    Document Title
                                </label>
                                <input
                                    id="ai-doc-title"
                                    dir="auto"
                                    value={docTitle}
                                    onChange={(e) => setDocTitle(e.target.value)}
                                    className="w-full px-3 py-2 border border-border rounded text-sm"
                                />
                            </div>
                            <div className="space-y-1">
                                <label htmlFor="ai-case-scope" className="block text-[10px] font-bold uppercase text-muted-foreground">
                                    Cross-Check Case
                                </label>
                                <select
                                    id="ai-case-scope"
                                    value={docCaseId}
                                    onChange={(e) => setDocCaseId(e.target.value)}
                                    className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                                >
                                    <option value="">Standalone Analysis</option>
                                    {cases.map((c) => (
                                        <option key={c.id} value={c.id}>{c.case_number} — {c.title}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label htmlFor="ai-doc-file" className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                                <Upload size={12} aria-hidden="true" /> Upload PDF / TXT / Image for OCR (Optional)
                            </label>
                            <input
                                id="ai-doc-file"
                                type="file"
                                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                                className="w-full text-xs border border-border rounded p-2 bg-muted/30"
                            />
                            {docFile && (
                                <p className="text-[11px] font-mono text-steel-green">Selected file: {docFile.name}</p>
                            )}
                        </div>

                        <div className="space-y-1">
                            <label htmlFor="ai-doc-content" className="block text-[10px] font-bold uppercase text-muted-foreground">
                                Legal Document / Contract / Testimony Text
                            </label>
                            <textarea
                                id="ai-doc-content"
                                dir="auto"
                                rows={10}
                                value={docContent}
                                onChange={(e) => setDocContent(e.target.value)}
                                placeholder="Paste any contract, legal brief, or witness statement..."
                                className="w-full px-3.5 py-2.5 border border-border rounded text-xs font-mono leading-relaxed"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={analyzing}
                            className="w-full py-3 bg-primary text-white rounded text-xs font-bold uppercase tracking-widest shadow-judicial hover:bg-slate-800 flex items-center justify-center gap-2"
                        >
                            {analyzing ? (
                                <><Loader2 size={15} className="animate-spin" /> Running Veritas XAI Pipeline...</>
                            ) : (
                                <><BrainCircuit size={15} /> Run Full Legal XAI Analysis</>
                            )}
                        </button>
                    </form>

                    {/* Results Column */}
                    <div className="lg:col-span-7 space-y-6">
                        {!analysisResult ? (
                            <div className="bg-white border border-border border-dashed p-16 rounded text-center space-y-3">
                                <BrainCircuit size={42} className="mx-auto text-primary/25" />
                                <h4 className="font-serif font-bold text-lg text-primary">Ready for Judicial-Grade Document Analysis</h4>
                                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                                    Click "Run Full Legal XAI Analysis" to execute OCR parsing, clause extraction, named entity recognition, ambiguity detection, cross-case contradiction checks, financial exposure valuation, and explainable reasoning trace.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                {/* Top KPIs */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div className="bg-white border border-border p-4 rounded">
                                        <p className="text-[9px] font-bold uppercase text-muted-foreground">Risk Score</p>
                                        <p className="text-2xl font-serif font-bold text-destructive mt-1">
                                            {analysisResult.overall_risk_score}/100
                                        </p>
                                        <p className="text-[10px] font-bold uppercase text-amber-600">{analysisResult.risk_grade}</p>
                                    </div>
                                    <div className="bg-white border border-border p-4 rounded">
                                        <p className="text-[9px] font-bold uppercase text-muted-foreground">Clauses Found</p>
                                        <p className="text-2xl font-serif font-bold text-primary mt-1">
                                            {analysisResult.clauses?.length || 0}
                                        </p>
                                    </div>
                                    <div className="bg-white border border-border p-4 rounded">
                                        <p className="text-[9px] font-bold uppercase text-muted-foreground">Ambiguities</p>
                                        <p className="text-2xl font-serif font-bold text-amber-600 mt-1">
                                            {analysisResult.ambiguities?.length || 0}
                                        </p>
                                    </div>
                                    <div className="bg-white border border-border p-4 rounded min-w-0">
                                        <p className="text-[9px] font-bold uppercase text-muted-foreground">Peak Exposure</p>
                                        <p
                                            title={`$${Number(analysisResult.financial_exposure_usd || 0).toLocaleString()}`}
                                            className="text-base sm:text-lg xl:text-xl font-mono font-bold text-steel-green mt-1 tabular-nums truncate"
                                        >
                                            ${Number(analysisResult.financial_exposure_usd || 0).toLocaleString()}
                                        </p>
                                    </div>
                                </div>

                                <div className="bg-white border border-border p-5 rounded">
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">
                                        Executive XAI Summary ({analysisResult.ocr_source})
                                    </p>
                                    <p className="text-sm text-slate-800 leading-relaxed">{analysisResult.summary}</p>
                                </div>

                                {/* Risk Flags */}
                                {(analysisResult.risk_flags || []).length > 0 && (
                                    <div className="bg-white border border-border p-5 rounded space-y-3">
                                        <h4 className="text-xs font-bold uppercase tracking-widest text-destructive flex items-center gap-1.5">
                                            <AlertTriangle size={14} /> Contradictions &amp; Risk Flags
                                        </h4>
                                        {analysisResult.risk_flags.map((f: any, idx: number) => (
                                            <div key={idx} className="p-3.5 rounded bg-destructive/5 border border-destructive/20 text-xs space-y-1">
                                                <div className="flex justify-between font-bold text-destructive">
                                                    <span>{f.type.replace(/_/g, ' ')}</span>
                                                    <span>{f.severity}</span>
                                                </div>
                                                <p className="text-slate-800">{f.message}</p>
                                                {f.recommendation && (
                                                    <p className="text-muted-foreground italic">Action: {f.recommendation}</p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Clauses & Ambiguities */}
                                <div className="grid md:grid-cols-2 gap-4">
                                    <div className="bg-white border border-border p-5 rounded space-y-3">
                                        <h4 className="text-xs font-bold uppercase tracking-widest text-primary flex items-center gap-1.5">
                                            <Scale size={14} /> Extracted Clauses
                                        </h4>
                                        {(analysisResult.clauses || []).map((c: any, idx: number) => (
                                            <div key={idx} className="p-3 rounded bg-muted/40 border border-border text-xs">
                                                <div className="flex justify-between font-bold text-primary">
                                                    <span>{c.title}</span>
                                                    <span className="font-mono text-[10px]">{c.section_ref}</span>
                                                </div>
                                                <p className="text-muted-foreground mt-1 leading-snug">{c.excerpt}</p>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="bg-white border border-border p-5 rounded space-y-3">
                                        <h4 className="text-xs font-bold uppercase tracking-widest text-amber-700">
                                            Ambiguity Detection &amp; Redlines
                                        </h4>
                                        {(analysisResult.ambiguities || []).length === 0 ? (
                                            <p className="text-xs text-muted-foreground">No vague phrasing detected.</p>
                                        ) : (
                                            analysisResult.ambiguities.map((a: any, idx: number) => (
                                                <div key={idx} className="p-3 rounded bg-amber-50/70 border border-amber-200 text-xs space-y-1">
                                                    <p className="font-bold text-amber-900">"{a.phrase}" [{a.severity}]</p>
                                                    <p className="text-slate-700">{a.reason}</p>
                                                    <p className="text-steel-green font-semibold">Redline: {a.suggested_redline}</p>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>

                                {/* Financial Insights & Entities */}
                                {(analysisResult.financial_insights || []).length > 0 && (
                                    <div className="bg-white border border-border p-5 rounded space-y-3">
                                        <h4 className="text-xs font-bold uppercase tracking-widest text-primary flex items-center gap-1.5">
                                            <DollarSign size={14} className="text-steel-green" /> Financial Insights
                                        </h4>
                                        <div className="grid md:grid-cols-2 gap-3">
                                            {analysisResult.financial_insights.map((fin: any, idx: number) => (
                                                <div key={idx} className="p-3 border border-border rounded bg-muted/30 text-xs">
                                                    <div className="flex justify-between font-bold">
                                                        <span className="text-primary">{fin.category}</span>
                                                        <span className="font-mono text-steel-green">{fin.amount_text}</span>
                                                    </div>
                                                    <p className="text-muted-foreground mt-1">{fin.risk_note}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Explainable Reasoning Path */}
                                <div className="bg-primary text-white p-5 rounded shadow-judicial space-y-3">
                                    <h4 className="text-xs font-bold uppercase tracking-widest text-amber-400">
                                        Explainable AI (XAI) Reasoning Path
                                    </h4>
                                    <ol className="space-y-2 text-xs">
                                        {(analysisResult.reasoning_path || []).map((st: any, idx: number) => (
                                            <li key={idx} className="p-3 rounded bg-white/5 border border-white/10">
                                                <div className="flex justify-between font-bold">
                                                    <span>{idx + 1}. {st.step}</span>
                                                    <span className="font-mono text-[10px] text-emerald-400">{st.status}</span>
                                                </div>
                                                <p className="text-white/75 mt-0.5">{st.details}</p>
                                            </li>
                                        ))}
                                    </ol>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Tab 2: Cross-Case Conflict Monitor */}
            {activeTab === 'alerts' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="bg-white border border-border p-5 rounded">
                            <p className="text-[10px] font-bold uppercase text-muted-foreground">Total XAI Jobs</p>
                            <p className="text-2xl font-serif font-bold text-primary mt-1">{summary.total_jobs || 0}</p>
                        </div>
                        <div className="bg-white border border-border p-5 rounded">
                            <p className="text-[10px] font-bold uppercase text-muted-foreground">Critical / High Alerts</p>
                            <p className="text-2xl font-serif font-bold text-destructive mt-1">{summary.critical_alerts || 0}</p>
                        </div>
                        <div className="bg-white border border-border p-5 rounded">
                            <p className="text-[10px] font-bold uppercase text-muted-foreground">Clauses Indexed</p>
                            <p className="text-2xl font-serif font-bold text-primary mt-1">{summary.total_clauses_extracted || 0}</p>
                        </div>
                        <div className="bg-white border border-border p-5 rounded">
                            <p className="text-[10px] font-bold uppercase text-muted-foreground">Ambiguities Found</p>
                            <p className="text-2xl font-serif font-bold text-amber-600 mt-1">{summary.total_ambiguities_detected || 0}</p>
                        </div>
                    </div>

                    <div className="space-y-3">
                        {alerts.length === 0 ? (
                            <div className="bg-white border border-border p-12 rounded text-center text-sm text-muted-foreground">
                                <CheckCircle2 size={28} className="mx-auto text-steel-green mb-2" />
                                Zero conflicts detected across firm matters.
                            </div>
                        ) : (
                            alerts.map((a: any, idx: number) => (
                                <div
                                    key={idx}
                                    onClick={() => a.case_id && navigate(`/cases?caseId=${a.case_id}`)}
                                    className="bg-white border border-border p-5 rounded shadow-sm hover:border-primary/40 cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="px-2 py-0.5 rounded bg-destructive/10 text-destructive text-[10px] font-bold uppercase">
                                                {a.severity} • {a.type.replace(/_/g, ' ')}
                                            </span>
                                            <span className="font-mono text-xs font-bold text-primary">{a.case_number}</span>
                                            <span className="text-xs text-muted-foreground">({a.evidence_title})</span>
                                        </div>
                                        <p className="text-sm font-semibold text-slate-800">{a.message}</p>
                                        {a.recommendation && (
                                            <p className="text-xs text-muted-foreground italic">Recommendation: {a.recommendation}</p>
                                        )}
                                    </div>
                                    <span className="text-xs font-bold text-primary shrink-0">Open Case →</span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {/* Tab 3: Grounded Legal AI Assistant */}
            {activeTab === 'assistant' && (
                <div className="bg-white border border-border rounded shadow-sm flex flex-col h-[580px]">
                    <div className="p-4 border-b border-border bg-muted/40 flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mr-2">
                            Suggested Prompts:
                        </span>
                        {[
                            'What conflicts and risks exist across our active cases?',
                            'ما هي التعارضات والمخاطر في القضايا النشطة؟',
                            'Summarize our financial ledger and unsettled invoices',
                            'List all pending hearings and critical deadlines',
                        ].map((prompt) => (
                            <button
                                key={prompt}
                                onClick={() => setQuestion(prompt)}
                                className="text-[11px] bg-white border border-border px-3 py-1 rounded hover:border-primary text-slate-700"
                            >
                                {prompt}
                            </button>
                        ))}
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5" aria-live="polite">
                        {chatHistory.map((msg, idx) => (
                            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div
                                    dir="auto"
                                    className={`max-w-2xl rounded p-4 text-sm space-y-3 ${
                                        msg.role === 'user'
                                            ? 'bg-primary text-white'
                                            : 'bg-muted/50 border border-border text-slate-800'
                                    }`}
                                >
                                    <SafeMarkdown content={msg.text} inverted={msg.role === 'user'} />
                                    {msg.meta && typeof msg.meta.confidence === 'number' && (
                                        <div className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground pt-1">
                                            <span
                                                className={`px-2 py-0.5 rounded font-bold ${
                                                    msg.meta.confidence < 0.4
                                                        ? 'bg-amber-100 text-amber-800'
                                                        : 'bg-steel-green/10 text-steel-green'
                                                }`}
                                            >
                                                Confidence: {Math.round(msg.meta.confidence * 100)}%
                                                {msg.meta.confidence < 0.4 ? ' • Abstained / Out of Scope' : ' • Tenant-Grounded'}
                                            </span>
                                        </div>
                                    )}
                                    {msg.meta?.citations?.length > 0 && (
                                        <div className="pt-2 border-t border-border/60 space-y-1.5">
                                            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                                Verified Citations ({msg.meta.citations.length})
                                            </p>
                                            <div className="flex flex-wrap gap-1.5">
                                                {msg.meta.citations.map((c: any, ci: number) => (
                                                    <span
                                                        key={ci}
                                                        dir="auto"
                                                        className="inline-flex items-center gap-1 text-[10px] font-mono bg-white border border-border px-2 py-0.5 rounded text-primary"
                                                    >
                                                        <FileText size={10} aria-hidden="true" /> [{c.source_type}] {c.label}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>

                    <form onSubmit={handleAsk} className="p-4 border-t border-border flex gap-3">
                        <input
                            aria-label="Ask Veritas AI Legal Assistant"
                            dir="auto"
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            placeholder="Ask Veritas AI about case contradictions, contract clauses, exposure, or deadlines..."
                            className="flex-1 px-4 py-2.5 border border-border rounded text-sm outline-none focus:ring-1 focus:ring-primary min-w-0"
                        />
                        <button
                            type="submit"
                            disabled={asking}
                            className="px-4 sm:px-5 py-2.5 bg-primary text-white rounded text-xs font-bold flex items-center gap-2 hover:bg-slate-800 shrink-0"
                        >
                            {asking ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Send size={14} aria-hidden="true" />}
                            Query AI
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
};

export default AIInsightsPage;
