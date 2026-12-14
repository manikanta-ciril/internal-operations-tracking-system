import {AssignedWorkGrid} from "./WorkInbox";
import NotificationsPage from "../employee-services/NotificationsPage";
import DashboardSections from "./components/DashboardSections";
import { useEmployeeWorkspace } from "./context";
import { WorkspaceLink } from "../../shared/workspace/navigation";
import { useWorkspaceNavigation } from "../../shared/workspace/navigation-context";
import { dashboardComponents } from "../workspace/dashboards";
import ProfilePage from "../employee-profile/ProfilePage";
import ServicePage from "../employee-services/ServicePage";
import ActivityPage from "../employee-services/ActivityPage";
import HelpPage from "../employee-services/HelpPage";
import PageHeader from "../../shared/workspace/PageHeader";
import { lazy, Suspense } from "react";
import PageLoading from "../../shared/feedback/PageLoading";
const TaskWorkspacePage = lazy(() => import("../tasks/TaskWorkspacePage"));
const LeaveRequestsPage = lazy(() => import('../employee-attendance/LeaveRequestsPage'));
import {
  workRoute,
  taskCapabilities,
  managementRoute,
} from "../tasks/employee-policy";
const TaskManagementPage = lazy(
  () => import("../tasks/management/TaskManagementPage"),
);

const OfficesDirectory = lazy(() => import("../crm/OfficesDirectory"));
const MemberWelcome = lazy(() => import("../crm/MemberWelcome"));
const MemberOffices = lazy(() => import("../crm/MemberOffices"));
const MembershipAgreements = lazy(() => import("../crm/MembershipAgreements"));
const OperationsPage = lazy(() => import('../operations/OperationsPage'));
const OperationsHub = lazy(() => import('../operations/OperationsHub'));
const OfficeWorkspace = lazy(() => import('../operations/OfficeWorkspace'));
import {matchOperation} from '../operations/module-routes';
const CrmPage = lazy(() => import("../crm/CrmPage"));
const EmployeeDirectory = lazy(() => import("../employee-directory/EmployeeDirectory"));

export default function WorkspaceRoutes() {
  const { user } = useEmployeeWorkspace();
  const { path } = useWorkspaceNavigation();
  const capabilities = taskCapabilities(user);
  if (/^\/requests\/?$/.test(path)) return <Suspense fallback={<PageLoading />}><LeaveRequestsPage workRequests={capabilities.employee ? <TaskWorkspacePage key={user.id} /> : null} /></Suspense>;
  if(path === "/my-actions")return <AssignedWorkGrid/>;
  if(path==='/crm/overview')return <Suspense fallback={<PageLoading/>}><OperationsHub/></Suspense>;
  if(['/operations/calendar','/operations/reports'].includes(path))return <Suspense fallback={<PageLoading/>}><OperationsHub key={path} view={path.endsWith('/calendar')?'calendar':'reports'}/></Suspense>;
  if(/^\/crm\/offices-directory\/[a-zA-Z0-9_-]+$/.test(path))return <Suspense fallback={<PageLoading/>}><OfficeWorkspace key={path}/></Suspense>;
  if(matchOperation(path))return <Suspense fallback={<PageLoading/>}><OperationsPage key={path}/></Suspense>;
  if (/^\/crm\/membership-agreements(?:\/|$)/.test(path) && (capabilities.manage || capabilities.oversight || user.activeRole === 'lead-manager'))
    return <Suspense fallback={<PageLoading />}><MembershipAgreements /></Suspense>;
  if ((capabilities.manage || capabilities.oversight || user.activeRole === "lead-manager") && path === "/crm/offices-directory")
    return <Suspense fallback={<PageLoading />}><OfficesDirectory /></Suspense>;
  if (/^\/crm\/member-welcome(?:\/[^/]+)?$/.test(path) && (capabilities.manage || capabilities.oversight || user.activeRole === "lead-manager"))
    return <Suspense fallback={<PageLoading />}><MemberWelcome key={path}/></Suspense>;
  if (/^\/crm\/member-offices(?:\/|$)/.test(path))
    return user.roles?.some(role=>["general-manager","senior-manager","chairman","lead-manager"].includes(typeof role==="string"?role:role.code))
      ? <Suspense fallback={<PageLoading />}><MemberOffices /></Suspense>
      : <p role="alert">Member offices are available to managers, Lead Managers and the Chairman.</p>;
  if (/^\/crm(?:\/|$)/.test(path) && (capabilities.manage || capabilities.oversight || user.roles?.some(role => (typeof role === "string" ? role : role.code) === "lead-manager")))
    return <Suspense fallback={<PageLoading />}><CrmPage /></Suspense>;
  if (path === "/employee-directory" && capabilities.manage)
    return <Suspense fallback={<PageLoading />}><EmployeeDirectory /></Suspense>;
  if (
    managementRoute(path) &&
    (capabilities.manage ||
      (capabilities.oversight &&
        /^\/(team-work|team-reports)(\/|$)/.test(path)))
  )
    return (
      <Suspense fallback={<PageLoading />}>
        <TaskManagementPage key={user.id} />
      </Suspense>
    );
  if (capabilities.employee && workRoute(path))
    return (
      <Suspense fallback={<PageLoading />}>
        <TaskWorkspacePage key={user.id} />
      </Suspense>
    );
  if (path === "/") {
    if(["lead-manager","general-manager","senior-manager","chairman"].includes(user.activeRole))return <Suspense fallback={<PageLoading/>}><OperationsHub/></Suspense>;
    const Dashboard = dashboardComponents[user.activeRole];
    return Dashboard ? (
      <>
        <div className="welcome-stage">
          <Dashboard user={user}>
            <DashboardSections />
          </Dashboard>
        </div>
      </>
    ) : (
      <p role="alert">This workspace is unavailable.</p>
    );
  }
  if (/^\/profile(?:\/(details|security|preferences))?$/.test(path))
    return <ProfilePage />;
  if (/^\/attendance(?:\/\d{4}-\d{2}-\d{2})?$/.test(path))
    return <ProfilePage />;
  if (path === "/notifications") return <NotificationsPage />;
  if (["/tasks", "/requests"].includes(path))
    return <ServicePage service={path.slice(1)} />;
  if (path === "/activity") return <ActivityPage />;
  if (path === "/help") return <HelpPage />;
  return (
    <>
      <PageHeader title="Page not found" />
      <WorkspaceLink to="/">Open dashboard</WorkspaceLink>
    </>
  );
}
