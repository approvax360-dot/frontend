import React, { useState, useEffect, useCallback } from 'react';
import { format } from 'date-fns';
import api from '../services/api';
import ModernCalendar from '../components/shared/ModernCalendar';

interface PersonalTask {
  id: string;
  title: string;
  completed: boolean;
  dueDate: string | null;
}

const MyTasksPage: React.FC = () => {
  const [tasks, setTasks] = useState<PersonalTask[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/personal-tasks');
      setTasks(response.data);
    } catch (error: any) {
      console.error('Failed to fetch personal tasks', error);
      const errorMessage = error.response?.data?.error || error.message || 'Could not load your tasks.';
      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    try {
      const response = await api.post('/personal-tasks', { title: newTaskTitle.trim() });
      setTasks(prev => [response.data, ...prev]);
      setNewTaskTitle('');
    } catch (error: any) {
      console.error('Failed to create task:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to create task.';
      alert(errorMessage);
    }
  };

  const toggleComplete = async (task: PersonalTask) => {
    try {
      const updatedTask = { ...task, completed: !task.completed };
      await api.put(`/personal-tasks/${task.id}`, { completed: updatedTask.completed });
      setTasks(prev => prev.map(t => t.id === task.id ? updatedTask : t));
    } catch (error: any) {
      console.error('Failed to update task:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to update task.';
      alert(errorMessage);
    }
  };
  
  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      await api.delete(`/personal-tasks/${id}`);
      setTasks(prev => prev.filter(t => t.id !== id));
    } catch (error: any) {
      console.error('Failed to delete task:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to delete task.';
      alert(errorMessage);
    }
  }

  const upcomingTasks = tasks.filter(t => !t.completed);
  const completedTasks = tasks.filter(t => t.completed);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-slate-100">My Tasks</h1>
          <p className="mt-2 text-slate-400">Your personal to-do list, reminders, and notes.</p>
        </header>

        {/* Add Task Form */}
        <form onSubmit={handleCreateTask} className="mb-8">
          <div className="relative">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add a new task, reminder, or meeting..."
              className="w-full bg-slate-800 border-2 border-slate-700 rounded-xl py-3 pl-4 pr-24 text-slate-100 focus:ring-cyan-500 focus:border-cyan-500"
            />
            <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 bg-cyan-500 hover:bg-cyan-600 text-white px-4 py-2 rounded-lg font-medium text-sm transition">
              Add Task
            </button>
          </div>
        </form>

        {/* Task Lists */}
        <div className="space-y-10">
          {/* Upcoming Tasks */}
          <div>
            <h2 className="text-lg font-semibold text-slate-300 mb-4">Upcoming</h2>
            {loading ? <p>Loading...</p> : upcomingTasks.length > 0 ? (
              <ul className="space-y-3">
                {upcomingTasks.map(task => (
                  <li key={task.id} className="flex items-center justify-between bg-slate-800/60 p-4 rounded-xl border border-slate-700">
                    <div className="flex items-center gap-4">
                      <input type="checkbox" checked={task.completed} onChange={() => toggleComplete(task)} className="h-5 w-5 rounded-md border-slate-600 bg-slate-700 text-cyan-500 focus:ring-cyan-500" />
                      <span className="font-medium">{task.title}</span>
                    </div>
                    <button onClick={() => handleDelete(task.id)} className="text-rose-400 hover:text-rose-300">Delete</button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-slate-500">All caught up!</p>}
          </div>

          {/* Completed Tasks */}
          {completedTasks.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-slate-300 mb-4">Completed</h2>
              <ul className="space-y-3">
                {completedTasks.map(task => (
                  <li key={task.id} className="flex items-center justify-between bg-slate-800/60 p-4 rounded-xl border border-slate-700 opacity-60">
                    <div className="flex items-center gap-4">
                    <input type="checkbox" checked={task.completed} onChange={() => toggleComplete(task)} className="h-5 w-5 rounded-md border-slate-600 bg-slate-700 text-cyan-500 focus:ring-cyan-500" />
                      <span className="font-medium line-through text-slate-400">{task.title}</span>
                    </div>
                    <button onClick={() => handleDelete(task.id)} className="text-rose-400 hover:text-rose-300">Delete</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MyTasksPage;
