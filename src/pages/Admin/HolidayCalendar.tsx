import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import { format, parseISO } from 'date-fns';
import * as ExcelJS from 'exceljs';
import { confirmDelete } from '../../components/Common/confirmDelete';

interface BankHoliday {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  isRecurring: boolean;
}

const HolidayCalendar = () => {
  const { user } = useAuth();
  const [holidays, setHolidays] = useState<BankHoliday[]>([]);
  const [loading, setLoading] = useState(true);
  const [saturdayWorking, setSaturdayWorking] = useState<'none' | 'all' | 'alternate' | '2nd_4th'>('none');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newHoliday, setNewHoliday] = useState({ name: '', date: '', isRecurring: false });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchHolidays();
    fetchSaturdayConfig();
  }, []);

  const fetchHolidays = async () => {
    try {
      setLoading(true);
      const res = await api.get('/bank-holidays');
      setHolidays(res.data);
    } catch (error) {
      console.error('Failed to fetch holidays:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSaturdayConfig = async () => {
    try {
      const res = await api.get('/bank-holidays/saturday-config');
      setSaturdayWorking(res.data.saturdayWorking || 'none');
    } catch (error) {
      console.error('Failed to fetch Saturday config:', error);
    }
  };

  const handleAddHoliday = async () => {
    if (!newHoliday.name || !newHoliday.date) {
      alert('Please fill in all required fields');
      return;
    }

    try {
      setSaving(true);
      await api.post('/bank-holidays', newHoliday);
      setShowAddModal(false);
      setNewHoliday({ name: '', date: '', isRecurring: false });
      fetchHolidays();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to add holiday');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHoliday = async (id: string) => {
    if (!(await confirmDelete({ title: 'Delete holiday', mode: 'hold' }))) return;

    try {
      await api.delete(`/bank-holidays/${id}`);
      fetchHolidays();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to delete holiday');
    }
  };

  const handleUpdateSaturdayConfig = async (value: 'none' | 'all' | 'alternate' | '2nd_4th') => {
    try {
      setSaving(true);
      await api.put('/bank-holidays/saturday-config', { saturdayWorking: value });
      setSaturdayWorking(value);
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to update configuration');
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const data = await file.arrayBuffer();
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(data);
      
      const worksheet = workbook.worksheets[0];
      if (!worksheet) {
        alert('No worksheets found in the file.');
        return;
      }

      // Get header row to find column indices
      const headerRow = worksheet.getRow(1);
      const headers: { [key: string]: number } = {};
      headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
        const headerValue = String(cell.value || '').toLowerCase();
        if (headerValue.includes('holiday') && headerValue.includes('name')) {
          headers.name = colNumber;
        } else if (headerValue.includes('name') && !headers.name) {
          headers.name = colNumber;
        } else if (headerValue.includes('date')) {
          headers.date = colNumber;
        } else if (headerValue.includes('recurring')) {
          headers.recurring = colNumber;
        }
      });

      // If no headers found, try default positions
      if (!headers.name) headers.name = 1;
      if (!headers.date) headers.date = 2;
      if (!headers.recurring) headers.recurring = 3;

      const holidays: Array<{ name: string; date: string; isRecurring: boolean }> = [];

      // Process rows starting from row 2 (skip header)
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // Skip header row

        const name = String(row.getCell(headers.name).value || '').trim();
        const dateCell = row.getCell(headers.date);
        const recurringCell = row.getCell(headers.recurring);

        if (!name) return; // Skip empty rows

        // Parse date - ExcelJS handles dates as Date objects or Excel date numbers
        let date = '';
        const dateValue = dateCell.value;
        
        if (dateValue instanceof Date) {
          date = format(dateValue, 'yyyy-MM-dd');
        } else if (typeof dateValue === 'number') {
          // Excel date serial number (days since 1900-01-01)
          const excelEpoch = new Date(1899, 11, 30); // Excel epoch (Dec 30, 1899)
          const excelDate = new Date(excelEpoch.getTime() + dateValue * 24 * 60 * 60 * 1000);
          date = format(excelDate, 'yyyy-MM-dd');
        } else if (typeof dateValue === 'string') {
          const d = new Date(dateValue);
          if (!isNaN(d.getTime())) {
            date = format(d, 'yyyy-MM-dd');
          }
        }

        if (!date) return; // Skip rows without valid dates

        // Parse recurring flag
        const recurringValue = recurringCell?.value;
        const isRecurring = 
          recurringValue === true ||
          recurringValue === 'Yes' ||
          recurringValue === 'yes' ||
          recurringValue === 'TRUE' ||
          recurringValue === 'true' ||
          String(recurringValue || '').toLowerCase() === 'yes';

        holidays.push({ name, date, isRecurring });
      });

      if (holidays.length === 0) {
        alert('No valid holidays found in the file. Please check the format.');
        return;
      }

      await api.post('/bank-holidays/import', { holidays });
      alert(`${holidays.length} holidays imported successfully`);
      fetchHolidays();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to import holidays');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  if (user?.role !== 'admin') {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Access Denied</h2>
          <p className="mt-2 text-slate-600 dark:text-slate-400">Admin access required</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            Holiday Calendar Management
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Configure bank holidays and Saturday working days for your organization
          </p>
        </div>

        {/* Saturday Configuration Card */}
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-100 dark:bg-cyan-900/30">
              <svg className="h-5 w-5 text-cyan-600 dark:text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Saturday Non-Working Days</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">Configure which Saturdays are non-working days (holidays)</p>
            </div>
          </div>
          
          <div className="mt-4">
            <select
              value={saturdayWorking}
              onChange={(e) => handleUpdateSaturdayConfig(e.target.value as any)}
              disabled={saving}
              className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
            >
              <option value="none">No Saturdays (All Saturdays are working days)</option>
              <option value="all">All Saturdays (All Saturdays are non-working days/holidays)</option>
              <option value="alternate">Alternate Saturdays (Every other Saturday is non-working)</option>
              <option value="2nd_4th">2nd & 4th Saturdays (2nd and 4th Saturdays are non-working days)</option>
            </select>
          </div>
        </div>

        {/* Actions Bar */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:shadow-md hover:from-cyan-700 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Holiday
          </button>
          
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
            {uploading ? 'Uploading...' : 'Import from Excel/CSV'}
          </label>
        </div>

        {/* Holidays List Card */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
          <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Bank Holidays ({holidays.length})
            </h2>
          </div>
          
          {loading ? (
            <div className="p-12 text-center">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-cyan-600"></div>
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Loading holidays...</p>
            </div>
          ) : holidays.length === 0 ? (
            <div className="p-12 text-center">
              <svg className="mx-auto h-12 w-12 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="mt-4 text-sm font-medium text-slate-900 dark:text-slate-100">No holidays configured</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Add your first holiday to get started</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 dark:bg-slate-900/50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Holiday Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Type</th>
                    <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-700 dark:bg-slate-800">
                  {holidays.map((holiday) => (
                    <tr key={holiday.id} className="transition hover:bg-slate-50 dark:hover:bg-slate-700/50">
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {format(parseISO(holiday.date), 'MMM dd, yyyy')}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-900 dark:text-slate-100">{holiday.name}</td>
                      <td className="px-6 py-4 text-sm">
                        {holiday.isRecurring ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400">
                            <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                            </svg>
                            Recurring
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">One-time</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right text-sm">
                        <button
                          onClick={() => handleDeleteHoliday(holiday.id)}
                          className="text-red-600 transition hover:text-red-800 dark:text-red-400 dark:hover:text-red-300"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Add Holiday Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Add Bank Holiday</h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Holiday Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newHoliday.name}
                    onChange={(e) => setNewHoliday({ ...newHoliday, name: e.target.value })}
                    placeholder="e.g., New Year's Day"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={newHoliday.date}
                    onChange={(e) => setNewHoliday({ ...newHoliday, date: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                  />
                </div>
                
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="recurring"
                    checked={newHoliday.isRecurring}
                    onChange={(e) => setNewHoliday({ ...newHoliday, isRecurring: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
                  />
                  <label htmlFor="recurring" className="text-sm text-slate-700 dark:text-slate-300">
                    Recurring (applies every year on this date)
                  </label>
                </div>
                
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setShowAddModal(false)}
                    disabled={saving}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddHoliday}
                    disabled={saving || !newHoliday.name || !newHoliday.date}
                    className="flex-1 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:from-cyan-700 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? 'Adding...' : 'Add Holiday'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default HolidayCalendar;

