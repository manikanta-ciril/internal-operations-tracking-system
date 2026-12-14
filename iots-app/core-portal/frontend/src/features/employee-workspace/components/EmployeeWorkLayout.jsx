import {WorkInboxProvider} from "../WorkInbox";
import { useEffect, useState } from "react";
import SidebarScroll from "../../../shared/workspace/SidebarScroll";
import {
  BriefcaseBusiness,
  LayoutDashboard,
  ContactRound,
  Building2,
  ChevronDown,
  Globe,
  MessageSquare,
  History,
  CalendarDays,
  ClipboardList,
  AlertTriangle,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  HelpCircle,
  Users,
  FilePlus2,
  ClipboardCheck,
} from "lucide-react";
import { taskCapabilities } from "../../tasks/employee-policy";
import logo from "../../../assets/logo.png";
import WorkspaceHeader from "./WorkspaceHeader";
import { useEmployeeWorkspace } from "../context";
import { useWorkspaceNavigation } from "../../../shared/workspace/navigation-context";
import { WorkspaceLink } from "../../../shared/workspace/navigation";
import {
  TooltipProvider,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "../../../shared/work-ui/tooltip";
import "../styles/employee-work.css";
import "../../creative-associate/workspace/styles/workspace.css";
const compactLogo = "/img/icon.png";

const personal = [
  ["/attendance", "Attendance", CalendarDays],
  ["/requests", "Requests & approvals", ClipboardList],
  ["/blockers", "Blockers & issues", AlertTriangle],
];
const work = [
  ["/tasks", "My tasks / briefs", BriefcaseBusiness],
  ["/reviews", "Reviews & revisions", MessageSquare],
  ["/history", "Work history", History],
];

const managerGroups = [
  ["Command center", [
    ["/crm/overview", "Operations overview", LayoutDashboard],
    ["/operations/calendar", "Follow-up calendar", CalendarDays],
    ["/operations/reports", "Operational reports", FileText],
  ]],
  ["Team monitoring & work control", [
    ["/employee-directory", "Employee directory", Users],
    ["/review-queue", "Review queue", ClipboardCheck],
    ["/work-requests", "Work requests", ClipboardList],
    ["/team-work", "Team work", Users],
    ["/assign-work", "Assign work", FilePlus2],
    ["/team-reports", "Team daily reports", FileText],
  ]],
  ["Members, expansion & agreements", [
    ["/operations/membership-expansion", "Prospects and expansion", ContactRound],
    ["/crm/offices-directory", "Offices directory", Building2],
    ["/crm/member-welcome", "Member welcome & SOP induction", ClipboardCheck],
    ["/crm/membership-agreements", "Membership agreements", FileText],
    ["/crm/dbms-subscriptions", "DBMS subscriptions", ClipboardList],
    ["/operations/member-support", "Member support & escalations", MessageSquare],
  ]],
  ["Finance & governance", [
    ["/crm/member-offices", "Office memberships (Fees)", ClipboardCheck],
    ["/crm", "CRM leads and royalty", ContactRound],
    ["/operations/instructions", "Decisions and instructions", ClipboardList],
  ]],
  ["Conferences, publications & portal", [
    ["/operations/conferences", "Conferences", CalendarDays],
    ["/crm/market-reports", "Market reports", FileText],
    ["/operations/design-work", "Design assignments", FileText],
    ["/operations/printing-conferences", "Printing and stationery", FileText],
    ["/operations/call-coordination", "Call coordination", MessageSquare],
    ["/operations/lead-exchange", "Quarterly lead exchange", FileText],
    ["/operations/member-audits", "Member audits", ClipboardCheck],
    ["/crm/listings", "Office Space listings", Building2],
    ["/crm/enquiries", "Office Space enquiries", MessageSquare],
  ]],
  ["My personal work", [personal[0], personal[1], ["/report", "Daily work report", FileText], ...work, personal[2]]],
];

function SidebarLink({ entry, collapsed, close }) {
  const { path } = useWorkspaceNavigation();
  const { user } = useEmployeeWorkspace();
  const [to, label, Icon] = entry;
  const home = ["general-manager", "senior-manager", "chairman", "lead-manager"].includes(user.activeRole) ? "/crm/overview" : "/tasks";
  const selected =
    path === to ||
    (to === home && path === "/") ||
    (to !== "/crm" ? path.startsWith(to + "/") : /^\/crm\/leads\//.test(path));
  const link = (
    <WorkspaceLink
      className="native-nav-link"
      to={to}
      aria-label={label}
      aria-current={selected ? "page" : undefined}
      onClick={close}
    >
      <Icon size={18} />
      <span>{label}</span>
    </WorkspaceLink>
  );
  return collapsed ? (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  ) : (
    link
  );
}

function CrmNavigation({collapsed, close, leadManager}) {
  const groups = [
    ["Member Offices", Building2, [
      ["/crm/offices-directory", "Offices directory", Building2],
      ...(!leadManager ? [["/crm/member-offices", "Office memberships", ClipboardCheck]] : []),
      ["/crm/member-welcome", "Member welcome coordination", ClipboardCheck],
      ...(leadManager?[["/crm", "My assigned leads", ContactRound]]:[]),
      ["/crm/market-reports", "Market reports", FileText],
      ["/crm/membership-agreements", "Membership agreements", FileText],
      ["/crm/dbms-subscriptions", "DBMS subscriptions", ClipboardList],
    ]],
    ["Office Space portal", Globe, [
      ["/crm/listings", "Listings", Building2],
      ["/crm/enquiries", "Enquiries", MessageSquare],
    ]],
    ['Operations', ClipboardList, [
      ['/operations/call-coordination','Call coordination',MessageSquare],
      ['/operations/lead-exchange','Quarterly lead exchange',FileText],
      ['/operations/printing-conferences','Printing and stationery',FileText],
      ['/operations/conferences','Conferences',CalendarDays],
      ['/operations/member-audits','Member audits',ClipboardCheck],
      ['/operations/instructions','Decisions and instructions',ClipboardList],
      ['/operations/calendar','Follow-up calendar',CalendarDays],
      ['/operations/reports','Operational reports',FileText],
    ]],
  ];
  return <>
    <SidebarLink entry={["/crm/overview", "Operations overview", LayoutDashboard]} collapsed={collapsed} close={close}/>
    {!leadManager&&<SidebarLink entry={["/crm", "All leads", ContactRound]} collapsed={collapsed} close={close}/>}
    {groups.map(([label, Icon, entries]) => collapsed
      ? entries.map(entry => <SidebarLink key={entry[0]} entry={entry} collapsed close={close}/> )
      : <details className="crm-navigation-group" key={label} open>
        <summary><Icon size={18}/><span>{label}</span><ChevronDown size={15}/></summary>
        <div>{entries.map(entry => <SidebarLink key={entry[0]} entry={entry} close={close}/>)}</div>
      </details>)}
  </>;
}

export default function EmployeeWorkLayout({ children }) {
  const { user } = useEmployeeWorkspace();
  const capabilities = taskCapabilities(user);
  const leadManager = user.activeRole === "lead-manager";
  const { path } = useWorkspaceNavigation();
  const scrollDestination =
    path === "/profile" || path.startsWith("/attendance") ? "/profile" : path;
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [scrollDestination]);
  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("ciril-sidebar-state") === "collapsed";
    } catch {
      return false;
    }
  });
  const [mobile, setMobile] = useState(false);
  const toggle = () => setCollapsed((previous) => !previous);
  useEffect(() => {
    document.body.classList.add("ciril-employee-work");
    return () => document.body.classList.remove("ciril-employee-work");
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(
        "ciril-sidebar-state",
        collapsed ? "collapsed" : "expanded",
      );
    } catch {
      /* Navigation remains usable without preference storage. */
    }
  }, [collapsed]);
  useEffect(() => {
    const shortcut = (event) => {
      if (
        event.key === "[" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.target.closest("input,textarea,select,[contenteditable=true]")
      ) {
        event.preventDefault();
        setCollapsed((previous) => !previous);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const isManager = ["general-manager", "senior-manager"].includes(user.activeRole);
  const groups = capabilities.employee
    ? [
        ["My work", work],
        ["Personal services", personal],
        ["Reports", [["/report", "Daily work report", FileText]]],
      ]
    : [["Personal services", [["/attendance", "Attendance", CalendarDays], ["/requests", "Requests & approvals", ClipboardList]]]];
  const roleCodes = new Set(
    (user.roles || []).map((role) =>
      typeof role === "string" ? role : role.code,
    ),
  );
  if (capabilities.manage || roleCodes.has("business-development-executive"))
    groups.push([
      "Membership expansion",
      [["/operations/membership-expansion", "Prospects and outreach", ContactRound]],
    ]);
  if (
    capabilities.manage ||
    roleCodes.has("coordinator") ||
    roleCodes.has("creative-communication-associate")
  )
    groups.push([
      roleCodes.has("coordinator")
        ? "Design & coordination"
        : "Design coordination",
      [
        ["/operations/design-work", "Design assignments", FileText],
        ...(roleCodes.has("coordinator")
          ? [
              ["/crm/market-reports", "Market reports", FileText],
              [
                "/operations/call-coordination",
                "Call coordination",
                MessageSquare,
              ],
              ["/operations/conferences", "Conferences", CalendarDays],
            ]
          : []),
      ],
    ]);
  if (capabilities.manage)
    groups.push([
      "Work management",
      [
        ["/employee-directory", "Employee directory", Users],
        ["/team-work", "Team work", Users],
        ["/assign-work", "Assign work", FilePlus2],
        ["/review-queue", "Review queue", ClipboardCheck],
        ["/work-requests", "Work requests", ClipboardList],
        ["/team-reports", "Team reports", FileText],
      ],
    ]);
  else if (capabilities.oversight)
    groups.push([
      "Operational oversight",
      [
        ["/my-actions", "My actions", ClipboardList],
        ["/team-work", "Team work", Users],
        ["/team-reports", "Team reports", FileText],
      ],
    ]);
  if (capabilities.manage || capabilities.oversight || user.roles?.some(role => (typeof role === "string" ? role : role.code) === "lead-manager"))
    groups.push(["CRM", [["/crm/overview", "Overview", LayoutDashboard], ["/crm", capabilities.manage || capabilities.oversight ? "All leads" : "My assigned leads", ContactRound], ...(user.roles?.some(role=>["general-manager","senior-manager","chairman","lead-manager"].includes(typeof role==="string"?role:role.code)) ? [["/crm/member-offices", "Member offices", Building2]] : [])]]);
  return (
    <WorkInboxProvider key={user.id}><TooltipProvider>
      <div
        className={`native-employee-layout ${collapsed ? "native-collapsed" : ""} ${mobile ? "native-mobile-open" : ""}`}
      >
        <aside
          className="native-employee-sidebar"
          aria-label="Employee sidebar"
        >
          <div className="native-sidebar-brand">
            <WorkspaceLink to="/" aria-label="Dashboard">
              <img src={collapsed ? compactLogo : logo} alt="CIRIL" />
            </WorkspaceLink>
            <button
              type="button"
              onClick={toggle}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
            >
              {collapsed ? (
                <PanelLeftOpen size={18} />
              ) : (
                <PanelLeftClose size={18} />
              )}
            </button>
          </div>
          <SidebarScroll className="native-navigation-scroll">
            <nav aria-label="Employee workspace">
              {(isManager ? managerGroups : groups).map(([title, entries], index) => (
                isManager && !collapsed && index >= 2 ? (
                  <details key={title} className="crm-navigation-group"
                    open={index < 4 || entries.some(([to]) => path === to || (to === "/crm" ? path.startsWith("/crm/leads/") : path.startsWith(to + "/")))}>
                    <summary><span>{title}</span><ChevronDown size={15} aria-hidden="true"/></summary>
                    <div>{entries.map(entry => <SidebarLink key={entry[0]} entry={entry} close={() => setMobile(false)}/>)}</div>
                  </details>
                ) : <section key={title}>
                  {!collapsed && <h2>{title}</h2>}
                  {title === "CRM" ? <CrmNavigation leadManager={leadManager} collapsed={collapsed} close={() => setMobile(false)}/> : entries.map((entry) => (
                    <SidebarLink
                      key={entry[0]}
                      entry={entry}
                      collapsed={collapsed}
                      close={() => setMobile(false)}
                    />
                  ))}
                </section>
              ))}
            </nav>
          </SidebarScroll>
          <div className="native-sidebar-footer">
            <SidebarLink
              entry={["/help", "Help & brand kit", HelpCircle]}
              collapsed={collapsed}
              close={() => setMobile(false)}
            />
            {!collapsed && <p>{user.name}</p>}
          </div>
        </aside>
        <div className="native-employee-canvas">
          <div className="native-employee-toolbar">
            <button
              type="button"
              className="native-mobile-toggle"
              aria-label="Toggle navigation"
              aria-expanded={mobile}
              onClick={() => setMobile((previous) => !previous)}
            >
              <Menu size={20} />
            </button>
            <WorkspaceHeader showBrand={false} />
          </div>
          {children}
        </div>
      </div>
    </TooltipProvider></WorkInboxProvider>
  );
}
