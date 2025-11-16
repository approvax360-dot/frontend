import { useCallback, useEffect, useState } from 'react';
import api from '../../services/api';

export interface FlagItem {
  id: string;
  name: string;
  color: string;
  order: number;
}

const defaultColor = '#808080';

const FlagManager = () => {
  const [flags, setFlags] = useState<FlagItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFlag, setEditingFlag] = useState<FlagItem | null>(null);
  const [formData, setFormData] = useState({ name: '', color: defaultColor, order: 0 });

  const fetchFlags = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/settings/flags');
      const ordered = response.data.sort((a: FlagItem, b: FlagItem) => a.order - b.order);
      setFlags(ordered);
      setError('');
    } catch (err) {
      console.error('Failed to fetch flags:', err);
      setError('Failed to load flags.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFlags();
  }, [fetchFlags]);

  const openModal = (flag: FlagItem | null = null) => {
    if (flag) {
      setEditingFlag(flag);
      setFormData({ name: flag.name, color: flag.color, order: flag.order });
    } else {
      setEditingFlag(null);
      setFormData({
        name: '',
        color: defaultColor,
        order: flags.length,
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingFlag(null);
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'order' ? parseInt(value) || 0 : value,
    }));
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      if (editingFlag) {
        await api.put(`/settings/flags/${editingFlag.id}`, formData);
      } else {
        await api.post('/settings/flags', formData);
      }
      await fetchFlags();
      closeModal();
    } catch (err) {
      console.error('Failed to save flag:', err);
      alert('Could not save flag.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this flag? Existing tasks may be affected.')) return;
    try {
      await api.delete(`/settings/flags/${id}`);
      await fetchFlags();
    } catch (err) {
      console.error('Failed to delete flag:', err);
      alert('Could not delete flag.');
    }
  };

  return (
    <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm">
      <div className="px-6 py-4 border-b border-slate-700 flex justify-between items-center">
        <div>
          <h2 className="text-xl font-semibold text-slate-100">Flags</h2>
          <p className="text-sm text-slate-400 mt-1">Configure priority and attention indicators.</p>
        </div>
        <button
          onClick={() => openModal()}
          className="bg-cyan-500 hover:bg-cyan-600 text-white px-4 py-2 rounded-md font-medium text-sm transition"
        >
          + Add Flag
        </button>
      </div>

      <div className="p-6">
        {loading && <p className="text-slate-400">Loading flags...</p>}
        {error && <p className="text-rose-400">{error}</p>}
        {!loading && !error && (
          <div className="space-y-3">
            {flags.map((flag) => (
              <div key={flag.id} className="flex items-center justify-between rounded-lg bg-slate-700/50 p-3">
                <div className="flex items-center gap-4">
                  <div className="h-6 w-1 rounded-full" style={{ backgroundColor: flag.color }} />
                  <div>
                    <p className="font-medium text-slate-100">{flag.name}</p>
                    <p className="text-xs text-slate-400">Order: {flag.order}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <button className="text-sm text-cyan-400 hover:text-cyan-300" onClick={() => openModal(flag)}>
                    Edit
                  </button>
                  <button className="text-sm text-rose-400 hover:text-rose-300" onClick={() => handleDelete(flag.id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
            {flags.length === 0 && <p className="text-slate-400">No flags defined yet.</p>}
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="bg-slate-800 rounded-lg shadow-xl p-6 w-full max-w-md border border-slate-700">
            <h3 className="text-lg font-semibold mb-4 text-slate-100">
              {editingFlag ? 'Edit Flag' : 'Add Flag'}
            </h3>
            <form onSubmit={handleSave}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300">Name</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm px-3 py-2 text-slate-100 focus:ring-cyan-500 focus:border-cyan-500"
                  />
                </div>
                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-slate-300">Color</label>
                    <input
                      type="color"
                      name="color"
                      value={formData.color}
                      onChange={handleInputChange}
                      className="mt-1 block w-full h-10 bg-slate-700 border border-slate-600 rounded-md shadow-sm p-1"
                    />
                  </div>
                  <div className="w-24">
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
                <button type="submit" className="px-4 py-2 bg-cyan-600 text-white rounded-md hover:bg-cyan-700">
                  {editingFlag ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FlagManager;


