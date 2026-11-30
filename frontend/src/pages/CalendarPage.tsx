import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Gavel, Clock, MapPin, X } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { calendarService, caseService } from '../services/api';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

const CalendarPage = () => {
    const [viewDate, setViewDate] = useState(() => new Date());
    const [events, setEvents] = useState<any[]>([]);
    const [cases, setCases] = useState<any[]>([]);
    const [modalOpen, setModalOpen] = useState(false);

    const [form, setForm] = useState({
        title: '',
        event_type: 'hearing',
        date: new Date().toISOString().slice(0, 10),
        start_time: '10:00',
        end_time: '11:30',
        location: 'Judicial Chamber 402',
        case_id: '',
        description: '',
    });

    const loadData = async () => {
        try {
            const [evs, cs] = await Promise.all([calendarService.list(), caseService.list()]);
            setEvents(evs);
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

    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthLabel = viewDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });
    const today = new Date();

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        const startIso = new Date(`${form.date}T${form.start_time}:00`).toISOString();
        const endIso = new Date(`${form.date}T${form.end_time}:00`).toISOString();
        await calendarService.create({
            title: form.title,
            event_type: form.event_type,
            start_time: startIso,
            end_time: endIso,
            location: form.location,
            case_id: form.case_id || null,
            description: form.description,
        });
        setModalOpen(false);
        setForm((p) => ({ ...p, title: '', description: '' }));
        await loadData();
    };

    const eventsForDay = (day: number) =>
        events.filter((ev) => {
            const d = new Date(ev.start_time);
            return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
        });

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-serif font-bold text-primary">Judicial Session Calendar</h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Official scheduling of court sessions, hearings, and procedural deadlines.
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="flex items-center bg-white border border-border rounded p-1">
                        <button
                            onClick={() => setViewDate(new Date(year, month - 1, 1))}
                            className="p-2 hover:bg-muted rounded"
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <span className="px-4 text-xs font-bold uppercase tracking-widest min-w-[140px] text-center">
                            {monthLabel}
                        </span>
                        <button
                            onClick={() => setViewDate(new Date(year, month + 1, 1))}
                            className="p-2 hover:bg-muted rounded"
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>
                    <button
                        onClick={() => setModalOpen(true)}
                        className="bg-primary text-white px-5 py-2.5 rounded text-xs font-bold shadow-judicial flex items-center gap-2 hover:bg-slate-800"
                    >
                        <Plus size={15} /> New Session
                    </button>
                </div>
            </div>

            <div className="grid lg:grid-cols-4 gap-8">
                <div className="lg:col-span-3 bg-white border border-border rounded shadow-sm overflow-hidden">
                    <div className="grid grid-cols-7 border-b bg-muted/50">
                        {weekDays.map((day) => (
                            <div key={day} className="py-3 text-center text-[10px] font-bold uppercase text-muted-foreground tracking-[0.2em]">
                                {day}
                            </div>
                        ))}
                    </div>
                    <div className="grid grid-cols-7 auto-rows-[120px]">
                        {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                            <div key={`empty-${i}`} className="border-r border-b border-border bg-muted/20" />
                        ))}
                        {days.map((day) => {
                            const isToday = today.getFullYear() === year && today.getMonth() === month && today.getDate() === day;
                            const dayEvents = eventsForDay(day);
                            return (
                                <div key={day} className="border-r border-b border-border p-2.5 hover:bg-muted/30 transition-colors">
                                    <span
                                        className={cn(
                                            'text-xs font-bold font-mono inline-flex items-center justify-center',
                                            isToday ? 'w-6 h-6 bg-primary text-white rounded' : 'text-slate-500'
                                        )}
                                    >
                                        {day}
                                    </span>
                                    <div className="mt-2 space-y-1">
                                        {dayEvents.map((ev) => (
                                            <div
                                                key={ev.id}
                                                className={cn(
                                                    'p-1 rounded text-[9px] font-bold border truncate',
                                                    ev.event_type === 'hearing'
                                                        ? 'bg-amber-100 text-amber-800 border-amber-200'
                                                        : ev.event_type === 'deadline'
                                                        ? 'bg-destructive/10 text-destructive border-destructive/20'
                                                        : 'bg-primary/10 text-primary border-primary/20'
                                                )}
                                                title={ev.title}
                                            >
                                                {ev.title}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Upcoming Sessions Sidebar */}
                <div className="space-y-6">
                    <div className="bg-white border border-border p-6 rounded shadow-sm">
                        <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-5 flex items-center gap-2">
                            <Clock size={14} className="text-primary" /> Scheduled Sessions ({events.length})
                        </h3>
                        <div className="space-y-5">
                            {events.slice(0, 5).map((ev) => (
                                <div key={ev.id} className="relative pl-5 border-l-2 border-primary">
                                    <div className="absolute -left-[5px] top-0.5 w-2 h-2 rounded-full bg-primary" />
                                    <p className="text-[10px] font-mono font-bold text-primary">
                                        {new Date(ev.start_time).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                    </p>
                                    <h4 className="font-serif font-bold text-sm mt-1">{ev.title}</h4>
                                    {ev.location && (
                                        <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
                                            <MapPin size={10} /> {ev.location}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="bg-primary text-white p-7 rounded shadow-judicial flex flex-col items-center text-center">
                        <div className="w-11 h-11 bg-white/10 rounded flex items-center justify-center mb-3">
                            <Gavel size={22} className="text-amber-400" />
                        </div>
                        <h4 className="text-[10px] font-bold uppercase tracking-[0.25em] mb-3">Integrity Advisory</h4>
                        <p className="text-xs text-white/75 leading-relaxed italic">
                            Every scheduled court session and filing deadline is recorded in the cryptographic audit ledger.
                        </p>
                    </div>
                </div>
            </div>

            {/* New Session Modal */}
            {modalOpen && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white border border-border rounded shadow-judicial-lg w-full max-w-lg overflow-hidden">
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/40">
                            <h3 className="font-serif font-bold text-lg text-primary">Schedule Judicial Session</h3>
                            <button onClick={() => setModalOpen(false)}><X size={18} /></button>
                        </div>
                        <form onSubmit={handleCreate} className="p-6 space-y-4">
                            <input
                                required
                                placeholder="Session Title (e.g., Motion Hearing)"
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                                className="w-full px-3 py-2 border border-border rounded text-sm"
                            />
                            <div className="grid grid-cols-2 gap-3">
                                <select
                                    value={form.event_type}
                                    onChange={(e) => setForm({ ...form, event_type: e.target.value })}
                                    className="px-3 py-2 border border-border rounded text-sm bg-white"
                                >
                                    <option value="hearing">Hearing</option>
                                    <option value="deadline">Deadline</option>
                                    <option value="task">Evidence Review</option>
                                </select>
                                <select
                                    value={form.case_id}
                                    onChange={(e) => setForm({ ...form, case_id: e.target.value })}
                                    className="px-3 py-2 border border-border rounded text-sm bg-white"
                                >
                                    <option value="">General Chamber</option>
                                    {cases.map((c) => (
                                        <option key={c.id} value={c.id}>{c.case_number}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                <input
                                    type="date"
                                    required
                                    value={form.date}
                                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                                    className="px-3 py-2 border border-border rounded text-sm"
                                />
                                <input
                                    type="time"
                                    required
                                    value={form.start_time}
                                    onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                                    className="px-3 py-2 border border-border rounded text-sm"
                                />
                                <input
                                    type="time"
                                    required
                                    value={form.end_time}
                                    onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                                    className="px-3 py-2 border border-border rounded text-sm"
                                />
                            </div>
                            <input
                                placeholder="Location / Courtroom"
                                value={form.location}
                                onChange={(e) => setForm({ ...form, location: e.target.value })}
                                className="w-full px-3 py-2 border border-border rounded text-sm"
                            />
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border border-border rounded text-xs font-bold">
                                    Cancel
                                </button>
                                <button type="submit" className="px-5 py-2 bg-primary text-white rounded text-xs font-bold">
                                    Schedule Session
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CalendarPage;
