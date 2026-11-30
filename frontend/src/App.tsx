import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { userHasPermission, getRoleProfile } from './config/rbac';
import LoginPage from './pages/LoginPage';
import OnboardingPage from './pages/OnboardingPage';
import CasePage from './pages/CasePage';
import TasksPage from './pages/TasksPage';
import CalendarPage from './pages/CalendarPage';
import BillingPage from './pages/BillingPage';
import OfflinePage from './pages/OfflinePage';
import Layout from './components/Layout';
import JudgeDashboard from './pages/JudgeDashboard';
import LawyerDashboard from './pages/LawyerDashboard';
import ManagingPartnerDashboard from './pages/ManagingPartnerDashboard';
import LegalAssistantDashboard from './pages/LegalAssistantDashboard';
import AuditOfficerDashboard from './pages/AuditOfficerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import EvidencePage from './pages/EvidencePage';
import TimelinePage from './pages/TimelinePage';
import AnalyticsPage from './pages/AnalyticsPage';
import AIInsightsPage from './pages/AIInsightsPage';
import AdminPage from './pages/AdminPage';

const AccessRestricted = ({ requiredPermission }: { requiredPermission: string }) => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const profile = getRoleProfile(user?.role);

    return (
        <div className="max-w-xl mx-auto my-16 bg-white border border-border rounded shadow-sm p-10 text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
                <ShieldAlert size={32} />
            </div>
            <div className="space-y-1">
                <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-destructive">
                    HTTP 403 • RBAC Access Restricted
                </p>
                <h2 className="text-2xl font-serif font-bold text-primary">Module Outside Role Scope</h2>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
                Your current designation (<strong className="text-primary">{user?.role || 'Unknown'}</strong> —{' '}
                {profile.workspaceTitle}) does not include permission{' '}
                <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-xs">{requiredPermission}</code>.
            </p>
            <button
                onClick={() => navigate('/dashboard')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded text-xs font-bold shadow-judicial hover:bg-slate-800"
            >
                <ArrowLeft size={14} /> Return to My Designation Workspace
            </button>
        </div>
    );
};

const ProtectedRoute = ({
    children,
    permission,
}: {
    children: React.ReactNode;
    permission?: string;
}) => {
    const isAuthenticated = !!localStorage.getItem('token');
    const { user } = useAuth();

    if (!isAuthenticated) return <Navigate to="/login" replace />;

    if (permission && user && !userHasPermission(user, permission)) {
        return (
            <Layout>
                <AccessRestricted requiredPermission={permission} />
            </Layout>
        );
    }

    return <Layout>{children}</Layout>;
};

const DashboardDispatcher = () => {
    const { user } = useAuth();
    const role = user?.role || 'Judge';

    switch (role) {
        case 'Judge':
            return <JudgeDashboard />;
        case 'Managing Partner':
            return <ManagingPartnerDashboard />;
        case 'Lawyer':
            return <LawyerDashboard />;
        case 'Legal Assistant':
        case 'Paralegal':
            return <LegalAssistantDashboard />;
        case 'Audit Officer':
            return <AuditOfficerDashboard />;
        case 'Admin':
        case 'Owner':
            return <AdminDashboard />;
        default:
            return <JudgeDashboard />;
    }
};

function App() {
    return (
        <AuthProvider>
            <Router>
                <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/onboarding" element={<OnboardingPage />} />

                    {/* Dedicated Workspace per Professional Designation */}
                    <Route path="/dashboard" element={<ProtectedRoute><DashboardDispatcher /></ProtectedRoute>} />

                    {/* Operations (Permission-Guarded) */}
                    <Route path="/cases" element={<ProtectedRoute permission="cases:read"><CasePage /></ProtectedRoute>} />
                    <Route path="/evidence" element={<ProtectedRoute permission="evidence:read"><EvidencePage /></ProtectedRoute>} />
                    <Route path="/timeline" element={<ProtectedRoute permission="cases:read"><TimelinePage /></ProtectedRoute>} />
                    <Route path="/tasks" element={<ProtectedRoute permission="tasks:read"><TasksPage /></ProtectedRoute>} />
                    <Route path="/analytics" element={<ProtectedRoute permission="analytics:read"><AnalyticsPage /></ProtectedRoute>} />

                    {/* Governance & AI (Permission-Guarded) */}
                    <Route path="/ai-assistant" element={<ProtectedRoute permission="ai:read"><AIInsightsPage /></ProtectedRoute>} />
                    <Route path="/calendar" element={<ProtectedRoute permission="calendar:read"><CalendarPage /></ProtectedRoute>} />
                    <Route path="/billing" element={<ProtectedRoute permission="billing:read"><BillingPage /></ProtectedRoute>} />
                    <Route path="/admin" element={<ProtectedRoute permission="admin:read"><AdminPage /></ProtectedRoute>} />

                    {/* Offline PWA */}
                    <Route path="/offline" element={<OfflinePage />} />

                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
            </Router>
        </AuthProvider>
    );
}

export default App;
