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

    const switchMode = (nextIsLogin: boolean) => {
        if (nextIsLogin === isLogin) return;
        setIsLogin(nextIsLogin);
        setEmail('');
        setPassword('');
        setError('');
    };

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
        <main className="min-h-screen flex flex-col items-center justify-center bg-background p-4 sm:p-6 font-sans">
            {/* Clean Branding */}
            <div className="text-center mb-8 sm:mb-10">
                <h1 className="text-4xl font-serif font-bold tracking-tight text-primary uppercase">VERITAS</h1>
            </div>

            <div className="w-full max-w-lg bg-white border border-border rounded shadow-judicial-lg overflow-hidden">
                {/* Auth Toggle */}
                <div className="flex border-b border-border" role="tablist" aria-label="Authentication mode">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={isLogin}
                        onClick={() => switchMode(true)}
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
                        role="tab"
                        aria-selected={!isLogin}
                        onClick={() => switchMode(false)}
                        className={`flex-1 py-4 text-xs font-bold uppercase tracking-widest transition-all ${
                            !isLogin
                                ? 'bg-white text-primary border-b-2 border-primary'
                                : 'bg-muted/70 text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        Credential Registry
                    </button>
                </div>

                <div className="p-6 sm:p-9">
                    <form onSubmit={handleSubmit} className="space-y-5" aria-label={isLogin ? 'Official sign in form' : 'Credential registration form'}>
                        {!isLogin && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                                <div className="space-y-2">
                                    <label
                                        htmlFor="reg-first-name"
                                        className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                                    >
                                        Given Name
                                    </label>
                                    <input
                                        id="reg-first-name"
                                        type="text"
                                        required
                                        dir="auto"
                                        autoComplete="given-name"
                                        value={firstName}
                                        onChange={(e) => setFirstName(e.target.value)}
                                        placeholder="Vance"
                                        className="w-full px-4 py-2.5 rounded border border-border bg-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label
                                        htmlFor="reg-last-name"
                                        className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                                    >
                                        Surname
                                    </label>
                                    <input
                                        id="reg-last-name"
                                        type="text"
                                        required
                                        dir="auto"
                                        autoComplete="family-name"
                                        value={lastName}
                                        onChange={(e) => setLastName(e.target.value)}
                                        placeholder="Sterling"
                                        className="w-full px-4 py-2.5 rounded border border-border bg-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="space-y-2">
                            <label
                                htmlFor="auth-email"
                                className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2"
                            >
                                <Mail size={12} aria-hidden="true" /> Institutional Email
                            </label>
                            <input
                                id="auth-email"
                                type="email"
                                required
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full px-4 py-2.5 rounded border border-border bg-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                                placeholder="name@court.gov"
                            />
                        </div>

                        <div className="space-y-2">
                            <label
                                htmlFor="auth-password"
                                className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2"
                            >
                                <Lock size={12} aria-hidden="true" /> Secure Password
                            </label>
                            <input
                                id="auth-password"
                                type="password"
                                required
                                minLength={6}
                                autoComplete={isLogin ? 'current-password' : 'new-password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full px-4 py-2.5 rounded border border-border bg-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                                placeholder="••••••••"
                            />
                        </div>

                        {!isLogin && (
                            <>
                                <div className="space-y-2">
                                    <label
                                        htmlFor="reg-designation"
                                        className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2"
                                    >
                                        <Briefcase size={12} aria-hidden="true" /> Professional Designation
                                    </label>
                                    <select
                                        id="reg-designation"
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
                                    <label
                                        htmlFor="reg-firm"
                                        className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2"
                                    >
                                        <Building2 size={12} aria-hidden="true" /> Law Firm / Judicial Chamber (Optional)
                                    </label>
                                    <input
                                        id="reg-firm"
                                        type="text"
                                        dir="auto"
                                        value={firmName}
                                        onChange={(e) => setFirmName(e.target.value)}
                                        placeholder="e.g. Sterling & Associates LLP"
                                        className="w-full px-4 py-2.5 rounded border border-border bg-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                                    />
                                </div>
                            </>
                        )}

                        {error && (
                            <div role="alert" aria-live="assertive" className="p-3 bg-destructive/5 border border-destructive/20 rounded">
                                <p className="text-xs text-destructive font-bold flex items-center gap-2">
                                    <AlertCircle size={14} className="shrink-0" aria-hidden="true" /> {error}
                                </p>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3.5 px-4 bg-primary text-white rounded font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:bg-slate-800 transition-all shadow-judicial disabled:opacity-50"
                        >
                            {loading ? 'Authenticating Terminal...' : isLogin ? 'Authenticate Access' : 'Register Credentials'}
                            {!loading && <ArrowRight size={15} aria-hidden="true" />}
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
                            <Sparkles size={15} className="text-amber-500 shrink-0" aria-hidden="true" />
                            <span>Explore live demo workspace (sample Arabic &amp; English data)</span>
                        </button>
                    </div>
                </div>
            </div>
        </main>
    );
};

export default LoginPage;
