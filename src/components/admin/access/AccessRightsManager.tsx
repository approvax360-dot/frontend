import { useEffect, useMemo, useState } from 'react';
import api from '../../../services/api';
import { useAccessRights } from '../../../hooks/useAccessRights';
import { AccessCapability, AccessProfile, AccessScope, DepartmentMembership } from '../../../types/accessRights';
import SearchableSelect from '../../SearchableSelect';

const RESOURCES = ['task', 'subtask'] as const;
const ACTIONS = ['view', 'create', 'edit', 'delete'] as const;

const emptyCapabilities = (): AccessCapability[] =>
  RESOURCES.flatMap((resourceType) =>
    ACTIONS.map((action) => ({ resourceType, action, scope: 'none' as AccessScope })),
  );

type Tab = 'profiles' | 'departments' | 'audit';

interface Props {
  onOpenUsers: () => void;
}

const AccessRightsManager = ({ onOpenUsers }: Props) => {
  const {
    profiles,
    audit,
    loading,
    error,
    saveProfile,
    deleteProfile,
    fetchAudit,
    getDepartmentMemberships,
    assignMemberships,
    updateMembership,
    deleteMembership,
  } = useAccessRights();
  const [tab, setTab] = useState<Tab>('profiles');
  const [editing, setEditing] = useState<AccessProfile | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [capabilities, setCapabilities] = useState<AccessCapability[]>(emptyCapabilities());
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [users, setUsers] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [departmentId, setDepartmentId] = useState('');
  const [userId, setUserId] = useState('');
  const [profileId, setProfileId] = useState('');
  const [memberships, setMemberships] = useState<DepartmentMembership[]>([]);
  const [selectedMembership, setSelectedMembership] = useState<DepartmentMembership | null>(null);
  const [membershipOverrides, setMembershipOverrides] = useState<AccessCapability[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void Promise.all([api.get('/departments'), api.get('/users')]).then(([deptResponse, userResponse]) => {
      setDepartments(deptResponse.data || []);
      setUsers(userResponse.data || []);
    });
  }, []);

  useEffect(() => {
    if (tab === 'audit') void fetchAudit();
  }, [tab, fetchAudit]);

  useEffect(() => {
    if (!departmentId) {
      setMemberships([]);
      setSelectedMembership(null);
      return;
    }
    void getDepartmentMemberships(departmentId).then(setMemberships);
  }, [departmentId, getDepartmentMemberships]);

  const beginEdit = (profile?: AccessProfile) => {
    setEditing(profile ?? null);
    setName(profile?.name ?? '');
    setDescription(profile?.description ?? '');
    const byKey = new Map(
      (profile?.capabilities ?? []).map((capability) => [
        `${capability.resourceType}:${capability.action}`,
        capability,
      ]),
    );
    setCapabilities(
      emptyCapabilities().map(
        (capability) =>
          byKey.get(`${capability.resourceType}:${capability.action}`) ?? capability,
      ),
    );
  };

  const capabilityMap = useMemo(
    () => new Map(capabilities.map((item) => [`${item.resourceType}:${item.action}`, item])),
    [capabilities],
  );

  const setScope = (resourceType: string, action: string, scope: AccessScope) => {
    setCapabilities((current) =>
      current.map((item) =>
        item.resourceType === resourceType && item.action === action ? { ...item, scope } : item,
      ),
    );
  };

  const submitProfile = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await saveProfile({
        id: editing?.id,
        name: name.trim(),
        description: description.trim(),
        capabilities,
      });
      beginEdit();
    } finally {
      setSaving(false);
    }
  };

  const assign = async () => {
    if (!departmentId || !userId || !profileId) return;
    setSaving(true);
    try {
      await assignMemberships({ departmentId, userIds: [userId], accessProfileId: profileId });
      setUserId('');
      setMemberships(await getDepartmentMemberships(departmentId));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-700">
        <div className="flex gap-1">
          {(['profiles', 'departments', 'audit'] as Tab[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                tab === item
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {item === 'profiles' ? 'Access Profiles' : item === 'departments' ? 'Department Access' : 'Audit Log'}
            </button>
          ))}
        </div>
        <button type="button" onClick={onOpenUsers} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 dark:border-slate-600 dark:text-slate-200">
          Manage users
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-rose-600">{error}</p>}

      {tab === 'profiles' && (
        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(420px,1.25fr)]">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Profiles</h2>
              <button type="button" onClick={() => beginEdit()} className="text-sm font-medium text-indigo-600">New profile</button>
            </div>
            <div className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-700 dark:border-slate-700">
              {loading ? <p className="py-6 text-sm text-slate-500">Loading profiles…</p> : profiles.map((profile) => (
                <div key={profile.id} className="flex items-center justify-between gap-4 py-3">
                  <button type="button" onClick={() => beginEdit(profile)} className="min-w-0 text-left">
                    <span className="block font-medium text-slate-900 dark:text-slate-100">{profile.name}</span>
                    <span className="block truncate text-xs text-slate-500">{profile._count?.memberships ?? 0} memberships{profile.isSystem ? ' · System' : ''}</span>
                  </button>
                  {!profile.isSystem && (
                    <button type="button" onClick={() => void deleteProfile(profile.id)} className="text-xs font-medium text-rose-600">Archive</button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="border-l border-slate-200 pl-6 dark:border-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{editing ? `Edit ${editing.name}` : 'Create access profile'}</h2>
            <div className="mt-4 grid gap-3">
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Profile name" className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900" />
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Description" rows={2} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900" />
            </div>
            <div className="mt-5 space-y-5">
              {RESOURCES.map((resourceType) => (
                <section key={resourceType}>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{resourceType}s</h3>
                  <div className="grid grid-cols-[1fr_repeat(3,70px)] items-center gap-2 text-xs text-slate-500">
                    <span>Action</span><span>None</span><span>Own</span><span>All</span>
                    {ACTIONS.map((action) => {
                      const current = capabilityMap.get(`${resourceType}:${action}`)?.scope ?? 'none';
                      return [
                        <span key={`${action}-label`} className="py-1 capitalize text-slate-700 dark:text-slate-200">{action}</span>,
                        ...(['none', 'own', 'all'] as AccessScope[]).map((scope) => (
                          <label key={`${action}-${scope}`} className="flex justify-center">
                            <input type="radio" name={`${resourceType}-${action}`} checked={current === scope} onChange={() => setScope(resourceType, action, scope)} />
                          </label>
                        )),
                      ];
                    })}
                  </div>
                </section>
              ))}
            </div>
            <button type="button" disabled={saving || !name.trim()} onClick={() => void submitProfile()} className="mt-6 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              {saving ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </div>
      )}

      {tab === 'departments' && (
        <div className="mt-5">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Add department access</h2>
          <div className="mt-4 grid max-w-3xl gap-3 sm:grid-cols-3">
            <SearchableSelect
              options={departments.map((department) => ({ id: department.id, label: department.name }))}
              value={departmentId || null}
              onChange={(value) => setDepartmentId(value || '')}
              placeholder="Search departments…"
            />
            <SearchableSelect
              options={users.map((user) => ({ id: user.id, label: user.name, sublabel: user.email }))}
              value={userId || null}
              onChange={(value) => setUserId(value || '')}
              placeholder="Search users…"
            />
            <SearchableSelect
              options={profiles.map((profile) => ({ id: profile.id, label: profile.name }))}
              value={profileId || null}
              onChange={(value) => setProfileId(value || '')}
              placeholder="Search profiles…"
            />
          </div>
          <button type="button" disabled={saving || !departmentId || !userId || !profileId} onClick={() => void assign()} className="mt-4 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Add access</button>

          {departmentId && (
            <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,1fr)]">
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Current members</h3>
                <div className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-700 dark:border-slate-700">
                  {memberships.map((membership) => (
                    <div key={membership.id} className="flex items-center justify-between gap-3 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMembership(membership);
                          setMembershipOverrides(membership.overrides || []);
                        }}
                        className="min-w-0 text-left"
                      >
                        <span className="block font-medium text-slate-900 dark:text-slate-100">{membership.user?.name}</span>
                        <span className="block text-xs text-slate-500">{membership.accessProfile?.name}{membership.isPrimary ? ' · Primary' : ''}{membership.overrides?.length ? ` · ${membership.overrides.length} overrides` : ''}</span>
                      </button>
                      {!membership.isPrimary && (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteMembership(membership.id);
                            setMemberships(await getDepartmentMemberships(departmentId));
                            if (selectedMembership?.id === membership.id) setSelectedMembership(null);
                          }}
                          className="text-xs font-medium text-rose-600"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                  {memberships.length === 0 && <p className="py-5 text-sm text-slate-500">No department memberships yet.</p>}
                </div>
              </div>

              {selectedMembership && (
                <div className="border-l border-slate-200 pl-6 dark:border-slate-700">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Overrides for {selectedMembership.user?.name}</h3>
                  <p className="mt-1 text-xs text-slate-500">Only add exceptions. Unspecified actions inherit the profile.</p>
                  <SearchableSelect
                    options={profiles.map((profile) => ({ id: profile.id, label: profile.name }))}
                    value={selectedMembership.accessProfileId}
                    onChange={(value) =>
                      value && setSelectedMembership({ ...selectedMembership, accessProfileId: value })
                    }
                    placeholder="Search profiles…"
                    className="mt-3"
                  />
                  <div className="mt-4 space-y-4">
                    {RESOURCES.map((resourceType) => (
                      <section key={resourceType}>
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{resourceType}s</span>
                          <button
                            type="button"
                            onClick={() => setMembershipOverrides((current) => current.filter((item) => item.resourceType !== resourceType))}
                            className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                          >
                            Clear
                          </button>
                        </div>
                        <div className="grid grid-cols-[1fr_110px] gap-2">
                          {ACTIONS.map((action) => {
                            const override = membershipOverrides.find((item) => item.resourceType === resourceType && item.action === action);
                            return [
                              <span key={`${resourceType}-${action}-label`} className="py-2 text-sm capitalize text-slate-700 dark:text-slate-200">{action}</span>,
                              <SearchableSelect
                                key={`${resourceType}-${action}-scope`}
                                options={[
                                  { id: 'none', label: 'None' },
                                  { id: 'own', label: 'Own' },
                                  { id: 'all', label: 'All' },
                                ]}
                                value={override?.scope ?? null}
                                onChange={(selectedScope) => {
                                  const value = (selectedScope ?? 'inherit') as AccessScope | 'inherit';
                                  setMembershipOverrides((current) => {
                                    const without = current.filter((item) => !(item.resourceType === resourceType && item.action === action));
                                    return value === 'inherit' ? without : [...without, { resourceType, action, scope: value }];
                                  });
                                }}
                                placeholder="Inherit"
                              />,
                            ];
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await updateMembership(selectedMembership.id, {
                          accessProfileId: selectedMembership.accessProfileId,
                          overrides: membershipOverrides,
                        });
                        const next = await getDepartmentMemberships(departmentId);
                        setMemberships(next);
                        setSelectedMembership(next.find((item) => item.id === selectedMembership.id) ?? null);
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="mt-5 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    Save overrides
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'audit' && (
        <div className="mt-5 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-700 dark:border-slate-700">
          {audit.map((event) => (
            <div key={event.id} className="grid gap-1 py-3 sm:grid-cols-[180px_1fr_160px]">
              <span className="text-xs text-slate-500">{new Date(event.createdAt).toLocaleString()}</span>
              <span className="text-sm text-slate-800 dark:text-slate-200">{event.actor?.name ?? 'System'} · {event.eventType}{event.action ? ` · ${event.action}` : ''}</span>
              <span className="text-xs text-slate-500 sm:text-right">{event.decision ?? event.resourceType ?? ''}</span>
            </div>
          ))}
          {audit.length === 0 && <p className="py-6 text-sm text-slate-500">No authorization events recorded yet.</p>}
        </div>
      )}
    </div>
  );
};

export default AccessRightsManager;
