import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { lazy, Suspense, type ReactNode } from 'react';
import { isMeetingsV2Enabled } from '../utils/meetingsV2';
import Login from '../pages/Login';
import AttendancePage from '../pages/Attendance';
import Signup from '../pages/Signup';
import OrganizationSignup from '../pages/OrganizationSignup';
import { isPublicSignupEnabled } from '../lib/publicRegistration';
import { useAuth } from '../contexts/AuthContext';
import AppShell from '../components/shell/AppShell';
import EagleEyeHome from './EagleEyeHome';
import ApprovalBucket from '../pages/ApprovalBucket';
import RemindersPage from '../pages/RemindersPage';
import ResubmissionBucket from '../pages/ResubmissionBucket';
import WaitingOn from '../pages/WaitingOn';
import TaskDetailNew from '../pages/TaskDetailNew';
import TaskCreateNew from '../pages/TaskCreateNew';
import TaskEdit from '../pages/TaskEdit';
import SubtaskDetailPage from '../pages/SubtaskDetailPage';
import SubtaskCreatePage from '../pages/SubtaskCreatePage';
import SubtaskEditPage from '../pages/SubtaskEditPage';
import AdminPanel from '../pages/AdminPanel';
import AdminDashboard from '../pages/AdminDashboard';
import TestLogin from '../pages/TestLogin';
import MyTasksPage from '../pages/MyTasksPage';
import DocumentsPage from '../pages/DocumentsPage';

// Lazy load executive dashboard
const ExecutiveDashboard = lazy(() => import('../pages/Executive/ExecutiveDashboard'));
// Lazy load user dashboard
const UserDashboard = lazy(() => import('../pages/UserDashboard/UserDashboard'));

// Lazy load cheque module - only loads when user navigates to cheque routes
const ChequeCreate = lazy(() => import('../pages/Cheques/ChequeCreate'));
const ReceptionDashboard = lazy(() => import('../pages/Reception/ReceptionDashboard'));
import CreateMOMPage from '../pages/CreateMOMPage';
import MeetingSessionPage from '../pages/MeetingSessionPage';
import DocumentDetailPage from '../pages/DocumentDetailPage';
import MeetingInvitationPage from '../pages/MeetingInvitationPage';
import MeetingInvitationsPage from '../pages/MeetingInvitationsPage';
import MeetingSeriesPage from '../pages/MeetingSeriesPage';
import MeetingHomePage from '../pages/MeetingHomePage';
import MeetingCalendarPage from '../pages/MeetingCalendarPage';
import MeetingListPage from '../pages/MeetingListPage';
import MeetingWorkspacePage from '../pages/MeetingWorkspacePage';
import InfoDeskInbox from '../pages/InfoDesk/InfoDeskInbox';
import InfoDeskDetail from '../pages/InfoDesk/InfoDeskDetail';
import CreateInfoDesk from '../pages/InfoDesk/CreateInfoDesk';
import InfoDeskTracking from '../pages/InfoDesk/InfoDeskTracking';
import NotesWorkspacePage from '../pages/Notes/NotesWorkspacePage';
import SnagProjectDetailPage from '../pages/Snag/SnagProjectDetailPage';
import SnagItemDetailPage from '../pages/Snag/SnagItemDetailPage';
import SuperAdminDashboard from '../pages/SuperAdmin/Dashboard';
import Organizations from '../pages/SuperAdmin/Organizations';
import OrganizationDetail from '../pages/SuperAdmin/OrganizationDetail';
import Analytics from '../pages/SuperAdmin/Analytics';
import SubscriptionManagement from '../pages/SuperAdmin/SubscriptionManagement';
import SubscriptionPlans from '../pages/SuperAdmin/SubscriptionPlans';
import ApprovalTemplates from '../pages/SuperAdmin/ApprovalTemplates';
import AdminTemplates from '../pages/AdminTemplates';
import HolidayCalendar from '../pages/Admin/HolidayCalendar';
import MomentumBoard from '../pages/Admin/MomentumBoard';
import MomentumSettings from '../pages/Admin/MomentumSettings';
import ChequeWorkflowTemplates from '../pages/Admin/ChequeWorkflowTemplates';
import ApprovalManagement from '../pages/Admin/ApprovalManagement';
import PcsHubPage from '../pcs/pages/PcsHubPage';
import MailPackagesPage from '../pages/Admin/MailPackagesPage';
import RecruitmentHome from '../pages/Recruitment/RecruitmentHome';
import OfferTemplatePage from '../pages/Recruitment/OfferTemplatePage';
import EvaluationTemplatesPage from '../pages/Recruitment/EvaluationTemplatesPage';
import RequisitionForm from '../pages/Recruitment/RequisitionForm';
import RequisitionWorkspace from '../pages/Recruitment/RequisitionWorkspace';
import ConsultanciesPage from '../pages/Recruitment/ConsultanciesPage';
import CandidatesPage from '../pages/Recruitment/CandidatesPage';
import ProfilePage from '../pages/Settings/ProfilePage';
import PreferencesPage from '../pages/Settings/PreferencesPage';
import LoadTestPage from '../pages/Admin/LoadTestPage';
import WebsiteLayout from '../components/website/WebsiteLayout';
import WebsiteHome from '../pages/Website/Home';
import WebsiteFeatures from '../pages/Website/Features';
import WebsitePricing from '../pages/Website/Pricing';
import WebsiteSecurity from '../pages/Website/Security';
import WebsiteContact from '../pages/Website/Contact';
import WebsiteManifesto from '../pages/Website/Manifesto';
import AppUploadPage from '../pages/AppUploadPage';

