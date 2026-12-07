import {
  CalendarDays,
  Paperclip,
  ArrowRight,
} from "lucide-react";
import { Progress } from "../../shared/work-ui/progress.jsx";
import { StatusBadge } from "../creative-associate/workspace/WorkspaceUI.jsx";
import { reportingState } from "./workflow.js";
import { format } from "./presentation.js";
import {
  isInReview,
  reviewLabel,
} from "../creative-associate/workspace/role-policy.js";
import { useRolePolicy } from "../creative-associate/workspace/RoleContext.jsx";
import { assignedTime } from "./task-order.js";
import { cn } from "../../shared/work-ui/utils.js";
export default function TaskCard({ task, now, onOpen }) {
  const policy = useRolePolicy(),
    overdue = reportingState(task, now) === "Overdue";
  const context = task.sourcePath ? task.brief :
    task.status === "Changes requested"
      ? task.returnNote
      : task.status === "Blocked"
        ? task.blocker?.open === false
          ? "The missing input is ready. You can resume work."
          : task.blocker?.reason
        : isInReview(task)
          ? `${reviewLabel(task, policy)} is ${task.reviewOpened ? "reviewing your submission." : "next to review your submission."}`
          : task.brief;
  const action = task.sourcePath ? "Open task" :
    task.status === "Assigned"
      ? "View brief"
      : task.status === "Changes requested"
        ? "Review feedback"
        : task.status === "Blocked"
          ? task.blocker?.open === false
            ? "Resume work"
            : "View blocker"
          : isInReview(task)
            ? "View submission"
            : task.status === "Completed"
              ? "View final work"
              : "Continue work";
  return (
    <button
      className={cn("task-card", overdue && "task-card-overdue")}
      onClick={() => onOpen(task.id)}
      aria-label={`${task.title}, ${action}`}
    >
      <span className="task-card-top">
        <span className="task-card-id">{task.sourceKind||task.id}</span>
        <span className="task-card-state"><StatusBadge task={task} /></span>
      </span>
      <strong className="task-card-title">{task.title}</strong>
      <span className="task-card-context">{context}</span>
      <span className="employee-task-details">
        <span><CalendarDays size={14} aria-hidden="true" /><span className="employee-task-label">Assigned</span><span>{assignedTime(task) > 0 ? format(new Date(assignedTime(task)).toISOString()) : "Not recorded"}</span></span>
        <span><CalendarDays size={14} aria-hidden="true" /><span className="employee-task-label">Deadline</span><span className={cn(overdue && "overdue-text")}>{(task.due?(task.sourcePath&&task.due.length===10?new Date(task.due+"T12:00:00").toLocaleDateString("en-IN",{dateStyle:"medium"}):format(task.due)):"Not set")}{overdue && " ? Overdue"}</span></span>
        <span><span className="employee-task-label">Priority</span><span>{task.priority || "Normal"}</span></span>
        <span><span className="employee-task-label">Category</span><span>{task.category || "General work"}</span></span>
      </span>
      {!task.sourcePath&&<span className="task-card-progress">
        <span>
          Work progress<strong>{task.progress || 0}%</strong>
        </span>
        <Progress
          value={task.progress || 0}
          aria-label={`${task.title} progress`}
        />
      </span>}
      <span className={cn("task-card-bottom",task.sourcePath&&"task-card-bottom-linked")}>
        <span>{task.sourcePath ? task.sourceStatus : task.rating ? `Rating ${task.rating.score}/5` : <><Paperclip size={13} /> {task.versions.length} versions</>}</span>
        <strong>
          {action}
          <ArrowRight size={14} />
        </strong>
      </span>
    </button>
  );
}
