import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';

interface SlaDrillDownModalProps {
  data: {
    type: 'open' | 'overdue' | 'approvals' | 'docs' | 'department' | 'resubmission' | 'unacknowledged-reminders' | 'tasks-not-touched';
    title: string;
    items: any[];
    departmentId?: string;
    metric?: 'open' | 'overdue' | 'pendingApprovals';
  };
  onClose: () => void;
}

const SlaDrillDownModal = ({ data, onClose }: SlaDrillDownModalProps) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'overview' | 'open' | 'overdue' | 'approvals'>('overview');
  const [loading, setLoading] = useState(false);
  const [tabData, setTabData] = useState<{
    open: any[];
    overdue: any[];
    approvals: any[];
  }>({
    open: [],
    overdue: [],
    approvals: [],
  });

  // Load department-specific data when modal opens
  useEffect(() => {
    if (data.type === 'department' && data.departmentId) {
      // If a specific metric was clicked, load that data immediately
      if (data.metric === 'open') {
        setActiveTab('open');
        loadDepartmentData('open');
      } else if (data.metric === 'overdue') {
        setActiveTab('overdue');
        loadDepartmentData('overdue');
      } else if (data.metric === 'pendingApprovals') {
        setActiveTab('approvals');
        loadDepartmentData('approvals');
      }
    }
  }, [data]);

  const loadDepartmentData = async (metric: 'open' | 'overdue' | 'approvals') => {
    if (!data.departmentId || tabData[metric].length > 0) return; // Already loaded

    setLoading(true);
    try {
      let response;
      if (metric === 'open') {
        response = await api.executive.getDepartmentOpenBeyondSla(data.departmentId);
      } else if (metric === 'overdue') {
        response = await api.executive.getDepartmentOverdue(data.departmentId);
      } else {
        response = await api.executive.getDepartmentPendingApprovals(data.departmentId);
      }
      
      setTabData(prev => ({
        ...prev,
        [metric]: response.data.items || [],
      }));
    } catch (error) {
      console.error(`Error loading department ${metric}:`, error);
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (tab: 'overview' | 'open' | 'overdue' | 'approvals') => {
    setActiveTab(tab);
    if (tab !== 'overview' && data.departmentId) {
      loadDepartmentData(tab);
    }
  };

  const handleRowClick = (item: any) => {
    if (item.taskId) {
      navigate(`/tasks/${item.taskId}`);
      onClose();
    } else if (item.id && (data.type === 'open' || data.type === 'overdue' || data.type === 'unacknowledged-reminders' || data.type === 'tasks-not-touched')) {
      navigate(`/tasks/${item.id}`);
      onClose();
    }
  };

  const renderItem = (item: any, index: number) => {
    switch (data.type) {
      case 'open':
        return (
          <tr 
            key={item.id} 
            onClick={() => handleRowClick(item)}
            className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 cursor-pointer transition-colors"
          >
            <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">
              {item.title}
              {item.openSubtaskCount && (
                <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                  ({item.openSubtaskCount} subtask{item.openSubtaskCount !== 1 ? 's' : ''} open beyond SLA)
                </span>
              )}
            </td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.department}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.currentOwner}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300">
                {item.openSince} days
              </span>
            </td>
          </tr>
        );
      case 'overdue':
        return (
          <tr 
            key={item.id} 
            onClick={() => handleRowClick(item)}
            className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 cursor-pointer transition-colors"
          >
            <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">
              {item.title}
              {item.overdueSubtaskCount && (
                <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                  ({item.overdueSubtaskCount} subtask{item.overdueSubtaskCount !== 1 ? 's' : ''} overdue)
                </span>
              )}
            </td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.assignedTo}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
              {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : 'No due date'}
            </td>
            <td className="px-6 py-4">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                  item.severity === 'critical'
                    ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                    : item.severity === 'high'
                    ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-100 dark:bg-slate-700/50 text-slate-700 dark:text-slate-300'
                }`}
              >
                {item.overdueBy} days
              </span>
            </td>
          </tr>
        );
      case 'approvals':
        if (data.items[0]?.approverName) {
          // Pending with whom format
          return (
            <tr key={item.approverId || index} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50/80 dark:hover:bg-slate-700/30">
              <td className="px-6 py-4 text-sm text-slate-900 dark:text-slate-100">{item.approverName}</td>
              <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.approverRole}</td>
              <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.pendingCount} items</td>
              <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.longestPending} days</td>
            </tr>
          );
        } else {
          // Task items format
          return (
            <tr 
              key={item.id || index} 
              onClick={() => handleRowClick(item)}
              className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 cursor-pointer transition-colors"
            >
              <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">{item.taskTitle || item.title}</td>
              <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.pendingWith || 'N/A'}</td>
              <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                {item.pendingSince
                  ? new Date(item.pendingSince).toLocaleDateString()
                  : 'N/A'}
              </td>
              <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300">
                  {item.daysPending || 0} days
                </span>
              </td>
            </tr>
          );
        }
      case 'docs':
        return (
          <tr key={item.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50/80 dark:hover:bg-slate-700/30">
            <td className="px-6 py-4 text-sm text-slate-900 dark:text-slate-100">{item.documentName}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.pendingWith}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
              {item.pendingSince
                ? new Date(item.pendingSince).toLocaleDateString()
                : 'N/A'}
            </td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.daysPending} days</td>
          </tr>
        );
      case 'resubmission':
        return (
          <tr 
            key={item.id || item.taskId} 
            onClick={() => handleRowClick(item)}
            className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 cursor-pointer transition-colors"
          >
            <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">{item.title}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.department || 'No Department'}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.assignedTo || 'Unassigned'}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300">
                {item.status || 'N/A'}
              </span>
            </td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400 max-w-xs truncate" title={item.rejectionReason || 'No reason provided'}>
              {item.rejectionReason || 'No reason provided'}
            </td>
          </tr>
        );
      case 'unacknowledged-reminders':
        return (
          <tr 
            key={item.id} 
            onClick={() => handleRowClick(item)}
            className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 cursor-pointer transition-colors"
          >
            <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">{item.title}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.department || 'No Department'}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.assignedTo || 'Unassigned'}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
              {item.reminderSentAt ? new Date(item.reminderSentAt).toLocaleDateString() : 'N/A'}
            </td>
            <td className="px-6 py-4">
              <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300">
                {item.daysSinceReminder || 0} days
              </span>
            </td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-700/50 text-slate-700 dark:text-slate-300">
                {item.reminderCount || 0} sent
              </span>
            </td>
          </tr>
        );
      case 'tasks-not-touched':
        return (
          <tr 
            key={item.id} 
            onClick={() => handleRowClick(item)}
            className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 cursor-pointer transition-colors"
          >
            <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">{item.title}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.department || 'No Department'}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.assignedTo || 'Unassigned'}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
              {item.lastTouchDate ? new Date(item.lastTouchDate).toLocaleDateString() : 'N/A'}
            </td>
            <td className="px-6 py-4">
              <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                item.daysSinceTouch >= 14
                  ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                  : item.daysSinceTouch >= 10
                  ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                  : 'bg-slate-100 dark:bg-slate-700/50 text-slate-700 dark:text-slate-300'
              }`}>
                {item.daysSinceTouch || 0} days
              </span>
            </td>
          </tr>
        );
      case 'department':
        // This will be handled by the tabbed view below
        return null;
      default:
        return null;
    }
  };

  const getColumns = () => {
    switch (data.type) {
      case 'open':
        return ['Task Name', 'Department', 'Current Owner', 'Open Since (days)'];
      case 'overdue':
        return ['Task', 'Assigned To', 'Due Date', 'Overdue By'];
      case 'approvals':
        if (data.items[0]?.approverName) {
          return ['Approver', 'Role', 'Pending Items', 'Longest Pending'];
        }
        return ['Task/Doc', 'Pending With', 'Since', 'SLA Breach'];
      case 'docs':
        return ['Document Name', 'Pending With', 'Pending Since', 'Days Pending'];
      case 'resubmission':
        return ['Task Name', 'Department', 'Assigned To', 'Status', 'Rejection Reason'];
      case 'unacknowledged-reminders':
        return ['Task Name', 'Department', 'Assigned To', 'Reminder Sent', 'Days Since', 'Count'];
      case 'tasks-not-touched':
        return ['Task Name', 'Department', 'Assigned To', 'Last Touch Date', 'Days Since'];
      default:
        return [];
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="border-b border-slate-200 dark:border-slate-700/50 bg-gradient-to-r from-slate-50/80 to-white/80 dark:from-slate-800/40 dark:to-slate-900/40 backdrop-blur-sm px-6 py-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{data.title}</h3>
            <button
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700/50 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="overflow-y-auto max-h-[calc(90vh-80px)]">
          {data.type === 'department' ? (
            <>
              {/* Tabs for Department View */}
              <div className="border-b border-slate-200 dark:border-slate-700/50">
                <div className="flex space-x-1 px-6">
                  {[
                    { id: 'overview', label: 'Overview' },
                    { id: 'open', label: `Open >2d (${data.items[0]?.openBeyondSla || 0})` },
                    { id: 'overdue', label: `Overdue >3d (${data.items[0]?.overdueBeyondSla || 0})` },
                    { id: 'approvals', label: `Pending Approvals (${data.items[0]?.pendingApprovals || 0})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => handleTabChange(tab.id as any)}
                      className={`px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
                        activeTab === tab.id
                          ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                          : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tab Content */}
              <div className="p-6">
                {activeTab === 'overview' && (
                  <div className="grid grid-cols-2 gap-6">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700/50 p-4 bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-900/20 dark:to-red-800/10">
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-2">Open Beyond SLA</p>
                      <p className="text-3xl font-bold text-red-600 dark:text-red-400">{data.items[0]?.openBeyondSla || 0}</p>
                      {data.items[0]?.openBeyondSlaPercent !== undefined && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{data.items[0].openBeyondSlaPercent}% of total tasks</p>
                      )}
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700/50 p-4 bg-gradient-to-br from-orange-50 to-orange-100/50 dark:from-orange-900/20 dark:to-orange-800/10">
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-2">Overdue Beyond SLA</p>
                      <p className="text-3xl font-bold text-orange-600 dark:text-orange-400">{data.items[0]?.overdueBeyondSla || 0}</p>
                      {data.items[0]?.overdueBeyondSlaPercent !== undefined && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{data.items[0].overdueBeyondSlaPercent}% of total tasks</p>
                      )}
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700/50 p-4 bg-gradient-to-br from-amber-50 to-amber-100/50 dark:from-amber-900/20 dark:to-amber-800/10">
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-2">Pending Approvals</p>
                      <p className="text-3xl font-bold text-amber-600 dark:text-amber-400">{data.items[0]?.pendingApprovals || 0}</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700/50 p-4 bg-gradient-to-br from-slate-50 to-slate-100/50 dark:from-slate-800/20 dark:to-slate-700/10">
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-2">Status</p>
                      <p className={`text-2xl font-bold ${
                        data.items[0]?.status === 'critical' ? 'text-red-600 dark:text-red-400' :
                        data.items[0]?.status === 'warning' ? 'text-amber-600 dark:text-amber-400' :
                        'text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {data.items[0]?.statusLabel || 'Good'}
                      </p>
                      {data.items[0]?.totalTasks !== undefined && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{data.items[0].totalTasks} total tasks</p>
                      )}
                    </div>
                  </div>
                )}

                {(activeTab === 'open' || activeTab === 'overdue' || activeTab === 'approvals') && (
                  <>
                    {loading ? (
                      <div className="flex items-center justify-center py-12">
                        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
                      </div>
                    ) : (
                      <table className="w-full">
                        <thead className="bg-slate-50/80 dark:bg-slate-800/40 backdrop-blur-sm border-b border-slate-200 dark:border-slate-700/50 sticky top-0">
                          <tr>
                            {activeTab === 'open' && ['Task Name', 'Department', 'Current Owner', 'Open Since (days)'].map((col) => (
                              <th key={col} className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                                {col}
                              </th>
                            ))}
                            {activeTab === 'overdue' && ['Task', 'Assigned To', 'Due Date', 'Overdue By'].map((col) => (
                              <th key={col} className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                                {col}
                              </th>
                            ))}
                            {activeTab === 'approvals' && ['Task', 'Pending With', 'Since', 'Days Pending'].map((col) => (
                              <th key={col} className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                          {tabData[activeTab].length === 0 ? (
                            <tr>
                              <td colSpan={4} className="px-6 py-12 text-center text-slate-500 dark:text-slate-400">
                                No items found
                              </td>
                            </tr>
                          ) : (
                            tabData[activeTab].map((item, index) => {
                              if (activeTab === 'open') {
                                return (
                                  <tr 
                                    key={item.id} 
                                    onClick={() => handleRowClick(item)}
                                    className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 cursor-pointer transition-colors"
                                  >
                                    <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">{item.title}</td>
                                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.department}</td>
                                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.currentOwner}</td>
                                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                                      <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300">
                                        {item.openSince} days
                                      </span>
                                    </td>
                                  </tr>
                                );
                              } else if (activeTab === 'overdue') {
                                return (
                                  <tr 
                                    key={item.id} 
                                    onClick={() => handleRowClick(item)}
                                    className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 cursor-pointer transition-colors"
                                  >
                                    <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">{item.title}</td>
                                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.assignedTo}</td>
                                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                                      {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : 'No due date'}
                                    </td>
                                    <td className="px-6 py-4">
                                      <span
                                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                                          item.severity === 'critical'
                                            ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                                            : item.severity === 'high'
                                            ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                                            : 'bg-slate-100 dark:bg-slate-700/50 text-slate-700 dark:text-slate-300'
                                        }`}
                                      >
                                        {item.overdueBy} days
                                      </span>
                                    </td>
                                  </tr>
                                );
                              } else {
                                return (
                                  <tr 
                                    key={item.id || index} 
                                    onClick={() => handleRowClick(item)}
                                    className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 cursor-pointer transition-colors"
                                  >
                                    <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">{item.taskTitle || item.title}</td>
                                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.pendingWith || 'N/A'}</td>
                                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                                      {item.pendingSince
                                        ? new Date(item.pendingSince).toLocaleDateString()
                                        : 'N/A'}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                                      <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300">
                                        {item.daysPending || 0} days
                                      </span>
                                    </td>
                                  </tr>
                                );
                              }
                            })
                          )}
                        </tbody>
                      </table>
                    )}
                  </>
                )}
              </div>
            </>
          ) : (
            <table className="w-full">
              <thead className="bg-slate-50/80 dark:bg-slate-800/40 backdrop-blur-sm border-b border-slate-200 dark:border-slate-700/50 sticky top-0">
                <tr>
                  {getColumns().map((col) => (
                    <th key={col} className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {data.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={getColumns().length}
                      className="px-6 py-12 text-center text-slate-500 dark:text-slate-400"
                    >
                      No items found
                    </td>
                  </tr>
                ) : (
                  data.items.map((item, index) => renderItem(item, index))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default SlaDrillDownModal;

