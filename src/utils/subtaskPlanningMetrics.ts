/**
 * Subtask Planning Metrics
 *
 * Single source of truth for how we compute and label planning/tracking metrics
 * shown on SubtaskCard, SubtaskDetailPage, and TaskDetailNew Risk view.
 *
 * Three schedule layers:
 *   - Baseline  : originally committed startDate / dueDate
 *   - Forecast  : predicted dates considering dependencies + working-day calendar
 *   - Actual    : real execution (start event + completedAt)
 *
 * Delay indicators (all expressed in calendar days, non-negative unless stated):
 *   - dependencyDelayDays    : how many days dependencies pushed the start beyond baseline
 *   - forecastVarianceDays   : signed variance between forecast finish and baseline finish
 *                              (+ve = slipping, -ve = finishing early)
 *   - executionDelayDays     : how many days actual finish exceeded the forecast finish
 *                              (only meaningful when task is completed)
 *   - liveSlippageDays       : how many days we are ALREADY past the baseline finish,
 *                              calculated against "today", for tasks not yet completed
 *   - currentDelayDays       : the single headline delay number for this subtask
 *                              (uses actual delay if completed, otherwise live slippage
 *                              or forecast slippage, whichever is larger)
 *   - delayAttribution       : 'dependency' | 'execution' | 'forecast' | 'none'
 *                              used to narrate WHY the task is late
 *
 * The goal: one consistent, predictable story across every surface that talks about
 * baseline vs forecast vs actual and how much delay exists right now.
 */

import { calculateDueDate, OrganizationWorkingDaysSettings, DEFAULT_WORKING_DAYS_SETTINGS } from './workingDaysCalculator';

const DAY_MS = 1000 * 60 * 60 * 24;

export interface DependencyAnchorInfo {
  dependsOnId?: string;
  dependsOnTitle: string;
  type: 'finish_to_start' | 'start_to_start';
  anchorDate: Date;
}

export interface SubtaskPlanningMetrics {
  requiredDays: number;
  baselineStart: Date | null;
  baselineDue: Date | null;
  forecastStart: Date | null;
  forecastDue: Date | null;
  actualStart: Date | null;
  actualEnd: Date | null;
  drivingDependency: DependencyAnchorInfo | null;
  dependencyDelayDays: number;
  forecastVarianceDays: number;
  executionDelayDays: number;
  liveSlippageDays: number;
  currentDelayDays: number;
  delayAttribution: 'dependency' | 'execution' | 'forecast' | 'live' | 'none';
  delayHeadline: string;
}

interface BuildMetricsInput {
  startDate?: string | null;
  dueDate?: string | null;
  baselineStartDate?: string | null;
  baselineDueDate?: string | null;
  forecastStartDate?: string | null;
  forecastDueDate?: string | null;
  estimatedHours?: number | null;
  status?: string;
  completedAt?: string | null;
  blockedBy?: Array<{
    type: 'finish_to_start' | 'start_to_start';
    dependsOnId?: string;
    dependsOn?: {
      title?: string;
      status?: string;
      startDate?: string | null;
      dueDate?: string | null;
      baselineStartDate?: string | null;
      baselineDueDate?: string | null;
      forecastStartDate?: string | null;
      forecastDueDate?: string | null;
      completedAt?: string | null;
      estimatedHours?: number | null;
      activities?: Array<{ action?: string; createdAt?: string; details?: any }>;
    };
  }>;
  activities?: Array<{ action?: string; createdAt?: string; details?: any }>;
}

type PredecessorInput = NonNullable<NonNullable<BuildMetricsInput['blockedBy']>[number]['dependsOn']>;

