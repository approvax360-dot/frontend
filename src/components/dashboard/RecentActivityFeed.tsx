import React from 'react';
import { Link } from 'react-router-dom';
import { format, formatDistanceToNow } from 'date-fns';

interface Task {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  creator?: { name: string };
  assignee?: { name: string };
}

interface Approval {
  id: string;
  status: string;
  actionAt?: string | null;
  task?: {
    id: string;
    title: string;
  };
  approver?: { name: string };
}

interface Comment {
  id: string;
  content: string;
  createdAt: string;
  user?: { name: string };
  task?: {
    id: string;
    title: string;
  };
}

interface RecentActivityFeedProps {
  tasks: Task[];
  approvals: Approval[];
  comments: Comment[];
}

const RecentActivityFeed: React.FC<RecentActivityFeedProps> = ({
  tasks,
  approvals,
  comments,
}) => {
  // Combine and sort all activities by date
  const activities = [
    ...tasks.map((task) => ({
      type: 'task' as const,
      id: task.id,
      title: task.title,
      description: `Created by ${task.creator?.name || 'Unknown'}`,
      time: task.createdAt,
      link: `/tasks/${task.id}`,
      icon: (
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
      ),
      color: 'text-blue-400 bg-blue-500/20',
    })),
    ...approvals.map((approval) => ({
      type: 'approval' as const,
      id: approval.id,
      title: approval.task?.title || 'Untitled Task',
      description: `${approval.status === 'approved' ? 'Approved' : 'Rejected'} by ${
        approval.approver?.name || 'Unknown'
      }`,
      time: approval.actionAt || approval.id,
      link: `/tasks/${approval.task?.id}`,
      icon: (
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      ),
      color:
        approval.status === 'approved'
          ? 'text-emerald-400 bg-emerald-500/20'
          : 'text-red-400 bg-red-500/20',
    })),
    ...comments.map((comment) => ({
      type: 'comment' as const,
      id: comment.id,
      title: comment.task?.title || 'Untitled Task',
      description: `Comment by ${comment.user?.name || 'Unknown'}: ${comment.content.substring(0, 50)}${comment.content.length > 50 ? '...' : ''}`,
      time: comment.createdAt,
      link: `/tasks/${comment.task?.id}`,
      icon: (
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
          />
        </svg>
      ),
      color: 'text-indigo-400 bg-indigo-500/20',
    })),
  ]
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 10);

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/50 backdrop-blur-sm">
      <div className="border-b border-slate-700 px-6 py-4">
        <h3 className="text-lg font-semibold text-slate-100">Recent Activity</h3>
        <p className="mt-1 text-sm text-slate-400">Latest updates across tasks, approvals, and comments</p>
      </div>

      <div className="divide-y divide-slate-700">
        {activities.length > 0 ? (
          activities.map((activity) => (
            <Link
              key={activity.id}
              to={activity.link}
              className="block px-6 py-4 transition-colors hover:bg-slate-800/70"
            >
              <div className="flex items-start gap-4">
                <div className={`rounded-lg p-2 ${activity.color} flex-shrink-0`}>
                  {activity.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-slate-100 truncate">{activity.title}</h4>
                  <p className="mt-1 text-sm text-slate-400 line-clamp-2">
                    {activity.description}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDistanceToNow(new Date(activity.time), { addSuffix: true })}
                  </p>
                </div>
              </div>
            </Link>
          ))
        ) : (
          <div className="px-6 py-12 text-center">
            <svg
              className="mx-auto h-12 w-12 text-slate-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="mt-2 text-sm text-slate-400">No recent activity</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default RecentActivityFeed;


