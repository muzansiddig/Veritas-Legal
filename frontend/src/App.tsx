import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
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
import EvidencePage from './pages/EvidencePage';
import TimelinePage from './pages/TimelinePage';
import AnalyticsPage from './pages/AnalyticsPage';
import AIInsightsPage from './pages/AIInsightsPage';
import AdminPage from './pages/AdminPage';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
    const isAuthenticated = !!localStorage.getItem('token');
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    return <Layout>{children}</Layout>;
};

const DashboardDispatcher = () => {
    const { user } = useAuth();
    const role = user?.role || 'Judge';
    if (role === 'Lawyer' || role === 'Paralegal' || role === 'Legal Assistant') {
        return <LawyerDashboard />;
    }
    return <JudgeDashboard />;
};

function App() {
    return (
        <AuthProvider>
            <Router>
                <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/onboarding" element={<OnboardingPage />} />

                    {/* Unified Role-Aware Dashboard */}
                    <Route path="/dashboard" element={<ProtectedRoute><DashboardDispatcher /></ProtectedRoute>} />

                    {/* Operations */}
                    <Route path="/cases" element={<ProtectedRoute><CasePage /></ProtectedRoute>} />
                    <Route path="/evidence" element={<ProtectedRoute><EvidencePage /></ProtectedRoute>} />
                    <Route path="/timeline" element={<ProtectedRoute><TimelinePage /></ProtectedRoute>} />
                    <Route path="/tasks" element={<ProtectedRoute><TasksPage /></ProtectedRoute>} />
                    <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />

                    {/* Governance & AI */}
                    <Route path="/ai-assistant" element={<ProtectedRoute><AIInsightsPage /></ProtectedRoute>} />
                    <Route path="/calendar" element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />
                    <Route path="/billing" element={<ProtectedRoute><BillingPage /></ProtectedRoute>} />
                    <Route path="/admin" element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />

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