const toDate = (value?: string | Date | null): Date | null => {
  if (!value) return null;
  const dt = value instanceof Date ? value : new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

const diffDays = (a: Date, b: Date): number => Math.ceil((a.getTime() - b.getTime()) / DAY_MS);

const parseActivityDetails = (details: any): Record<string, any> | null => {
  if (!details) return null;
  if (typeof details === 'object') return details;
  if (typeof details !== 'string') return null;

  // Some legacy rows can be double-serialized (JSON string of a JSON string).
  // Try parsing up to 2 times to normalize.
  let parsed: any = details;
  for (let i = 0; i < 2; i++) {
    if (typeof parsed !== 'string') break;
    try {
      parsed = JSON.parse(parsed);
    } catch {
      break;
    }
  }

  return parsed && typeof parsed === 'object' ? parsed : null;
};

const isStartEvent = (a: { action?: string; details?: any }): boolean => {
  const action = String(a.action || '').toLowerCase();
  if (action !== 'status_changed' && action !== 'started' && action !== 'start') return false;

  const details = parseActivityDetails(a.details);
  const to = typeof details?.to === 'string' ? details.to.toLowerCase() : '';
  const status = typeof details?.status === 'string' ? details.status.toLowerCase() : '';
  const description = typeof details?.description === 'string' ? details.description.toLowerCase() : '';

  return (
    to === 'in_progress' ||
    status === 'in_progress' ||
    description.includes('in progress') ||
    action === 'started' ||
    action === 'start'
  );
};

const detectActualStart = (
  activities: Array<{ action?: string; createdAt?: string; details?: any }> | undefined,
  status: string | undefined,
  _baselineStart: Date | null
): Date | null => {
  const explicit = (activities || []).find(isStartEvent);
  const explicitDate = toDate(explicit?.createdAt);
  if (explicitDate) return explicitDate;

  // For legacy data (in_progress/completed without a 'status_changed → in_progress' activity row)
  // we still try the most-recent generic status_changed activity as evidence of work having begun.
  // We deliberately do NOT fall back to baselineStart any longer: if there is zero evidence the
  // subtask was started, actualStart must remain unknown rather than silently equal to baseline.
  if (status === 'in_progress' || status === 'completed') {
    const fallback = (activities || []).find(
      (a) => String(a.action || '').toLowerCase() === 'status_changed'
    );
    return toDate(fallback?.createdAt) ?? null;
  }
  return null;
};

/**
 * Compute the effective driving date a successor should start (or finish) from,
 * given a single predecessor edge.
 *
 * Priority order (industry standard P6/MS Project semantics):
 *   1. Predecessor's ACTUAL execution dates (truth)
 *   2. Predecessor's FORECAST dates (live, propagated by buildPlanningMetricsMap)
 *   3. Predecessor's BASELINE dates (immutable plan, used only as last-resort)
 *
 * `forecastStartDate` / `forecastDueDate` here are expected to be the
 * UPSTREAM-COMPUTED live forecast (patched by buildPlanningMetricsMap), not the
 * stale snapshot in the database. This is what makes multi-hop chains correct:
 * a slip in A flows into B's forecast which flows into C's anchor.
 */
const computePredecessorEffectiveAnchor = (
  predecessor: PredecessorInput | undefined,
  edgeType: 'finish_to_start' | 'start_to_start',
  workingDaysSettings: OrganizationWorkingDaysSettings
): Date | null => {
  if (!predecessor) return null;

  const baselineStart = toDate(predecessor.baselineStartDate ?? predecessor.startDate);
  const baselineDue = toDate(predecessor.baselineDueDate ?? predecessor.dueDate);
  const liveForecastStart = toDate(predecessor.forecastStartDate);
  const liveForecastDue = toDate(predecessor.forecastDueDate);
  const actualEnd = toDate(predecessor.completedAt);
  const requiredDays = Math.max(1, Math.round(((predecessor.estimatedHours ?? 8) as number) / 8));
  const actualStart = detectActualStart(predecessor.activities, predecessor.status, baselineStart);

  if (edgeType === 'start_to_start') {
    // SS: successor can start when predecessor starts.
    // Truth → live forecast → baseline.
    return actualStart ?? liveForecastStart ?? baselineStart;
  }

  // FS: successor starts when predecessor finishes.
  // Truth (actual finish) → derived from actual start + duration → live forecast finish → baseline finish.
  if (actualEnd) return actualEnd;
  if (actualStart) {
    try {
      return calculateDueDate(new Date(actualStart), requiredDays, workingDaysSettings);
    } catch {
      return liveForecastDue ?? baselineDue;
    }
  }
  return liveForecastDue ?? baselineDue;
};

export const buildSubtaskPlanningMetrics = (
  subtask: BuildMetricsInput,
  workingDaysSettings: OrganizationWorkingDaysSettings = DEFAULT_WORKING_DAYS_SETTINGS,
  now: Date = new Date()
): SubtaskPlanningMetrics => {
  const requiredDays = Math.max(1, Math.round(((subtask.estimatedHours ?? 8) as number) / 8));
  const baselineStart = toDate(subtask.baselineStartDate ?? subtask.startDate);
  const baselineDue = toDate(subtask.baselineDueDate ?? subtask.dueDate);

  const anchors: DependencyAnchorInfo[] = (subtask.blockedBy || [])
    .map((dep) => {
      const anchorDate = computePredecessorEffectiveAnchor(dep.dependsOn, dep.type, workingDaysSettings);
      if (!anchorDate) return null;
      return {
        dependsOnId: dep.dependsOnId,
        dependsOnTitle: dep.dependsOn?.title || 'Predecessor',
        type: dep.type,
        anchorDate,
      };
    })
    .filter(Boolean) as DependencyAnchorInfo[];

  const drivingDependency = anchors.length > 0
    ? anchors.reduce((latest, current) => (current.anchorDate > latest.anchorDate ? current : latest), anchors[0])
    : null;

  // Detect this subtask's own actual start (from activities) so the forecast can
  // actively reflect "work started N days late" even before completion.
  const actualStart = detectActualStart(subtask.activities, subtask.status, baselineStart);
  const actualEnd = toDate(subtask.completedAt);

  // FORECAST is always derived. We never trust persisted forecastStartDate /
  // forecastDueDate as source-of-truth — they are merely a cache that the
  // backend keeps for non-UI consumers (notifications, dashboards). Recomputing
  // here means the UI is correct even if that cache is stale.
  //
  // Order:
  //   1. If task is completed: forecast collapses to actual.
  //   2. If task has actually started: forecast = actualStart + duration.
  //   3. If a dependency drives the start (FS/SS), forecast = anchor + duration.
  //   4. Otherwise: forecast = baseline.
  const computedForecastStart: Date | null = (() => {
    if (actualEnd) return actualStart ?? baselineStart;
    if (actualStart) return actualStart;
    if (drivingDependency) return drivingDependency.anchorDate;
    return baselineStart;
  })();
  const computedForecastDue: Date | null = (() => {
    if (actualEnd) return actualEnd;
    if (computedForecastStart) {
      try {
        return calculateDueDate(new Date(computedForecastStart), requiredDays, workingDaysSettings);
      } catch {
        return baselineDue;
      }
    }
    return baselineDue;
  })();
  const forecastStart = computedForecastStart;
  const forecastDue = computedForecastDue;

  const dependencyDelayDays = baselineStart && forecastStart
    ? Math.max(0, diffDays(forecastStart, baselineStart))
    : 0;

  const forecastVarianceDays = baselineDue && forecastDue
    ? diffDays(forecastDue, baselineDue)
    : 0;

  const executionDelayDays = forecastDue && actualEnd
    ? Math.max(0, diffDays(actualEnd, forecastDue))
    : 0;

  const isCompleted = subtask.status === 'completed';
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const liveSlippageDays = !isCompleted && baselineDue
    ? Math.max(0, diffDays(today, baselineDue))
    : 0;

  const actualVsBaselineDays = isCompleted && baselineDue && actualEnd
    ? Math.max(0, diffDays(actualEnd, baselineDue))
    : 0;

  let currentDelayDays = 0;
  let delayAttribution: SubtaskPlanningMetrics['delayAttribution'] = 'none';

  if (isCompleted) {
    currentDelayDays = actualVsBaselineDays;
    if (currentDelayDays > 0) {
      delayAttribution = executionDelayDays > 0 ? 'execution' : 'forecast';
    }
  } else {
    currentDelayDays = Math.max(
      liveSlippageDays,
      Math.max(0, forecastVarianceDays),
      dependencyDelayDays
    );
    if (currentDelayDays === 0) {
      delayAttribution = 'none';
    } else if (liveSlippageDays >= Math.max(forecastVarianceDays, dependencyDelayDays)) {
      delayAttribution = 'live';
    } else if (dependencyDelayDays >= forecastVarianceDays) {
      delayAttribution = 'dependency';
    } else {
      delayAttribution = 'forecast';
    }
  }

  const delayHeadline = (() => {
    if (currentDelayDays <= 0) return 'On track';
    switch (delayAttribution) {
      case 'live':
        return `${currentDelayDays}d past baseline (not yet completed)`;
      case 'dependency':
        return `${currentDelayDays}d delay driven by upstream dependency`;
      case 'forecast':
        return `${currentDelayDays}d forecast slip vs baseline`;
      case 'execution':
        return `${currentDelayDays}d late on execution`;
      default:
        return `${currentDelayDays}d delay`;
    }
  })();

  return {
    requiredDays,
    baselineStart,
    baselineDue,
    forecastStart,
    forecastDue,
    actualStart,
    actualEnd,
    drivingDependency,
    dependencyDelayDays,
    forecastVarianceDays,
    executionDelayDays,
    liveSlippageDays,
    currentDelayDays,
    delayAttribution,
    delayHeadline,
  };
};

/**
 * Compute planning metrics for a list of subtasks with TRANSITIVE forecast propagation.
 *
 * Why this exists:
 *   `buildSubtaskPlanningMetrics` only sees a single subtask's direct predecessors.
 *   When predecessor A is itself blocked by B (which started late), A's stored
 *   `dueDate` may not yet reflect the new forecast end. This helper resolves the
 *   subtasks in topological order and feeds each successor its predecessor's
 *   *forecasted* end (not the stale baseline) so multi-hop chains stay accurate.
 */
export const buildPlanningMetricsMap = (
  subtasks: BuildMetricsInput[] & { id?: string }[],
  workingDaysSettings: OrganizationWorkingDaysSettings = DEFAULT_WORKING_DAYS_SETTINGS,
  now: Date = new Date()
): Map<string, SubtaskPlanningMetrics> => {
  const result = new Map<string, SubtaskPlanningMetrics>();
  const list = (subtasks as Array<BuildMetricsInput & { id?: string }>).filter((s) => !!s?.id);

  // Topological order using Kahn's algorithm (predecessors before dependents).
  const idSet = new Set(list.map((s) => s.id as string));
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  list.forEach((s) => {
    inDegree.set(s.id as string, 0);
    adj.set(s.id as string, []);
  });
  list.forEach((s) => {
    (s.blockedBy || []).forEach((dep) => {
      const predId = dep.dependsOnId;
      if (!predId || !idSet.has(predId)) return;
      inDegree.set(s.id as string, (inDegree.get(s.id as string) || 0) + 1);
      adj.get(predId)?.push(s.id as string);
    });
  });

  const queue: string[] = [];
  inDegree.forEach((deg, id) => { if (deg === 0) queue.push(id); });

  const byId = new Map(list.map((s) => [s.id as string, s]));
  const ordered: string[] = [];
  while (queue.length) {
    const id = queue.shift() as string;
    ordered.push(id);
    (adj.get(id) || []).forEach((nxt) => {
      const d = (inDegree.get(nxt) || 1) - 1;
      inDegree.set(nxt, d);
      if (d === 0) queue.push(nxt);
    });
  }
  // Append any remaining (cyclic) nodes to avoid losing them.
  list.forEach((s) => { if (!ordered.includes(s.id as string)) ordered.push(s.id as string); });

  ordered.forEach((id) => {
    const subtask = byId.get(id);
    if (!subtask) return;

    // Override predecessor data with already-computed metrics so the
    // FS/SS anchor downstream uses the predecessor's *live* forecast — not
    // whatever was last persisted in the DB (which can be stale).
    //
    // We patch the dedicated forecast fields (and ALSO baseline+legacy fields
    // for backwards compatibility), and we project the predecessor's actual
    // start back into the activities array so detectActualStart still works.
    const enrichedBlockedBy = (subtask.blockedBy || []).map((dep) => {
      const predMetrics = dep.dependsOnId ? result.get(dep.dependsOnId) : null;
      if (!predMetrics) return dep;
      const predOriginal = dep.dependsOn || {};

      const fStart = predMetrics.forecastStart ? predMetrics.forecastStart.toISOString() : predOriginal.forecastStartDate ?? null;
      const fDue = predMetrics.forecastDue ? predMetrics.forecastDue.toISOString() : predOriginal.forecastDueDate ?? null;
      const aEnd = predMetrics.actualEnd ? predMetrics.actualEnd.toISOString() : predOriginal.completedAt ?? null;

      // Synthesize an "actual start" activity row if we know the predecessor
      // started, so detectActualStart inside computePredecessorEffectiveAnchor
      // picks it up without needing to round-trip through the DB.
      const synthesizedActivities = [...(predOriginal.activities || [])];
      if (predMetrics.actualStart) {
        const hasStart = synthesizedActivities.some(
          (a) => String(a.action || '').toLowerCase() === 'status_changed'
        );
        if (!hasStart) {
          synthesizedActivities.push({
            action: 'status_changed',
            createdAt: predMetrics.actualStart.toISOString(),
            details: { to: 'in_progress' },
          });
        }
      }

      return {
        ...dep,
        dependsOn: {
          ...predOriginal,
          // Live forecast (this is what computePredecessorEffectiveAnchor reads first).
          forecastStartDate: fStart,
          forecastDueDate: fDue,
          // Keep legacy fields populated as fallback for any consumer that still reads them.
          startDate: fStart,
          dueDate: fDue,
          completedAt: aEnd,
          activities: synthesizedActivities,
        },
      };
    });

    const metrics = buildSubtaskPlanningMetrics(
      { ...subtask, blockedBy: enrichedBlockedBy },
      workingDaysSettings,
      now
    );
    result.set(id, metrics);
  });

  return result;
};

export const delayAttributionLabel = (attribution: SubtaskPlanningMetrics['delayAttribution']): string => {
  switch (attribution) {
    case 'live': return 'Live slippage';
    case 'dependency': return 'Dependency';
    case 'forecast': return 'Forecast';
    case 'execution': return 'Execution';
    default: return 'None';
  }
};