/** Redirects a legacy /documents/* URL to its /meetings/* replacement, preserving params. */
const LegacyRedirect = ({ pattern }: { pattern: string }) => {
  const params = useParams();
  let path = pattern;
  Object.entries(params).forEach(([key, value]) => {
    path = path.replace(`:${key}`, value ?? '');
  });
  return <Navigate to={path} replace />;
};

const SnagProjectRedirect = () => {
  const { projectId = '' } = useParams();
  const location = useLocation();
  return <Navigate to={`/pcs/projects/${projectId}/snag${location.search}`} replace />;
};

const PcsSnagProjectRedirect = () => {
  const { projectId = '' } = useParams();
  return <Navigate to={`/pcs/projects/${projectId}/snag`} replace />;
};

const SnagItemRedirect = () => {
  const { id = '' } = useParams();
  return <Navigate to={`/pcs/snag/items/${id}`} replace />;
};

const PrivateRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
};

const AdminRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" />;
  if (user?.role !== 'admin' && !user?.isSuperAdmin) return <Navigate to="/workspace" />;
  return <>{children}</>;
};

const AppManagerRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" />;
  if (user?.role !== 'admin' && !user?.isSuperAdmin) return <Navigate to="/workspace" />;
  return <>{children}</>;
};

const SuperAdminRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" />;
  if (!user?.isSuperAdmin) return <Navigate to="/workspace" />;
  return <>{children}</>;
};

const RoleRoute = ({
  children,
  roles,
}: {
  children: ReactNode;
  roles: string[];
}) => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" />;
  if (!user?.role || !roles.includes(user.role)) {
    return <Navigate to="/workspace" />;
  }
  return <>{children}</>;
};

const ExecutiveRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" />;
  const executiveRoles = ['admin', 'director', 'cfo', 'hod'];
  if (!user?.role || !executiveRoles.includes(user.role)) {
    return <Navigate to="/workspace" />;
  }
  return <>{children}</>;
};

