import { Routes, Route, Navigate } from 'react-router-dom';
import ScrollToTop from './components/ScrollToTop';
import { useAuth } from './contexts/AuthContext';
import Login from './pages/Login';
import Signup from './pages/Signup';
import OrganizationSignup from './pages/OrganizationSignup';
import WebsiteLayout from './components/website/WebsiteLayout';
import WebsiteContact from './pages/Website/Contact';
import { isPublicSignupEnabled } from './lib/publicRegistration';
import Dashboard from './pages/Dashboard';
import ApprovalBucket from './pages/ApprovalBucket';
import WaitingOn from './pages/WaitingOn';
import TaskCreate from './pages/TaskCreate';
import TaskDetail from './pages/TaskDetail';
import TaskCreateNew from './pages/TaskCreateNew';
import TaskDetailNew from './pages/TaskDetailNew';
import SubtaskDetailPage from './pages/SubtaskDetailPage';
import SubtaskCreatePage from './pages/SubtaskCreatePage';
import TaskEdit from './pages/TaskEdit';
import AdminTemplates from './pages/AdminTemplates';
import AdminPanel from './pages/AdminPanel';
import AdminDashboard from './pages/AdminDashboard';
import ApprovalManagement from './pages/Admin/ApprovalManagement';
import AdminSetup from './pages/AdminSetup';
import HolidayCalendar from './pages/Admin/HolidayCalendar';
import MomentumBoard from './pages/Admin/MomentumBoard';
import MomentumSettings from './pages/Admin/MomentumSettings';
import TestLogin from './pages/TestLogin';
import { isEagleEyeUIEnabled } from './lib/featureFlags';
import EagleEyeApp from './eagleeye/EagleEyeApp';
import InfoDeskInbox from './pages/InfoDesk/InfoDeskInbox';
import InfoDeskDetail from './pages/InfoDesk/InfoDeskDetail';
import CreateInfoDesk from './pages/InfoDesk/CreateInfoDesk';
import InfoDeskTracking from './pages/InfoDesk/InfoDeskTracking';
import ExecutiveDashboard from './pages/Executive/ExecutiveDashboard';
import UserDashboard from './pages/UserDashboard/UserDashboard';
import Attendance from './pages/Attendance';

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
  if (user?.role !== 'admin' && user?.isSuperAdmin !== true) return <Navigate to="/dashboard" />;
  return <>{children}</>;
};

function App() {
  const enableEagleEyeUI = isEagleEyeUIEnabled();

  return (
    <>
      {enableEagleEyeUI ? (
        <EagleEyeApp />
      ) : (
        <>
        <ScrollToTop />
        <Routes>
            <Route element={<WebsiteLayout />}>
              <Route path="/contact" element={<WebsiteContact />} />
            </Route>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={isPublicSignupEnabled() ? <Signup /> : <Navigate to="/contact" replace />} />
            <Route path="/signup/organization" element={isPublicSignupEnabled() ? <OrganizationSignup /> : <Navigate to="/contact" replace />} />
            <Route path="/admin/setup" element={<AdminSetup />} />
            <Route path="/test-login" element={<TestLogin />} />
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
              path="/subtasks/:id"
              element={
                <PrivateRoute>
                  <SubtaskDetailPage />
                </PrivateRoute>
              }
            />
            <Route
              path="/tasks/:taskId/subtasks/create"
              element={
                <PrivateRoute>
                  <SubtaskCreatePage />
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
            <Route
              path="/admin/momentum"
              element={
                <AdminRoute>
                  <MomentumBoard />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/momentum/settings"
              element={
                <AdminRoute>
                  <MomentumSettings />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/approval-management"
              element={
                <AdminRoute>
                  <ApprovalManagement />
                </AdminRoute>
              }
            />
            <Route
              path="/infodesk"
              element={
                <PrivateRoute>
                  <InfoDeskInbox />
                </PrivateRoute>
              }
            />
            <Route
              path="/infodesk/create"
              element={
                <PrivateRoute>
                  <CreateInfoDesk />
                </PrivateRoute>
              }
            />
            <Route
              path="/infodesk/:id/edit"
              element={
                <PrivateRoute>
                  <CreateInfoDesk />
                </PrivateRoute>
              }
            />
            <Route
              path="/infodesk/:id"
              element={
                <PrivateRoute>
                  <InfoDeskDetail />
                </PrivateRoute>
              }
            />
            <Route
              path="/infodesk/:id/tracking"
              element={
                <PrivateRoute>
                  <InfoDeskTracking />
                </PrivateRoute>
              }
            />
            <Route
              path="/executive/dashboard"
              element={
                <PrivateRoute>
                  <ExecutiveDashboard />
                </PrivateRoute>
              }
            />
            <Route
              path="/attendance/:tab?"
              element={
                <PrivateRoute>
                  <Attendance />
                </PrivateRoute>
              }
            />
            <Route
              path="/my-performance"
              element={
                <PrivateRoute>
                  <UserDashboard />
                </PrivateRoute>
              }
            />
            <Route path="/" element={<Navigate to="/dashboard" />} />
          </Routes>
        </>
      )}
    </>
  );
}

export default App;
