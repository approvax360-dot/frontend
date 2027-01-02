import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { detailPage } from '../../components/detail/styles';
import DateCalendarPicker from './DateCalendarPicker';
import {
  DEFAULT_REQUISITION_PRIORITY,
  REQUISITION_PRIORITIES,
  requisitionPriorityHint,
  targetDateForPriority,
  timelineStatus,
} from './requisitionPriority';

type Dept = { id: string; name: string };
type HrUser = { id: string; name: string; email: string; departmentId?: string | null };
type JobRole = { designation: string; department: string; custom?: boolean };

const EXPERIENCE_RANGES = [
  { id: '0-1', label: '0–1 years', min: '0', max: '1' },
  { id: '1-3', label: '1–3 years', min: '1', max: '3' },
  { id: '3-5', label: '3–5 years', min: '3', max: '5' },
  { id: '5-7', label: '5–7 years', min: '5', max: '7' },
  { id: '7-10', label: '7–10 years', min: '7', max: '10' },
  { id: '10+', label: '10+ years', min: '10', max: '' },
];

function roleValue(role: JobRole) {
  return `${role.designation}||${role.department}`;
}

function isHrName(name: string) {
  const n = name.trim().toLowerCase();
  return n === 'hr' || n.includes('human resource') || /\bhr\b/.test(n);
}