const EagleEyeApp = () => {
  return (
    <Routes>
        {/* Public website routes */}
        <Route element={<WebsiteLayout />}>
          <Route path="/" element={<WebsiteHome />} />
          <Route path="/manifesto" element={<WebsiteManifesto />} />
          <Route path="/features" element={<WebsiteFeatures />} />
          <Route path="/pricing" element={<WebsitePricing />} />
          <Route path="/security" element={<WebsiteSecurity />} />
          <Route path="/contact" element={<WebsiteContact />} />
        </Route>
        
        {/* Auth routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={isPublicSignupEnabled() ? <Signup /> : <Navigate to="/contact" replace />} />
        <Route path="/signup/organization" element={isPublicSignupEnabled() ? <OrganizationSignup /> : <Navigate to="/contact" replace />} />
        <Route path="/test-login" element={<TestLogin />} />
        <Route
          path="/app-upload"
          element={
            <AppManagerRoute>
              <AppUploadPage />
            </AppManagerRoute>
          }
        />
        {/* Redirect /dashboard to /workspace for backward compatibility */}
        <Route path="/dashboard" element={<Navigate to="/workspace" replace />} />
        {/* Persistent AppShell wrapper for all EagleEye routes */}
        <Route
          element={
            <PrivateRoute>
              <AppShell />
            </PrivateRoute>
          }
        >
          <Route path="/workspace" element={<EagleEyeHome />} />
          <Route
            path="/workspace/executive"
            element={
              <ExecutiveRoute>
                <Suspense
                  fallback={
                    <div className="flex min-h-screen items-center justify-center">
                      <div className="text-center">
                        <div className="mb-4 text-4xl animate-spin">⚙️</div>
                        <p className="text-slate-600">Loading executive dashboard...</p>
                      </div>
                    </div>
                  }
                >
                  <ExecutiveDashboard />
                </Suspense>
              </ExecutiveRoute>
            }
          />
          <Route path="/approval-bucket" element={<ApprovalBucket />} />
          <Route path="/reminders" element={<RemindersPage />} />
          <Route path="/resubmission" element={<ResubmissionBucket />} />
          <Route path="/waiting-on" element={<WaitingOn />} />
          <Route path="/tasks/create" element={<TaskCreateNew />} />
          <Route path="/tasks/:id" element={<TaskDetailNew />} />
          <Route path="/tasks/:id/edit" element={<TaskEdit />} />
          <Route path="/subtasks/:id" element={<SubtaskDetailPage />} />
          <Route path="/tasks/:taskId/subtasks/create" element={<SubtaskCreatePage />} />
          <Route path="/subtasks/:id/edit" element={<SubtaskEditPage />} />
          <Route
            path="/reception/cheques"
            element={
              <RoleRoute roles={['reception', 'admin']}>
                <Suspense
                  fallback={
                    <div className="flex min-h-screen items-center justify-center">
                      <div className="text-center">
                        <div className="mb-4 text-4xl animate-spin">⚙️</div>
                        <p className="text-slate-600">Loading reception module...</p>
                      </div>
                    </div>
                  }
                >
                <ReceptionDashboard />
                </Suspense>
              </RoleRoute>
            }
          />
          <Route
            path="/cheques/new"
            element={
              <RoleRoute roles={['accounts', 'admin']}>
                <Suspense
                  fallback={
                    <div className="flex min-h-screen items-center justify-center">
                      <div className="text-center">
                        <div className="mb-4 text-4xl animate-spin">⚙️</div>
                        <p className="text-slate-600">Loading cheque module...</p>
                      </div>
                    </div>
                  }
                >
                <ChequeCreate />
                </Suspense>
              </RoleRoute>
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
            path="/admin"
            element={
              <AdminRoute>
                <AdminPanel />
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
            path="/admin/load-test"
            element={
              <AdminRoute>
                <LoadTestPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/mail-packages"
            element={
              <AdminRoute>
                <MailPackagesPage />
              </AdminRoute>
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
            path="/admin/cheque-workflows"
            element={
              <AdminRoute>
                <ChequeWorkflowTemplates />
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
            path="/super-admin/approval-templates"
            element={
              <SuperAdminRoute>
                <ApprovalTemplates />
              </SuperAdminRoute>
            }
          />
          <Route
            path="/my-tasks"
            element={<MyTasksPage />}
          />
          <Route
            path="/attendance/:tab?"
            element={<AttendancePage />}
          />
          <Route
            path="/my-performance"
            element={
              <Suspense
                fallback={
                  <div className="flex min-h-screen items-center justify-center">
                    <div className="text-center">
                      <div className="mb-4 text-4xl animate-spin">⚙️</div>
                      <p className="text-slate-600">Loading performance dashboard...</p>
                    </div>
                  </div>
                }
              >
                <UserDashboard />
              </Suspense>
            }
          />
          {isMeetingsV2Enabled() ? (
            <>
              {/* Meetings & Decisions V2 */}
              <Route path="/meetings" element={<MeetingHomePage />} />
              <Route path="/meetings/calendar" element={<MeetingCalendarPage />} />
              <Route path="/meetings/all" element={<MeetingListPage />} />
              <Route path="/meetings/new" element={<CreateMOMPage />} />
              <Route path="/meetings/series/:seriesId" element={<MeetingSeriesPage />} />
              <Route path="/meetings/:id" element={<MeetingWorkspacePage />} />
              <Route path="/meetings/:id/live" element={<MeetingSessionPage />} />
              <Route path="/meetings/:id/edit" element={<CreateMOMPage />} />
              {/* Legacy /documents deep links redirect; invitation pages stay as notification landings */}
              <Route path="/documents" element={<Navigate to="/meetings" replace />} />
              <Route path="/documents/folder/:folderId" element={<Navigate to="/meetings/all" replace />} />
              <Route path="/documents/series/:seriesId" element={<LegacyRedirect pattern="/meetings/series/:seriesId" />} />
              <Route path="/documents/invitations" element={<MeetingInvitationsPage />} />
              <Route path="/documents/:documentId/invitation" element={<MeetingInvitationPage />} />
              <Route path="/documents/create-mom" element={<Navigate to="/meetings/new" replace />} />
              <Route path="/documents/folder/:folderId/create-mom" element={<Navigate to="/meetings/new" replace />} />
              <Route path="/documents/:id" element={<LegacyRedirect pattern="/meetings/:id" />} />
              <Route path="/documents/:id/session" element={<LegacyRedirect pattern="/meetings/:id/live" />} />
              <Route path="/documents/:id/edit" element={<LegacyRedirect pattern="/meetings/:id/edit" />} />
            </>
          ) : (
            <>
              <Route path="/meetings/*" element={<Navigate to="/documents" replace />} />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route path="/documents/folder/:folderId" element={<DocumentsPage />} />
              <Route path="/documents/series/:seriesId" element={<MeetingSeriesPage />} />
              <Route path="/documents/invitations" element={<MeetingInvitationsPage />} />
              <Route path="/documents/:documentId/invitation" element={<MeetingInvitationPage />} />
              <Route path="/documents/:id" element={<DocumentDetailPage />} />
              <Route path="/documents/:id/session" element={<MeetingSessionPage />} />
              <Route path="/documents/:id/edit" element={<CreateMOMPage />} />
              <Route path="/documents/create-mom" element={<CreateMOMPage />} />
              <Route path="/documents/folder/:folderId/create-mom" element={<CreateMOMPage />} />
            </>
          )}
          {/* InfoDesk Routes */}
          <Route path="/infodesk" element={<InfoDeskInbox />} />
          <Route path="/infodesk/create" element={<CreateInfoDesk />} />
          <Route path="/infodesk/:id/edit" element={<CreateInfoDesk />} />
          <Route path="/infodesk/:id/tracking" element={<InfoDeskTracking />} />
          <Route path="/infodesk/:id" element={<InfoDeskDetail />} />
          <Route path="/notes" element={<NotesWorkspacePage />} />
          <Route path="/notes/:id" element={<NotesWorkspacePage />} />
          <Route path="/recruitment" element={<RecruitmentHome />} />
          <Route path="/recruitment/requisitions/new" element={<RequisitionForm />} />
          <Route path="/recruitment/requisitions/:id" element={<RequisitionWorkspace />} />
          <Route path="/recruitment/consultancies" element={<ConsultanciesPage />} />
          <Route path="/recruitment/candidates" element={<CandidatesPage />} />
          <Route path="/recruitment/offer-template" element={<OfferTemplatePage />} />
          <Route path="/recruitment/evaluation-templates" element={<EvaluationTemplatesPage />} />
          {/* Snagger lives under Project Control; keep legacy /snag URLs working */}
          <Route path="/snag" element={<Navigate to="/pcs" replace />} />
          <Route path="/snag/projects/:projectId" element={<SnagProjectRedirect />} />
          <Route path="/snag/items/:id" element={<SnagItemRedirect />} />
          <Route path="/pcs/projects/:projectId/snag" element={<SnagProjectDetailPage />} />
          <Route path="/pcs/snag/items/:id" element={<SnagItemDetailPage />} />
          {/* Super Admin Routes */}
          <Route
            path="/super-admin"
            element={
              <SuperAdminRoute>
                <SuperAdminDashboard />
              </SuperAdminRoute>
            }
          />
          <Route
            path="/super-admin/organizations"
            element={
              <SuperAdminRoute>
                <Organizations />
              </SuperAdminRoute>
            }
          />
          <Route
            path="/super-admin/organizations/:id"
            element={
              <SuperAdminRoute>
                <OrganizationDetail />
              </SuperAdminRoute>
            }
          />
          <Route
            path="/super-admin/analytics"
            element={
              <SuperAdminRoute>
                <Analytics />
              </SuperAdminRoute>
            }
          />
          <Route
            path="/super-admin/organizations/:id/subscription"
            element={
              <SuperAdminRoute>
                <SubscriptionManagement />
              </SuperAdminRoute>
            }
          />
          <Route
            path="/super-admin/subscription-plans"
            element={
              <SuperAdminRoute>
                <SubscriptionPlans />
              </SuperAdminRoute>
            }
          />
          <Route path="/settings/profile" element={<ProfilePage />} />
          <Route path="/settings/preferences" element={<PreferencesPage />} />
          {/* Project Control — Snagger first; planning / work packages stay routed later */}
          <Route path="/pcs" element={<PcsHubPage />} />
          <Route path="/pcs/library" element={<Navigate to="/pcs" replace />} />
          <Route path="/pcs/projects/:projectId/setup" element={<PcsSnagProjectRedirect />} />
          <Route path="/pcs/projects/:projectId/packages" element={<PcsSnagProjectRedirect />} />
        </Route>
        {/* Catch-all - redirect to homepage (portfolio) */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
  );
};

export default EagleEyeApp;


