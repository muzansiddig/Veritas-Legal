import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ClipboardCheck, Upload, Calendar, CheckSquare,
    Clock, FileText, ArrowUpRight, CheckCircle2
} from 'lucide-react';
import { taskService, calendarService, evidenceService } from '../services/api';

const LegalAssistantDashboard = () => {
    const navigate = useNavigate();
    const [tasks, setTasks] = useState<any[]>([]);
    const [events, setEvents] = useState<any[]>([]);
    const [evidences, setEvidences] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const loadAll = async () => {
        try {
            const [t, e, ev] = await Promise.all([
                taskService.list(),
                calendarService.list(),
                evidenceService.listAll(),
            ]);
            setTasks(t || []);
            setEvents(e || []);
            setEvidences(ev || []);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAll();
    }, []);

    const handleQuickComplete = async (task: any) => {
        await taskService.update(task.id, { status: 'Completed' });
        await loadAll();
    };

    const openTasks = tasks.filter((t) => t.status !== 'Completed');
    const pendingEv = evidences.filter((e) => e.status === 'Pending' || e.status === 'Conflict Detected');

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-emerald-700/10 text-emerald-800 text-[10px] font-bold uppercase tracking-widest mb-2">
                        <ClipboardCheck size={12} /> Legal Assistant &amp; Paralegal Operations Desk
                    </div>
                    <h2 className="text-3xl font-serif font-bold text-primary">Filing Coordination &amp; Exhibit Intake</h2>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Document OCR ingestion, hearing calendar readiness, and procedural deadline execution.
                    </p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => navigate('/calendar')}
                        className="bg-white border border-border px-4 py-2.5 rounded text-xs font-bold flex items-center gap-2 hover:bg-muted"
                    >
                        <Calendar size={15} /> Schedule Session
                    </button>
                    <button
                        onClick={() => navigate('/evidence')}
                        className="bg-primary text-white px-5 py-2.5 rounded text-xs font-bold shadow-judicial flex items-center gap-2 hover:bg-slate-800"
                    >
                        <Upload size={15} /> Upload &amp; OCR Exhibit
                    </button>
                </div>
            </div>

            {/* 3 Operational KPIs */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div onClick={() => navigate('/tasks')} className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer hover:border-primary/40">
                    <div className="flex justify-between items-center mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Open Filing Tasks</span>
                        <CheckSquare size={18} className="text-primary" />
                    </div>
                    <p className="text-3xl font-serif font-bold text-primary">{loading ? '—' : String(openTasks.length).padStart(2, '0')}</p>
                    <p className="text-[11px] text-muted-foreground mt-2">{tasks.length - openTasks.length} completed</p>
                </div>

                <div onClick={() => navigate('/evidence')} className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer hover:border-primary/40">
                    <div className="flex justify-between items-center mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Exhibits Indexed</span>
                        <FileText size={18} className="text-emerald-700" />
                    </div>
                    <p className="text-3xl font-serif font-bold text-primary">{loading ? '—' : String(evidences.length).padStart(2, '0')}</p>
                    <p className="text-[11px] text-amber-700 mt-2">{pendingEv.length} awaiting review / flagged</p>
                </div>

                <div onClick={() => navigate('/calendar')} className="bg-white border border-border p-6 rounded shadow-sm cursor-pointer hover:border-primary/40">
                    <div className="flex justify-between items-center mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Upcoming Hearings</span>
                        <Clock size={18} className="text-amber-500" />
                    </div>
                    <p className="text-3xl font-serif font-bold text-primary">{loading ? '—' : String(events.length).padStart(2, '0')}</p>
                    <p className="text-[11px] text-muted-foreground mt-2">Synchronized with court dockets</p>
                </div>
            </div>

            {/* Priority Execution Queue + Upcoming Hearings */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 bg-white border border-border rounded shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-border flex items-center justify-between">
                        <h3 className="font-serif font-bold text-lg text-primary">Active Filing &amp; Preparation Checklist</h3>
                        <button onClick={() => navigate('/tasks')} className="text-xs font-bold text-primary hover:underline">
                            Open Kanban Board
                        </button>
                    </div>
                    <div className="divide-y divide-border">
                        {openTasks.length === 0 ? (
                            <p className="p-8 text-center text-sm text-muted-foreground">All assigned procedural tasks completed.</p>
                        ) : (
                            openTasks.map((task) => (
                                <div key={task.id} className="p-5 flex items-center justify-between gap-4 hover:bg-muted/30">
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                                                {task.priority}
                                            </span>
                                            <span className="text-[10px] font-mono font-bold text-primary">{task.case_reference || 'SYSTEM'}</span>
                                        </div>
                                        <h4 className="font-serif font-bold text-sm text-primary">{task.title}</h4>
                                        <p className="text-xs text-muted-foreground mt-0.5">
                                            Due: {task.due_date ? task.due_date.slice(0, 10) : 'TBD'} • Status: {task.status}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => handleQuickComplete(task)}
                                        className="px-3 py-1.5 rounded border border-steel-green/30 bg-steel-green/10 text-steel-green hover:bg-steel-green hover:text-white text-[11px] font-bold flex items-center gap-1 transition-colors shrink-0"
                                    >
                                        <CheckCircle2 size={13} /> Complete
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Court Calendar Quick Feed */}
                <div className="bg-white border border-border rounded shadow-sm p-6 space-y-5">
                    <div className="flex items-center justify-between">
                        <h3 className="font-serif font-bold text-base text-primary">Upcoming Court Schedule</h3>
                        <button onClick={() => navigate('/calendar')} className="text-xs font-bold text-primary hover:underline">
                            Calendar
                        </button>
                    </div>
                    <div className="space-y-4">
                        {events.slice(0, 4).map((ev) => (
                            <div key={ev.id} className="p-3.5 rounded bg-muted/40 border border-border space-y-1">
                                <p className="text-[10px] font-mono font-bold text-primary">
                                    {new Date(ev.start_time).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                </p>
                                <p className="font-serif font-bold text-sm">{ev.title}</p>
                                <p className="text-[11px] text-muted-foreground">{ev.location || 'Main Chamber'}</p>
                            </div>
                        ))}
                    </div>
                    <div className="p-4 rounded bg-primary/5 border border-primary/15 text-xs text-slate-700">
                        <strong className="text-primary block mb-1">Role Scope Notice</strong>
                        Legal Assistants can upload exhibits, trigger OCR/XAI scans, manage deadlines, and export dossiers. Case locking, rulings, billing, and RBAC administration are restricted.
                    </div>
                    <button
                        onClick={() => navigate('/cases')}
                        className="w-full py-2.5 bg-primary text-white rounded text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                        Browse Case Files <ArrowUpRight size={14} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LegalAssistantDashboard;
