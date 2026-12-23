import React, { useState, useEffect } from 'react';
import subtaskAPI, { Subtask, SubtaskDependency } from '../../services/subtaskApi';
import { useToast } from '../../hooks/useToast';
import DependencyGraphView from './DependencyGraphView';
import DependencyGanttView from './DependencyGanttView';
import { useNavigate } from 'react-router-dom';
import { confirmDelete } from '../Common/confirmDelete';

interface DependencyManagerProps {
  subtask: Subtask;
  availableSubtasks: Subtask[];
  onUpdate: () => void;
  readOnly?: boolean;
}

const DependencyManager: React.FC<DependencyManagerProps> = ({
  subtask,
  availableSubtasks,
  onUpdate,
  readOnly = false
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedSubtaskId, setSelectedSubtaskId] = useState('');
  const [dependencyType, setDependencyType] = useState<'finish_to_start' | 'start_to_start'>('finish_to_start');
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'graph' | 'gantt'>('list');
  const [allSubtasksForGraph, setAllSubtasksForGraph] = useState<Subtask[]>([]);
  const [allDependenciesForGraph, setAllDependenciesForGraph] = useState<SubtaskDependency[]>([]);
  const [loadingGraphData, setLoadingGraphData] = useState(false);
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Fetch all subtasks and dependencies for graph view
  useEffect(() => {
    const fetchGraphData = async () => {
      if (viewMode === 'graph' && subtask.parentTaskId) {
        try {
          setLoadingGraphData(true);
          // Fetch all subtasks for the parent task
          const subtasksResponse = await subtaskAPI.getByParent(subtask.parentTaskId);
          const allSubtasks = subtasksResponse.data || [];
          
          // Collect all dependencies from all subtasks
          const allDeps: SubtaskDependency[] = [];
          for (const st of allSubtasks) {
            if (st.blockedBy) {
              allDeps.push(...st.blockedBy);
            }
            if (st.blocking) {
              allDeps.push(...st.blocking);
            }
          }
          
          // Remove duplicates based on dependency ID
          const uniqueDeps = Array.from(
            new Map(allDeps.map(dep => [dep.id, dep])).values()
          );
          
          setAllSubtasksForGraph(allSubtasks);
          setAllDependenciesForGraph(uniqueDeps);
        } catch (error: any) {
          console.error('Failed to fetch graph data:', error);
          // Fallback to available subtasks
          setAllSubtasksForGraph([subtask, ...availableSubtasks.filter(s => s.id !== subtask.id)]);
          const allDeps = [...(subtask.blockedBy || []), ...(subtask.blocking || [])];
          setAllDependenciesForGraph(allDeps);
        } finally {
          setLoadingGraphData(false);
        }
      }
    };

    fetchGraphData();
  }, [viewMode, subtask.parentTaskId, subtask.id, availableSubtasks.length]);

  const handleAddDependency = async () => {
    if (!selectedSubtaskId) {
      showToast('Please select a subtask', 'error');
      return;
    }
    
    try {
      setLoading(true);
      const response = await subtaskAPI.addDependency(subtask.id, {
        dependsOnId: selectedSubtaskId,
        type: dependencyType
      });
      
      if (response.data.warning) {
        showToast(response.data.warning, 'warning');
      } else {
        showToast('Dependency added successfully', 'success');
      }
      
      setShowAddForm(false);
      setSelectedSubtaskId('');
      setDependencyType('finish_to_start');
      onUpdate();
    } catch (error: any) {
      console.error('Failed to add dependency:', error);
      showToast(error.response?.data?.error || 'Failed to add dependency', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveDependency = async (dependencyId: string) => {
    if (!(await confirmDelete({ title: 'Remove dependency', mode: 'hold', actionLabel: 'Remove' }))) return;
    
    try {
      await subtaskAPI.removeDependency(subtask.id, dependencyId);
      showToast('Dependency removed', 'success');
      onUpdate();
    } catch (error: any) {
      console.error('Failed to remove dependency:', error);
      showToast(error.response?.data?.error || 'Failed to remove dependency', 'error');
    }
  };

  // Filter out current subtask and already-dependent subtasks
  const availableForDependency = availableSubtasks.filter(
    s => s.id !== subtask.id && 
         !subtask.blockedBy?.some(d => d.dependsOnId === s.id)
  );

  // Use fetched graph data or fallback to current subtask data
  const graphSubtasks = allSubtasksForGraph.length > 0 
    ? allSubtasksForGraph 
    : [subtask, ...availableSubtasks.filter(s => s.id !== subtask.id)];
  
  const graphDependencies = allDependenciesForGraph.length > 0
    ? allDependenciesForGraph
    : [...(subtask.blockedBy || []), ...(subtask.blocking || [])];

  const handleNodeClick = (subtaskId: string) => {
    if (subtaskId !== subtask.id) {
      navigate(`/subtasks/${subtaskId}`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-gray-900 dark:text-gray-100">🔗 Dependencies</h3>
        {availableSubtasks.length > 0 && (
          <div className="flex gap-2">
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 text-xs rounded-lg transition ${
                viewMode === 'list'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
              }`}
            >
              List
            </button>
            <button
              onClick={() => setViewMode('graph')}
              className={`px-3 py-1.5 text-xs rounded-lg transition ${
                viewMode === 'graph'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
              }`}
            >
              Graph
            </button>
            <button
              onClick={() => setViewMode('gantt')}
              className={`px-3 py-1.5 text-xs rounded-lg transition ${
                viewMode === 'gantt'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
              }`}
            >
              Gantt
            </button>
          </div>
        )}
      </div>

      {viewMode === 'graph' && subtask.parentTaskId && (
        <div className="mb-4">
          {loadingGraphData ? (
            <div className="flex items-center justify-center h-[500px] bg-slate-50 dark:bg-slate-800 rounded-lg">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto mb-2"></div>
                <p className="text-sm text-slate-600 dark:text-slate-400">Loading dependency graph...</p>
              </div>
            </div>
          ) : (
            <DependencyGraphView
              subtasks={graphSubtasks}
              dependencies={graphDependencies}
              parentTaskId={subtask.parentTaskId}
              selectedSubtaskId={subtask.id}
              onNodeClick={handleNodeClick}
              width={800}
              height={500}
            />
          )}
        </div>
      )}

      {viewMode === 'gantt' && subtask.parentTaskId && (
        <div className="mb-4">
          {loadingGraphData ? (
            <div className="flex items-center justify-center h-[600px] bg-slate-50 dark:bg-slate-800 rounded-lg">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto mb-2"></div>
                <p className="text-sm text-slate-600 dark:text-slate-400">Loading Gantt chart...</p>
              </div>
            </div>
          ) : (
            <DependencyGanttView
              subtasks={graphSubtasks}
              dependencies={graphDependencies}
              parentTaskId={subtask.parentTaskId}
              selectedSubtaskId={subtask.id}
              onNodeClick={handleNodeClick}
              width={1000}
              height={600}
            />
          )}
        </div>
      )}

      {viewMode === 'list' && (
        <>
          {/* Current Dependencies */}
      {subtask.blockedBy && subtask.blockedBy.length > 0 ? (
        <div className="space-y-3">
          {/* Finish-to-Start Dependencies */}
          {subtask.blockedBy.filter(d => d.type === 'finish_to_start').length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                ⏸️ Finish-to-Start (Must Complete First):
              </h4>
              <div className="space-y-2">
                {subtask.blockedBy.filter(d => d.type === 'finish_to_start').map((dep) => (
                  <div 
                    key={dep.id}
                    className={`p-3 rounded-lg border ${
                      dep.dependsOn?.status === 'completed'
                        ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800'
                        : 'bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-800'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">
                            {dep.dependsOn?.status === 'completed' ? '✅' : '⏳'}
                          </span>
                          <span className="font-medium text-gray-900 dark:text-gray-100">
                            {dep.dependsOn?.title}
                          </span>
                        </div>
                        <div className="text-sm text-gray-600 dark:text-gray-400">
                          Status: <span className="font-medium capitalize">{dep.dependsOn?.status?.replace('_', ' ')}</span>
                          {dep.dependsOn?.assignee && (
                            <> • Assignee: {dep.dependsOn.assignee.name}</>
                          )}
                        </div>
                      </div>
                      {!readOnly && (
                        <button
                          onClick={() => handleRemoveDependency(dep.id)}
                          className="text-red-600 hover:text-red-700 dark:text-red-400 ml-2"
                          title="Remove dependency"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Start-to-Start Dependencies */}
          {subtask.blockedBy.filter(d => d.type === 'start_to_start').length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                ▶️ Start-to-Start (Can Work in Parallel):
              </h4>
              <div className="space-y-2">
                {subtask.blockedBy.filter(d => d.type === 'start_to_start').map((dep) => (
                  <div 
                    key={dep.id}
                    className={`p-3 rounded-lg border ${
                      dep.dependsOn?.status !== 'pending'
                        ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800'
                        : 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">
                            {dep.dependsOn?.status !== 'pending' ? '✅' : '⏳'}
                          </span>
                          <span className="font-medium text-gray-900 dark:text-gray-100">
                            {dep.dependsOn?.title}
                          </span>
                        </div>
                        <div className="text-sm text-gray-600 dark:text-gray-400">
                          Status: <span className="font-medium capitalize">{dep.dependsOn?.status?.replace('_', ' ')}</span>
                          {dep.dependsOn?.assignee && (
                            <> • Assignee: {dep.dependsOn.assignee.name}</>
                          )}
                        </div>
                      </div>
                      {!readOnly && (
                        <button
                          onClick={() => handleRemoveDependency(dep.id)}
                          className="text-red-600 hover:text-red-700 dark:text-red-400 ml-2"
                          title="Remove dependency"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="text-gray-500 dark:text-gray-400 text-sm py-4 text-center">
          No dependencies set
        </p>
      )}

      {/* Blocking Other Subtasks */}
      {subtask.blocking && subtask.blocking.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            🔄 This Subtask Blocks:
          </h4>
          <div className="space-y-2">
            {subtask.blocking.map((dep) => (
              <div key={dep.id} className="p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-900 dark:text-gray-100">
                    {dep.subtask?.title}
                  </span>
                  {dep.subtask?.assignee && (
                    <span className="text-sm text-gray-600 dark:text-gray-400">
                      Assignee: {dep.subtask.assignee.name}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Dependency Button/Form */}
      {!readOnly && availableForDependency.length > 0 && (
        <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
          {!showAddForm ? (
            <button
              onClick={() => setShowAddForm(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Dependency
            </button>
          ) : (
            <div className="border border-gray-300 dark:border-gray-600 rounded-lg p-4 space-y-4 bg-gray-50 dark:bg-gray-800/50">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  This subtask depends on: <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedSubtaskId}
                  onChange={(e) => setSelectedSubtaskId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
                >
                  <option value="">Select a subtask...</option>
                  {availableForDependency.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.status}) {s.assignee ? `- ${s.assignee.name}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Dependency Type: <span className="text-red-500">*</span>
                </label>
                <div className="space-y-3">
                  <label className="flex items-start gap-3 p-3 border border-gray-200 dark:border-gray-600 rounded-lg cursor-pointer hover:bg-white dark:hover:bg-gray-700/50 transition-colors">
                    <input
                      type="radio"
                      value="finish_to_start"
                      checked={dependencyType === 'finish_to_start'}
                      onChange={(e) => setDependencyType(e.target.value as any)}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-gray-900 dark:text-gray-100">
                        ⏸️ Finish-to-Start (FS)
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        This subtask can only start after the selected subtask is <strong>completed</strong>.
                        Use for sequential work where completion is required.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 border border-gray-200 dark:border-gray-600 rounded-lg cursor-pointer hover:bg-white dark:hover:bg-gray-700/50 transition-colors">
                    <input
                      type="radio"
                      value="start_to_start"
                      checked={dependencyType === 'start_to_start'}
                      onChange={(e) => setDependencyType(e.target.value as any)}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-gray-900 dark:text-gray-100">
                        ▶️ Start-to-Start (SS)
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        This subtask can start as soon as the selected subtask <strong>starts</strong>.
                        Use for parallel work that can happen simultaneously.
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  onClick={handleAddDependency}
                  disabled={!selectedSubtaskId || loading}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {loading && (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  )}
                  {loading ? 'Adding...' : 'Add Dependency'}
                </button>
                <button
                  onClick={() => {
                    setShowAddForm(false);
                    setSelectedSubtaskId('');
                    setDependencyType('finish_to_start');
                  }}
                  className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
                  disabled={loading}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

          {!readOnly && availableForDependency.length === 0 && (
            <p className="text-sm text-gray-500 dark:text-gray-400 italic">
              No other subtasks available to add as dependencies
            </p>
          )}
        </>
      )}
    </div>
  );
};

export default DependencyManager;






