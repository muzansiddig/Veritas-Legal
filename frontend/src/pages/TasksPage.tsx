import { useEffect, useState } from 'react';
import {
    Plus, Search, Filter, MoreHorizontal, ArrowRight, ArrowLeft,
    CheckCircle2, Clock, Tag, LayoutDashboard, List, X, Trash2
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { taskService, caseService } from '../services/api';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

const COLUMNS = ['Pending', 'In Progress', 'Completed'];

const TasksPage = () => {
    const [activeBoard, setActiveBoard] = useState<'board' | 'list'>('board');
    const [tasks, setTasks] = useState<any[]>([]);
    const [cases, setCases] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [priorityFilter, setPriorityFilter] = useState('All');
    const [showFilter, setShowFilter] = useState(false);

    // Create Requirement Modal
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState({
        title: '',
        description: '',
        priority: 'High',
        status: 'Pending',
        case_id: '',
        case_reference: '',
        assignee_name: 'Hon. Vance',
        due_date: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
    });

    const loadData = async () => {
        setLoading(true);
        try {
            const [t, c] = await Promise.all([taskService.list(), caseService.list()]);
            setTasks(t);
            setCases(c);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const openNewTask = (defaultStatus = 'Pending') => {
        setForm({
            title: '',
            description: '',
            priority: 'High',
            status: defaultStatus,
            case_id: cases[0]?.id || '',
            case_reference: cases[0]?.case_number || 'SYSTEM-LOG',
            assignee_name: 'Hon. Vance',
            due_date: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
        });
        setModalOpen(true);
    };

    const handleCreateTask = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const selectedCase = cases.find((c) => c.id === form.case_id);
            await taskService.create({
                title: form.title,
                description: form.description,
                priority: form.priority,
                status: form.status,
                case_id: form.case_id || null,
                case_reference: selectedCase?.case_number || form.case_reference || 'SYSTEM-LOG',
                assignee_name: form.assignee_name,
                due_date: form.due_date ? new Date(form.due_date).toISOString() : null,
            });
            setModalOpen(false);
            await loadData();
        } catch (err) {
            console.error(err);
        }
    };

    const handleMoveStatus = async (task: any, direction: 1 | -1) => {
        const idx = COLUMNS.indexOf(task.status);
        const nextIdx = idx + direction;
        if (nextIdx < 0 || nextIdx >= COLUMNS.length) return;
        const nextStatus = COLUMNS[nextIdx];
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
        try {
            await taskService.update(task.id, { status: nextStatus });
        } catch {
            await loadData();
        }
    };

    const handleDelete = async (taskId: string) => {
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
        try {
            await taskService.remove(taskId);
        } catch {
            await loadData();
        }
    };

    const filteredTasks = tasks.filter((t) => {
        const matchesPriority = priorityFilter === 'All' || t.priority === priorityFilter;
        const q = searchQuery.toLowerCase();
        const matchesQuery =
            !q ||
            (t.title || '').toLowerCase().includes(q) ||
            (t.case_reference || '').toLowerCase().includes(q) ||
            (t.assignee_name || '').toLowerCase().includes(q);
        return matchesPriority && matchesQuery;
    });

    const formatDate = (d?: string) => (d ? d.slice(0, 10) : 'TBD');

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            {/* Header - Matches Image 3 */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-serif font-bold text-primary">Hearings &amp; Deadlines</h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Operational task management for the judicial workflow.
                    </p>
                </div>
                <div className="flex gap-3">
                    <div className="bg-muted border border-border p-1 rounded flex">
                        <button
                            onClick={() => setActiveBoard('board')}
                            className={cn(
                                'px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded transition-all flex items-center gap-2',
                                activeBoard === 'board'
                                    ? 'bg-white text-primary shadow-sm border border-border/50'
                                    : 'text-muted-foreground hover:text-foreground'
                            )}
                        >
                            <LayoutDashboard size={13} /> Board
                        </button>
                        <button
                            onClick={() => setActiveBoard('list')}
                            className={cn(
                                'px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded transition-all flex items-center gap-2',
                                activeBoard === 'list'
                                    ? 'bg-white text-primary shadow-sm border border-border/50'
                                    : 'text-muted-foreground hover:text-foreground'
                            )}
                        >
                            <List size={13} /> Registry
                        </button>
                    </div>
                    <button
                        onClick={() => openNewTask('Pending')}
                        className="bg-primary text-white px-5 py-2 rounded text-xs font-bold shadow-judicial flex items-center gap-2 hover:bg-slate-800 transition-colors"
                    >
                        <Plus size={15} /> New Requirement
                    </button>
                </div>
            </div>

            {/* Search & Filter Set - Matches Image 3 */}
            <div className="flex gap-4">
                <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search requirements by ID, Law Officer, or Case Reference..."
                        className="w-full bg-white border border-border pl-12 pr-4 py-2.5 rounded text-sm focus:ring-1 focus:ring-primary outline-none transition-all"
                    />
                </div>
                <div className="relative">
                    <button
                        onClick={() => setShowFilter(!showFilter)}
                        className="px-4 py-2.5 border border-border rounded bg-white hover:bg-muted font-bold text-[10px] uppercase tracking-widest flex items-center gap-2"
                    >
                        <Filter size={14} /> {priorityFilter === 'All' ? 'Filter Set' : priorityFilter}
                    </button>
                    {showFilter && (
                        <div className="absolute right-0 top-12 w-40 bg-white border border-border rounded shadow-judicial-lg z-20 py-1">
                            {['All', 'Critical', 'High', 'Medium', 'Low'].map((p) => (
                                <button
                                    key={p}
                                    onClick={() => {
                                        setPriorityFilter(p);
                                        setShowFilter(false);
                                    }}
                                    className="w-full text-left px-4 py-2 text-xs font-bold hover:bg-muted"
                                >
                                    {p}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {loading ? (
                <div className="p-16 text-center text-sm text-muted-foreground">Loading judicial workflow...</div>
            ) : activeBoard === 'board' ? (
                /* 3-Column Kanban Board - Matches Image 3 */
                <div className="grid grid-cols-1 md:grid-cols-3 gap-7 items-start">
                    {COLUMNS.map((col, colIdx) => {
                        const colTasks = filteredTasks.filter((t) => t.status === col);
                        return (
                            <div key={col} className="space-y-4">
                                <div className="flex items-center justify-between px-1">
                                    <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2.5">
                                        <div
                                            className={cn(
                                                'w-2 h-2 rounded-full',
                                                col === 'Pending'
                                                    ? 'bg-slate-400'
                                                    : col === 'In Progress'
                                                    ? 'bg-primary'
                                                    : 'bg-steel-green'
                                            )}
                                        />
                                        {col}
                                        <span className="ml-1 text-[10px] opacity-70">[{colTasks.length}]</span>
                                    </h3>
                                    <MoreHorizontal size={14} className="text-muted-foreground" />
                                </div>

                                <div className="space-y-4 min-h-[520px] p-4 bg-muted/30 border border-border border-dashed rounded">
                                    {colTasks.map((task) => {
                                        const assignee = task.assignee_name || 'Officer';
                                        const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'Completed';
                                        return (
                                            <div
                                                key={task.id}
                                                className="bg-white border border-border p-5 rounded shadow-sm hover:border-primary/40 transition-all group"
                                            >
                                                <div className="flex justify-between items-start mb-3">
                                                    <span
                                                        className={cn(
                                                            'px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider',
                                                            task.priority === 'Critical'
                                                                ? 'bg-destructive/10 text-destructive'
                                                                : task.priority === 'High'
                                                                ? 'bg-amber-100 text-amber-700'
                                                                : 'bg-muted text-muted-foreground'
                                                        )}
                                                    >
                                                        {task.priority || 'Medium'}
                                                    </span>
                                                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        {colIdx > 0 && (
                                                            <button
                                                                onClick={() => handleMoveStatus(task, -1)}
                                                                className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-primary"
                                                                title={`Move to ${COLUMNS[colIdx - 1]}`}
                                                            >
                                                                <ArrowLeft size={13} />
                                                            </button>
                                                        )}
                                                        {colIdx < COLUMNS.length - 1 && (
                                                            <button
                                                                onClick={() => handleMoveStatus(task, 1)}
                                                                className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-primary"
                                                                title={`Move to ${COLUMNS[colIdx + 1]}`}
                                                            >
                                                                <ArrowRight size={13} />
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => handleDelete(task.id)}
                                                            className="p-1 hover:bg-destructive/10 rounded text-muted-foreground hover:text-destructive"
                                                            title="Delete Task"
                                                        >
                                                            <Trash2 size={12} />
                                                        </button>
                                                    </div>
                                                </div>

                                                <h4 className="font-serif font-bold text-sm mb-2 group-hover:text-primary transition-colors">
                                                    {task.title}
                                                </h4>
                                                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1 mb-4">
                                                    <Tag size={10} /> {task.case_reference || 'SYSTEM-LOG'}
                                                </p>

                                                <div className="flex items-center justify-between pt-4 border-t border-border">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-6 h-6 rounded bg-muted flex items-center justify-center text-primary text-[10px] font-bold">
                                                            {assignee.substring(0, 2)}
                                                        </div>
                                                        <span className="text-[10px] font-bold text-muted-foreground italic">
                                                            {assignee}
                                                        </span>
                                                    </div>
                                                    <div
                                                        className={cn(
                                                            'flex items-center gap-1 text-[10px] font-bold font-mono',
                                                            isOverdue ? 'text-destructive' : 'text-muted-foreground'
                                                        )}
                                                    >
                                                        <Clock size={10} /> {formatDate(task.due_date)}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}

                                    <button
                                        onClick={() => openNewTask(col)}
                                        className="w-full py-3 border border-border border-dashed rounded text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:bg-white hover:text-primary transition-all flex items-center justify-center gap-2"
                                    >
                                        <Plus size={12} /> Add Entry
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                /* Registry Table View */
                <div className="bg-white border border-border rounded shadow-sm overflow-hidden">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-muted text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em]">
                            <tr>
                                <th className="px-6 py-4 border-b border-border">Title / Priority</th>
                                <th className="px-6 py-4 border-b border-border">Case Context</th>
                                <th className="px-6 py-4 border-b border-border">Expiry Date</th>
                                <th className="px-6 py-4 border-b border-border">Execution Officer</th>
                                <th className="px-6 py-4 border-b border-border">State</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {filteredTasks.map((task) => (
                                <tr key={task.id} className="hover:bg-muted/50 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            {task.status === 'Completed' ? (
                                                <CheckCircle2 className="text-steel-green" size={17} />
                                            ) : (
                                                <div className="w-4 h-4 rounded border border-border" />
                                            )}
                                            <div>
                                                <p className="font-serif font-bold text-sm">{task.title}</p>
                                                <p className="text-[10px] font-mono text-muted-foreground uppercase">
                                                    {task.priority} Priority
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-xs font-mono font-bold text-primary">
                                        {task.case_reference || 'SYSTEM-LOG'}
                                    </td>
                                    <td className="px-6 py-4 text-xs font-mono font-bold">{formatDate(task.due_date)}</td>
                                    <td className="px-6 py-4 text-xs font-bold text-muted-foreground">
                                        {task.assignee_name || 'Officer'}
                                    </td>
                                    <td className="px-6 py-4">
                                        <select
                                            value={task.status}
                                            onChange={async (e) => {
                                                const st = e.target.value;
                                                setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: st } : t)));
                                                await taskService.update(task.id, { status: st });
                                            }}
                                            className="px-2.5 py-1 rounded text-[10px] font-bold uppercase border border-border bg-white"
                                        >
                                            {COLUMNS.map((c) => (
                                                <option key={c} value={c}>{c}</option>
                                            ))}
                                        </select>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Create Requirement Modal */}
            {modalOpen && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white border border-border rounded shadow-judicial-lg w-full max-w-lg overflow-hidden">
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/40">
                            <h3 className="font-serif font-bold text-lg text-primary">New Procedural Requirement</h3>
                            <button onClick={() => setModalOpen(false)}><X size={18} /></button>
                        </div>
                        <form onSubmit={handleCreateTask} className="p-6 space-y-4">
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                    Requirement Title
                                </label>
                                <input
                                    required
                                    value={form.title}
                                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                                    placeholder="File Motion to Compel Forensic Logs"
                                    className="w-full px-3 py-2 border border-border rounded text-sm"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Priority</label>
                                    <select
                                        value={form.priority}
                                        onChange={(e) => setForm({ ...form, priority: e.target.value })}
                                        className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                                    >
                                        <option>Critical</option>
                                        <option>High</option>
                                        <option>Medium</option>
                                        <option>Low</option>
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Workflow Column</label>
                                    <select
                                        value={form.status}
                                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                                        className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                                    >
                                        {COLUMNS.map((c) => <option key={c}>{c}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Linked Case</label>
                                    <select
                                        value={form.case_id}
                                        onChange={(e) => setForm({ ...form, case_id: e.target.value })}
                                        className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                                    >
                                        <option value="">General / System Log</option>
                                        {cases.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.case_number} — {c.title}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Due Date</label>
                                    <input
                                        type="date"
                                        value={form.due_date}
                                        onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                                        className="w-full px-3 py-2 border border-border rounded text-sm"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Assigned Officer</label>
                                <input
                                    value={form.assignee_name}
                                    onChange={(e) => setForm({ ...form, assignee_name: e.target.value })}
                                    className="w-full px-3 py-2 border border-border rounded text-sm"
                                />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border border-border rounded text-xs font-bold">
                                    Cancel
                                </button>
                                <button type="submit" className="px-5 py-2 bg-primary text-white rounded text-xs font-bold">
                                    Add Requirement
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TasksPage;
