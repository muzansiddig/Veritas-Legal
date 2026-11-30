import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, AlertCircle, Lock, ArrowUpRight, Filter } from 'lucide-react';
import { timelineService, caseService } from '../services/api';

const cn = (...inputs: (string | boolean | undefined)[]) => inputs.filter(Boolean).join(' ');

const TimelinePage = () => {
    const navigate = useNavigate();
    const [events, setEvents] = useState<any[]>([]);
    const [cases, setCases] = useState<any[]>([]);
    const [selectedCaseId, setSelectedCaseId] = useState<string>('');
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        caseService.list().then(setCases).catch(() => {});
    }, []);

    useEffect(() => {
        setLoading(true);
        timelineService
            .list(selectedCaseId || undefined)
            .then(setEvents)
            .catch(() => setEvents([]))
            .finally(() => setLoading(false));
    }, [selectedCaseId]);

    const filtered = events.filter((e) => {
        if (typeFilter === 'all') return true;
        if (typeFilter === 'conflict') return e.conflict;
        return e.type === typeFilter;
    });

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-serif font-bold text-primary">Case Chronology Timeline</h1>
                    <p className="text-muted-foreground text-sm mt-1">
                        Unified evidentiary chronology, SHA-256 chain milestones, scheduled hearings, and AI temporal conflict markers.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 bg-white border border-border rounded px-3 py-2">
                        <Filter size={14} className="text-muted-foreground" />
                        <select
                            value={selectedCaseId}
                            onChange={(e) => setSelectedCaseId(e.target.value)}
                            className="text-xs font-bold bg-transparent outline-none"
                        >
                            <option value="">All Firm Matters</option>
                            {cases.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.case_number} — {c.title}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="flex bg-muted border border-border p-1 rounded">
                        {[
                            { id: 'all', label: 'All' },
                            { id: 'conflict', label: 'Conflicts' },
                            { id: 'filing', label: 'Exhibits' },
                            { id: 'judicial', label: 'Hearings' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setTypeFilter(tab.id)}
                                className={cn(
                                    'px-3 py-1 rounded text-[10px] font-bold uppercase tracking-wider',
                                    typeFilter === tab.id ? 'bg-white text-primary shadow-sm' : 'text-muted-foreground'
                                )}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="p-16 text-center text-sm text-muted-foreground bg-white border border-border rounded">
                    Assembling chronological evidence axis...
                </div>
            ) : filtered.length === 0 ? (
                <div className="p-16 text-center text-sm text-muted-foreground bg-white border border-border rounded">
                    No chronological events match this filter.
                </div>
            ) : (
                <div className="relative pl-10 pb-12">
                    <div className="absolute left-[18px] top-0 bottom-0 w-0.5 bg-border" />
                    <div className="space-y-6">
                        {filtered.map((ev) => (
                            <div key={ev.id} className="relative">
                                <div
                                    className={cn(
                                        'absolute -left-[28px] top-5 w-3.5 h-3.5 rounded-full border-2 border-white shadow-sm',
                                        ev.conflict
                                            ? 'bg-destructive animate-pulse'
                                            : ev.type === 'judicial'
                                            ? 'bg-amber-500'
                                            : 'bg-primary'
                                    )}
                                />
                                <div
                                    onClick={() => ev.case_id && navigate(`/cases?caseId=${ev.case_id}`)}
                                    className={cn(
                                        'bg-white border p-5 rounded shadow-sm hover:border-primary/40 transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4',
                                        ev.conflict ? 'border-destructive/40 bg-destructive/[0.02]' : 'border-border'
                                    )}
                                >
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-[11px] font-mono font-bold text-muted-foreground flex items-center gap-1">
                                                <Clock size={11} /> {new Date(ev.date).toLocaleString()}
                                            </span>
                                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-primary/10 text-primary">
                                                {ev.case_number}
                                            </span>
                                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-muted text-muted-foreground">
                                                {ev.type}
                                            </span>
                                        </div>
                                        <h3 className="font-serif font-bold text-base text-primary">{ev.title}</h3>
                                        <p className="text-xs text-muted-foreground">{ev.description}</p>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        {ev.conflict ? (
                                            <span className="flex items-center gap-1.5 text-destructive text-[10px] font-bold uppercase tracking-wider bg-destructive/10 px-2.5 py-1 rounded">
                                                <AlertCircle size={13} /> Conflict Detected
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-1.5 text-steel-green text-[10px] font-bold uppercase tracking-wider bg-steel-green/10 px-2.5 py-1 rounded">
                                                <Lock size={12} /> Verified
                                            </span>
                                        )}
                                        <ArrowUpRight size={16} className="text-muted-foreground" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default TimelinePage;
