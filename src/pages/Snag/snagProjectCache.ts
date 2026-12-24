/**
 * Session cache per Snagger project: the lite project index plus the snag rows of units
 * the user has opened. Nothing here is fetched in the background — the index loads when a
 * project is opened, rows load when a unit is clicked, and a project is dropped from the
 * cache after the user changes one of its snags so the next visit reloads only its index.
 */
export type ProjectCacheEntry<Row, Person> = {
  data: any;
  orgUsers?: Person[];
  rowsByUnit: Map<string, Row[]>;
};

const projectCache = new Map<string, ProjectCacheEntry<any, any>>();

export function getSnagProjectCache<Row, Person>(projectId: string): ProjectCacheEntry<Row, Person> | undefined {
  return projectCache.get(projectId);
}

export function snagProjectCacheEntry<Row, Person>(projectId: string): ProjectCacheEntry<Row, Person> {
  let entry = projectCache.get(projectId);
  if (!entry) {
    entry = { data: null, rowsByUnit: new Map() };
    projectCache.set(projectId, entry);
  }
  return entry;
}

/** Call after creating, changing or deleting a snag outside the project page. */
export function invalidateSnagProject(projectId?: string | null): void {
  if (projectId) projectCache.delete(projectId);
}