export default function RequisitionForm() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [meta, setMeta] = useState<any>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [roleQuery, setRoleQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [addingRole, setAddingRole] = useState(false);
  const [newRole, setNewRole] = useState({ designation: '', department: '' });
  const [savingRole, setSavingRole] = useState(false);
  const [locationMode, setLocationMode] = useState<'idle' | 'add' | 'edit'>('idle');
  const [locationDraft, setLocationDraft] = useState('');
  const [savingLocation, setSavingLocation] = useState(false);
  const [experienceRange, setExperienceRange] = useState('');
  const [form, setForm] = useState({
    departmentId: '',
    assignedHrUserId: '',
    jobTitle: '',
    positions: 1,
    employmentType: 'permanent',
    jobDescription: '',
    requiredSkills: '',
    experienceMin: '',
    experienceMax: '',
    qualification: '',
    workLocation: 'Thane',
    priority: DEFAULT_REQUISITION_PRIORITY as string,
    targetJoiningDate: targetDateForPriority(DEFAULT_REQUISITION_PRIORITY),
    justification: '',
    vacancyType: 'new',
    replacementEmployee: '',
    jdAttachmentUrl: '',
  });

  const departments: Dept[] = meta?.departments || [];
  const hrUsers: HrUser[] = meta?.hrUsers || [];
  const jobRoles: JobRole[] = meta?.jobRoles || [];
  const workLocations: string[] = meta?.workLocations?.length ? meta.workLocations : ['Thane'];
  const filteredRoles = useMemo(() => {
    const q = roleQuery.trim().toLowerCase();
    const rows = q
      ? jobRoles.filter((role) => `${role.designation} ${role.department}`.toLowerCase().includes(q))
      : jobRoles;
    const groups = new Map<string, JobRole[]>();
    rows.forEach((role) => {
      const key = role.department || 'General';
      groups.set(key, [...(groups.get(key) || []), role]);
    });
    return [...groups.entries()];
  }, [jobRoles, roleQuery]);

  const hrDepartmentId = useMemo(() => {
    if (meta?.hrDepartmentId) return meta.hrDepartmentId as string;
    return departments.find((d) => isHrName(d.name))?.id || '';
  }, [meta, departments]);

  const requesterDepartment = departments.find((d) => d.id === form.departmentId);
  const departmentLocked = !!user?.departmentId && departments.some((d) => d.id === user.departmentId);

  useEffect(() => {
    api.get('/recruitment/meta').then((res) => {
      setMeta(res.data);
      if (!res.data.canSubmit) setError('Only HOD, admin, and higher roles can submit a requisition.');
      const depts: Dept[] = res.data.departments || [];
      const users: HrUser[] = res.data.hrUsers || [];
      const defaultDept =
        (user?.departmentId && depts.some((d) => d.id === user.departmentId) ? user.departmentId : '') ||
        res.data.hrDepartmentId ||
        depts.find((d) => isHrName(d.name))?.id ||
        depts[0]?.id ||
        '';
      setForm((f) => ({
        ...f,
        departmentId: defaultDept,
        assignedHrUserId: users[0]?.id || '',
        workLocation: res.data.defaultWorkLocation || 'Thane',
      }));
    }).catch((e) => setError(e?.response?.data?.error || 'Failed to load form'));
  }, [user?.departmentId]);

  const applyRole = (role: JobRole) => {
    setSelectedRole(roleValue(role));
    setAddingRole(false);
    setForm((f) => ({ ...f, jobTitle: role.designation }));
  };

  const onRoleChange = (value: string) => {
    const role = jobRoles.find((row) => roleValue(row) === value);
    if (role) applyRole(role);
  };

  const saveNewRole = async () => {
    setSavingRole(true);
    setError('');
    try {
      const res = await api.post('/recruitment/job-roles', newRole);
      const role = res.data.role as JobRole;
      setMeta((current: any) => ({ ...current, jobRoles: res.data.jobRoles || [...jobRoles, role] }));
      applyRole(role);
      setNewRole({ designation: '', department: '' });
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to add job role');
    } finally {
      setSavingRole(false);
    }
  };

  const saveLocation = async () => {
    setSavingLocation(true);
    setError('');
    try {
      const res = locationMode === 'edit'
        ? await api.put('/recruitment/work-locations', { from: form.workLocation, to: locationDraft })
        : await api.post('/recruitment/work-locations', { name: locationDraft });
      const location = res.data.location as string;
      setMeta((current: any) => ({ ...current, workLocations: res.data.workLocations || [...workLocations, location] }));
      set({ workLocation: location });
      setLocationMode('idle');
      setLocationDraft('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to save work location');
    } finally {
      setSavingLocation(false);
    }
  };

  const onExperienceChange = (rangeId: string) => {
    const range = EXPERIENCE_RANGES.find((row) => row.id === rangeId);
    setExperienceRange(rangeId);
    setForm((f) => ({
      ...f,
      experienceMin: range?.min || '',
      experienceMax: range?.max || '',
    }));
  };

  const uploadJd = async (file: File) => {
    const data = new FormData();
    data.append('file', file);
    const res = await api.post('/upload', data, { headers: { 'Content-Type': 'multipart/form-data' } });
    setForm((f) => ({ ...f, jdAttachmentUrl: res.data.path }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/recruitment/requisitions', {
        ...form,
        salaryMin: '',
        salaryMax: '',
      });
      navigate(`/recruitment/requisitions/${data.id}`);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to submit requisition');
    } finally {
      setSaving(false);
    }
  };

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  return (
    <div className={`min-h-full ${detailPage.bgMuted}`}>
      <div className={`${detailPage.container} py-5`}>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link to="/recruitment" className="text-xs font-medium text-indigo-600 hover:text-indigo-500">
              Recruitment
            </Link>
            <h1 className={detailPage.title}>Manpower requisition</h1>
            <p className={detailPage.subtitle}>
              Requesting department is taken from your department. Salary will be decided later.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" className={detailPage.btnSecondary} onClick={() => navigate('/recruitment')}>
              Cancel
            </button>
            <button form="requisition-form" type="submit" className={detailPage.btnPrimary} disabled={saving || !meta?.canSubmit}>
              {saving ? 'Submitting…' : 'Submit to HR'}
            </button>
          </div>
        </div>

        <form id="requisition-form" onSubmit={submit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>
          )}

          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
            <p className={detailPage.sectionLabel}>Request</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className={detailPage.fieldLabel}>
                Requesting department
                {departmentLocked ? (
                  <input
                    className={`${detailPage.fieldInput} mt-1`}
                    value={requesterDepartment?.name.trim() || 'Assigned from your department'}
                    readOnly
                  />
                ) : (
                  <select
                    className={`${detailPage.fieldSelect} mt-1`}
                    value={form.departmentId}
                    onChange={(e) => set({ departmentId: e.target.value })}
                    required
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name.trim()}
                        {d.id === hrDepartmentId ? ' (HR)' : ''}
                      </option>
                    ))}
                  </select>
                )}
              </label>
              <label className={detailPage.fieldLabel}>
                Send this request to HR
                <select
                  className={`${detailPage.fieldSelect} mt-1`}
                  value={form.assignedHrUserId}
                  onChange={(e) => set({ assignedHrUserId: e.target.value })}
                  required
                >
                  <option value="">Select HR user</option>
                  {hrUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name.trim()} · {(u.email || '').split('@')[0]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
            <p className={detailPage.sectionLabel}>Role</p>
            <div className="mt-3 grid gap-4">
              <label className={detailPage.fieldLabel}>
                Search job role
                <input
                  className={`${detailPage.fieldInput} mt-1`}
                  value={roleQuery}
                  onChange={(e) => setRoleQuery(e.target.value)}
                  placeholder="Search designation or department"
                />
              </label>
              <div>
                <p className={detailPage.fieldLabel}>Job role</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  <select
                    className={`${detailPage.fieldSelect} min-w-[16rem] flex-1`}
                    value={selectedRole}
                    onChange={(e) => onRoleChange(e.target.value)}
                    required={!addingRole}
                  >
                    <option value="">Select job role</option>
                    {filteredRoles.map(([department, roles]) => (
                      <optgroup key={department} label={department}>
                        {roles.map((role) => (
                          <option key={roleValue(role)} value={roleValue(role)}>
                            {role.designation}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={detailPage.btnSecondary}
                    onClick={() => setAddingRole(true)}
                  >
                    Add job role
                  </button>
                </div>
              </div>
              {form.jobTitle && !addingRole && (
                <p className="text-xs text-slate-500">Selected role: {form.jobTitle}</p>
              )}
              {addingRole && (
                <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <p className={detailPage.sectionLabel}>Add new job role</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className={detailPage.fieldLabel}>
                      Designation
                      <input
                        className={`${detailPage.fieldInput} mt-1`}
                        value={newRole.designation}
                        onChange={(e) => setNewRole({ ...newRole, designation: e.target.value })}
                        placeholder="e.g. Site Coordinator"
                      />
                    </label>
                    <label className={detailPage.fieldLabel}>
                      Department
                      <input
                        className={`${detailPage.fieldInput} mt-1`}
                        value={newRole.department}
                        onChange={(e) => setNewRole({ ...newRole, department: e.target.value })}
                        placeholder="e.g. Engineering"
                        list="job-role-departments"
                      />
                      <datalist id="job-role-departments">
                        {[...new Set([...jobRoles.map((role) => role.department), ...departments.map((d) => d.name.trim())])].map((name) => (
                          <option key={name} value={name} />
                        ))}
                      </datalist>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={detailPage.btnPrimary} disabled={savingRole || !newRole.designation.trim()} onClick={() => void saveNewRole()}>
                      {savingRole ? 'Saving…' : 'Save job role'}
                    </button>
                    <button
                      type="button"
                      className={detailPage.btnSecondary}
                      onClick={() => setAddingRole(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              <input type="hidden" value={form.jobTitle} required />
              <div className="grid gap-4 sm:grid-cols-3">
                <label className={detailPage.fieldLabel}>
                  Positions
                  <input
                    type="number"
                    min={1}
                    className={`${detailPage.fieldInput} mt-1`}
                    value={form.positions}
                    onChange={(e) => set({ positions: Number(e.target.value) })}
                  />
                </label>
                <label className={detailPage.fieldLabel}>
                  Employment type
                  <select
                    className={`${detailPage.fieldSelect} mt-1`}
                    value={form.employmentType}
                    onChange={(e) => set({ employmentType: e.target.value })}
                  >
                    <option value="permanent">Permanent</option>
                    <option value="contract">Contract</option>
                    <option value="internship">Internship</option>
                  </select>
                </label>
                <label className={detailPage.fieldLabel}>
                  Priority
                  <select
                    className={`${detailPage.fieldSelect} mt-1`}
                    value={form.priority}
                    onChange={(e) =>
                      set({ priority: e.target.value, targetJoiningDate: targetDateForPriority(e.target.value) })
                    }
                  >
                    {REQUISITION_PRIORITIES.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <span className="mt-1 block text-xs font-normal normal-case tracking-normal text-slate-500">
                    {requisitionPriorityHint(form.priority)}
                    {form.targetJoiningDate ? ` Target ${form.targetJoiningDate}. ${timelineStatus(form.targetJoiningDate)}.` : ''}
                  </span>
                </label>
              </div>
              <label className={detailPage.fieldLabel}>
                Job description
                <textarea
                  className={`${detailPage.fieldTextarea} mt-1`}
                  rows={5}
                  value={form.jobDescription}
                  onChange={(e) => set({ jobDescription: e.target.value })}
                  placeholder="Responsibilities and role expectations"
                />
              </label>
              <label className={detailPage.fieldLabel}>
                Required skills
                <input
                  className={`${detailPage.fieldInput} mt-1`}
                  value={form.requiredSkills}
                  onChange={(e) => set({ requiredSkills: e.target.value })}
                  placeholder="Technical and functional skills"
                />
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
            <p className={detailPage.sectionLabel}>Requirements</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className={detailPage.fieldLabel}>
                Experience
                <select
                  className={`${detailPage.fieldSelect} mt-1`}
                  value={experienceRange}
                  onChange={(e) => onExperienceChange(e.target.value)}
                  required
                >
                  <option value="">Select experience range</option>
                  {EXPERIENCE_RANGES.map((range) => (
                    <option key={range.id} value={range.id}>{range.label}</option>
                  ))}
                </select>
              </label>
              <label className={detailPage.fieldLabel}>
                Qualification
                <input className={`${detailPage.fieldInput} mt-1`} value={form.qualification} onChange={(e) => set({ qualification: e.target.value })} />
              </label>
              <div>
                <p className={detailPage.fieldLabel}>Work location</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  <select
                    className={`${detailPage.fieldSelect} min-w-[12rem] flex-1`}
                    value={form.workLocation}
                    onChange={(e) => set({ workLocation: e.target.value })}
                    required
                  >
                    {workLocations.map((location) => (
                      <option key={location} value={location}>{location}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={detailPage.btnSecondary}
                    onClick={() => {
                      setLocationMode('edit');
                      setLocationDraft(form.workLocation || 'Thane');
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={detailPage.btnSecondary}
                    onClick={() => {
                      setLocationMode('add');
                      setLocationDraft('');
                    }}
                  >
                    Add
                  </button>
                </div>
                {locationMode !== 'idle' && (
                  <div className="mt-2 space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                    <label className={detailPage.fieldLabel}>
                      {locationMode === 'edit' ? 'Edit location' : 'Add location'}
                      <input
                        className={`${detailPage.fieldInput} mt-1`}
                        value={locationDraft}
                        onChange={(e) => setLocationDraft(e.target.value)}
                        placeholder="e.g. Navi Mumbai"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={detailPage.btnPrimary} disabled={savingLocation || !locationDraft.trim()} onClick={() => void saveLocation()}>
                        {savingLocation ? 'Saving…' : locationMode === 'edit' ? 'Save location' : 'Add location'}
                      </button>
                      <button type="button" className={detailPage.btnSecondary} onClick={() => { setLocationMode('idle'); setLocationDraft(''); }}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <label className={detailPage.fieldLabel}>
                Target joining date
                <DateCalendarPicker
                  value={form.targetJoiningDate}
                  onChange={(targetJoiningDate) => set({ targetJoiningDate })}
                />
              </label>
              <label className={detailPage.fieldLabel}>
                Vacancy type
                <select className={`${detailPage.fieldSelect} mt-1`} value={form.vacancyType} onChange={(e) => set({ vacancyType: e.target.value })}>
                  <option value="new">New position</option>
                  <option value="replacement">Replacement</option>
                </select>
              </label>
              {form.vacancyType === 'replacement' && (
                <label className={`${detailPage.fieldLabel} sm:col-span-2`}>
                  Replacement employee
                  <input className={`${detailPage.fieldInput} mt-1`} value={form.replacementEmployee} onChange={(e) => set({ replacementEmployee: e.target.value })} />
                </label>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
            <p className={detailPage.sectionLabel}>Justification and JD</p>
            <div className="mt-3 grid gap-4">
              <label className={detailPage.fieldLabel}>
                Requirement justification
                <textarea
                  className={`${detailPage.fieldTextarea} mt-1`}
                  rows={3}
                  value={form.justification}
                  onChange={(e) => set({ justification: e.target.value })}
                />
              </label>
              <label className={detailPage.fieldLabel}>
                JD attachment
                <input
                  type="file"
                  className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700"
                  onChange={(e) => e.target.files?.[0] && uploadJd(e.target.files[0])}
                />
                {form.jdAttachmentUrl && <span className="mt-1 block text-xs normal-case tracking-normal text-slate-500">{form.jdAttachmentUrl}</span>}
              </label>
            </div>
          </section>

          <div className="flex justify-end gap-2 pb-6">
            <button type="button" className={detailPage.btnSecondary} onClick={() => navigate('/recruitment')}>
              Cancel
            </button>
            <button type="submit" className={detailPage.btnPrimary} disabled={saving || !meta?.canSubmit}>
              {saving ? 'Submitting…' : 'Submit to HR'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
