import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Login from './pages/Login';
import Signup from './pages/Signup';
import OrganizationSignup from './pages/OrganizationSignup';
import Dashboard from './pages/Dashboard';
import ApprovalBucket from './pages/ApprovalBucket';
import WaitingOn from './pages/WaitingOn';
import TaskCreate from './pages/TaskCreate';
import TaskDetail from './pages/TaskDetail';
import TaskCreateNew from './pages/TaskCreateNew';
import TaskDetailNew from './pages/TaskDetailNew';
import TaskEdit from './pages/TaskEdit';
import AdminTemplates from './pages/AdminTemplates';
import AdminPanel from './pages/AdminPanel';
import AdminDashboard from './pages/AdminDashboard';
import AdminSetup from './pages/AdminSetup';
import HolidayCalendar from './pages/Admin/HolidayCalendar';
import TestLogin from './pages/TestLogin';
import { isEagleEyeUIEnabled } from './lib/featureFlags';
import EagleEyeApp from './eagleeye/EagleEyeApp';
import WebsiteLayout from './components/website/WebsiteLayout';
import WebsiteHome from './pages/Website/Home';
import WebsiteFeatures from './pages/Website/Features';
import WebsitePricing from './pages/Website/Pricing';
import WebsiteSecurity from './pages/Website/Security';
import WebsiteContact from './pages/Website/Contact';

const PrivateRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center text-slate-600">
          <div className="mb-4 text-4xl animate-spin">⚙️</div>
          <p>Preparing your workspace...</p>
        </div>
      </div>
    );
  }

  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
};

const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center text-slate-600">
          <div className="mb-4 text-4xl animate-spin">⚙️</div>
          <p>Preparing your workspace...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role !== 'admin') return <Navigate to="/dashboard" />;
  return <>{children}</>;
};

function App() {
  const enableEagleEyeUI = isEagleEyeUIEnabled();

  return (
    <>
      <Routes>
        {/* Public website */}
        <Route element={<WebsiteLayout />}>
          <Route path="/" element={<WebsiteHome />} />
          <Route path="/features" element={<WebsiteFeatures />} />
          <Route path="/pricing" element={<WebsitePricing />} />
          <Route path="/security" element={<WebsiteSecurity />} />
          <Route path="/contact" element={<WebsiteContact />} />
        </Route>

        {/* Auth */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/signup/organization" element={<OrganizationSignup />} />

        {/* Misc */}
        <Route path="/admin/setup" element={<AdminSetup />} />
        <Route path="/test-login" element={<TestLogin />} />

        {/* App */}
        {enableEagleEyeUI ? (
          <Route path="/*" element={<EagleEyeApp />} />
        ) : (
          <>
            <Route
              path="/dashboard"
              element={
                <PrivateRoute>
                  <Dashboard />
                </PrivateRoute>
              }
            />
            <Route
              path="/approval-bucket"
              element={
                <PrivateRoute>
                  <ApprovalBucket />
                </PrivateRoute>
              }
            />
            <Route
              path="/waiting-on"
              element={
                <PrivateRoute>
                  <WaitingOn />
                </PrivateRoute>
              }
            />
            <Route
              path="/tasks/create"
              element={
                <PrivateRoute>
                  <TaskCreateNew />
                </PrivateRoute>
              }
            />
            <Route
              path="/tasks/:id"
              element={
                <PrivateRoute>
                  <TaskDetailNew />
                </PrivateRoute>
              }
            />
            <Route
              path="/tasks/:id/edit"
              element={
                <PrivateRoute>
                  <TaskEdit />
                </PrivateRoute>
              }
            />
            <Route
              path="/admin/templates"
              element={
                <AdminRoute>
                  <AdminTemplates />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/panel"
              element={
                <AdminRoute>
                  <AdminPanel />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/dashboard"
              element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/holiday-calendar"
              element={
                <AdminRoute>
                  <HolidayCalendar />
                </AdminRoute>
              }
            />
          </>
        )}

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default App;
