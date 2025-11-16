import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';

// Define types for Status and Flag
interface Status {
  id: string;
  name: string;
  color: string;
  order: number;
}

interface Flag {
  id: string;
  name: string;
  color: string;
  order: number;
}

type SettingsItem = Status | Flag;

const SettingsManager: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'statuses' | 'flags'>('statuses');
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [flags, setFlags] = useState<Flag[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SettingsItem | null>(null);
  const [formData, setFormData] = useState({ name: '', color: '#808080', order: 0 });

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statusesRes, flagsRes] = await Promise.all([
        api.get('/settings/statuses'),
        api.get('/settings/flags'),
      ]);
      setStatuses(statusesRes.data.sort((a: Status, b: Status) => a.order - b.order));
      setFlags(flagsRes.data.sort((a: Flag, b: Flag) => a.order - b.order));
    } catch (err) {
      console.error('Failed to fetch settings:', err);
      setError('Failed to load settings. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openModal = (item: SettingsItem | null = null) => {
    if (item) {
      setEditingItem(item);
      setFormData({ name: item.name, color: item.color, order: item.order });
    } else {
      setEditingItem(null);
      const nextOrder = activeTab === 'statuses' ? statuses.length : flags.length;
      setFormData({ name: '', color: '#808080', order: nextOrder });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: name === 'order' ? parseInt(value) || 0 : value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const endpoint = activeTab;
    try {
      if (editingItem) {
        await api.put(`/settings/${endpoint}/${editingItem.id}`, formData);
      } else {
        await api.post(`/settings/${endpoint}`, formData);
      }
      await fetchData();
      closeModal();
    } catch (err) {
      console.error(`Failed to save ${activeTab}:`, err);
      alert(`Error: Could not save ${activeTab}.`);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this item? This might affect existing tasks.')) return;
    const endpoint = activeTab;
    try {
      await api.delete(`/settings/${endpoint}/${id}`);
      await fetchData();
    } catch (err) {
      console.error(`Failed to delete ${activeTab}:`, err);
      alert(`Error: Could not delete ${activeTab}.`);
    }
  };

  const renderList = (items: SettingsItem[]) => (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.id} className="flex items-center justify-between rounded-lg bg-slate-700/50 p-3">
          <div className="flex items-center gap-4">
            <div className="h-6 w-1 rounded-full" style={{ backgroundColor: item.color }} />
            <div>
              <p className="font-medium text-slate-100">{item.name}</p>
              <p className="text-xs text-slate-400">Order: {item.order}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => openModal(item)} className="text-sm text-cyan-400 hover:text-cyan-300">Edit</button>
            <button onClick={() => handleDelete(item.id)} className="text-sm text-rose-400 hover:text-rose-300">Delete</button>
          </div>
        </div>
      ))}
      {items.length === 0 && <p className="text-slate-400 text-sm">No {activeTab} found.</p>}
    </div>
  );

  return (
    <>
      <div className="mt-8 bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm">
        <div className="px-6 py-4 border-b border-slate-700 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-semibold text-slate-100">System Settings</h2>
            <p className="text-sm text-slate-400 mt-1">Manage task statuses and flags across the application.</p>
          </div>
          <button onClick={() => openModal()} className="bg-cyan-500 hover:bg-cyan-600 text-white px-4 py-2 rounded-md font-medium text-sm transition">
            + Add New {activeTab === 'statuses' ? 'Status' : 'Flag'}
          </button>
        </div>

        <div>
          <div className="border-b border-slate-700">
            <nav className="-mb-px flex space-x-6 px-6" aria-label="Tabs">
              <button
                onClick={() => setActiveTab('statuses')}
                className={`${
                  activeTab === 'statuses'
                    ? 'border-cyan-400 text-cyan-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-500'
                } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition`}
              >
                Statuses
              </button>
              <button
                onClick={() => setActiveTab('flags')}
                className={`${
                  activeTab === 'flags'
                    ? 'border-cyan-400 text-cyan-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-500'
                } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition`}
              >
                Flags
              </button>
            </nav>
          </div>

          <div className="p-6">
            {loading && <p className="text-slate-400">Loading settings...</p>}
            {error && <p className="text-rose-400">{error}</p>}
            
            {!loading && !error && (
              activeTab === 'statuses' ? renderList(statuses) : renderList(flags)
            )}
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="bg-slate-800 rounded-lg shadow-xl p-6 w-full max-w-md border border-slate-700">
            <h3 className="text-lg font-semibold mb-4 text-slate-100">
              {editingItem ? 'Edit' : 'Add'} {activeTab === 'statuses' ? 'Status' : 'Flag'}
            </h3>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300">Name</label>
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleInputChange}
                    className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm px-3 py-2 text-slate-100 focus:ring-cyan-500 focus:border-cyan-500"
                  />
                </div>
                <div className="flex gap-4">
                  <div className='flex-1'>
                    <label className="block text-sm font-medium text-slate-300">Color</label>
                    <input
                      type="color"
                      name="color"
                      value={formData.color}
                      onChange={handleInputChange}
                      className="mt-1 block w-full h-10 bg-slate-700 border border-slate-600 rounded-md shadow-sm p-1"
                    />
                  </div>
                  <div className='w-24'>
                    <label className="block text-sm font-medium text-slate-300">Order</label>
                    <input
                      type="number"
                      name="order"
                      value={formData.order}
                      onChange={handleInputChange}
                      className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm px-3 py-2 text-slate-100 focus:ring-cyan-500 focus:border-cyan-500"
                    />
                  </div>
                </div>
              </div>
              <div className="mt-6 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 border border-slate-600 rounded-md text-slate-300 hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-cyan-600 text-white rounded-md hover:bg-cyan-700"
                >
                  {editingItem ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default SettingsManager;
