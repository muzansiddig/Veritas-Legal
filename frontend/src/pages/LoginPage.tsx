import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PRIMARY_DESIGNATIONS } from '../config/rbac';
import {
    Mail, Lock, Briefcase, ArrowRight,
    AlertCircle, Building2, Sparkles
} from 'lucide-react';

const LoginPage = () => {
    const [isLogin, setIsLogin] = useState(true);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [firmName, setFirmName] = useState('');
    const [role, setRole] = useState('Managing Partner');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const { setSession } = useAuth();

    const handleLoginSuccess = async (loginEmail: string, loginPass: string) => {
        const data = await authService.login(loginEmail, loginPass);
        await setSession(data.access_token, data.user);
        navigate('/dashboard');
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            if (isLogin) {
                await handleLoginSuccess(email, password);
            } else {
                await authService.signup({
                    email,
                    password,
                    first_name: firstName,
                    last_name: lastName,
                    role,
                    firm_name: firmName || undefined,
                });
                await handleLoginSuccess(email, password);
            }
        } catch (err: any) {
            setError(err.response?.data?.detail || 'Authentication failed. Access denied.');
        } finally {
            setLoading(false);
        }
    };

    const handleDemoAccess = async (
        persona: 'judge' | 'managing_partner' | 'lawyer' | 'legal_assistant' | 'audit_officer' | 'admin'
    ) => {
        setError('');
        setLoading(true);
        try {
            const data = await authService.demoLogin(persona);
            await setSession(data.access_token, data.user);
            navigate('/dashboard');
        } catch (err: any) {
            setError(err.response?.data?.detail || 'Demo workspace unreachable. Ensure backend server is running.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6 font-sans">
            {/* Clean Branding */}
            <div className="text-center mb-10">
                <h1 className="text-4xl font-serif font-bold tracking-tight text-primary uppercase">VERITAS</h1>
            </div>

            <div className="w-full max-w-lg bg-white border border-border rounded shadow-judicial-lg overflow-hidden">
                {/* Auth Toggle */}
                <div className="flex border-b border-border">
                    <button
                        type="button"
                        onClick={() => { setIsLogin(true); setError(''); }}
                        className={`flex-1 py-4 text-xs font-bold uppercase tracking-widest transition-all ${
                            isLogin
                                ? 'bg-white text-primary border-b-2 border-primary'
                                : 'bg-muted/70 text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        Official Access
                    </button>
                    <button
                        type="button"
                        onClick={() => { setIsLogin(false); setError(''); }}
                        className={`flex-1 py-4 text-xs font-bold uppercase tracking-widest transition-all ${
                            !isLogin
                                ? 'bg-white text-primary border-b-2 border-primary'
                                : 'bg-muted/70 text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        Credential Registry
                    </button>
                </div>

                <div className="p-9">
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {!isLogin && (
                            <div className="grid grid-cols-2 gap-5">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                        Given Name
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={firstName}
                                        onChange={(e) => setFirstName(e.target.value)}
                                        placeholder="Vance"
                                        className="w-full px-4 py-2.5 rounded border border-border bg-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                        Surname
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={lastName}
                                        onChange={(e) => setLastName(e.target.value)}
                                        placeholder="Sterling"
                                        className="w-full px-4 py-2.5 rounded border border-border bg-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                                <Mail size={12} /> Institutional Email
                            </label>
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full px-4 py-2.5 rounded border border-border bg-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                                placeholder="name@court.gov"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                                <Lock size={12} /> Secure Password
                            </label>
                            <input
                                type="password"
                                required
                                minLength={6}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full px-4 py-2.5 rounded border border-border bg-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                                placeholder="••••••••"
                            />
                        </div>

                        {!isLogin && (
                            <>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                                        <Briefcase size={12} /> Professional Designation
                                    </label>
                                    <select
                                        value={role}
                                        onChange={(e) => setRole(e.target.value)}
                                        className="w-full px-4 py-2.5 rounded border border-primary/80 bg-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                                    >
                                        {PRIMARY_DESIGNATIONS.map((d) => (
                                            <option key={d} value={d}>{d}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                                        <Building2 size={12} /> Law Firm / Judicial Chamber (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={firmName}
                                        onChange={(e) => setFirmName(e.target.value)}
                                        placeholder="e.g. Sterling & Associates LLP"
                                        className="w-full px-4 py-2.5 rounded border border-border bg-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                                    />
                                </div>
                            </>
                        )}

                        {error && (
                            <div className="p-3 bg-destructive/5 border border-destructive/20 rounded">
                                <p className="text-xs text-destructive font-bold flex items-center gap-2">
                                    <AlertCircle size={14} className="shrink-0" /> {error}
                                </p>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3.5 px-4 bg-primary text-white rounded font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:bg-slate-800 transition-all shadow-judicial disabled:opacity-50"
                        >
                            {loading ? 'Authenticating Terminal...' : isLogin ? 'Authenticate Access' : 'Register Credentials'}
                            {!loading && <ArrowRight size={15} />}
                        </button>
                    </form>

                    {/* Live Demo Workspace */}
                    <div className="mt-6 pt-5 border-t border-border">
                        <button
                            type="button"
                            disabled={loading}
                            onClick={() => handleDemoAccess('judge')}
                            className="w-full py-3 px-4 rounded border-2 border-primary/25 bg-primary/[0.04] hover:bg-primary/[0.1] hover:border-primary/50 text-primary transition-all flex items-center justify-center gap-2 text-xs font-bold"
                        >
                            <Sparkles size={15} className="text-amber-500 shrink-0" />
                            <span>Explore live demo workspace (sample Arabic &amp; English data)</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LoginPage;
