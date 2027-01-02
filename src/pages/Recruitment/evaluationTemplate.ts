export type EvaluationCriterion = {
  key: string;
  name: string;
  lookFor: string;
  maxMarks: number;
};

export type EvaluationRound = {
  key: string;
  order: number;
  name: string;
  interviewerRole: string;
  focus: string;
  maxMarks: number;
  passMark: number;
  criteria: EvaluationCriterion[];
};

export type EvaluationTemplate = {
  id: string;
  name: string;
  description: string;
  totalMarks: number;
  passPercent: number;
  scoreLabels: string[];
  rounds: EvaluationRound[];
  finalDecision: { strongHireMin: number; hireMin: number };
  directorDecisions: { value: string; label: string }[];
};

export const TEMPLATE_1: EvaluationTemplate = {
  id: 'template-1',
  name: 'Template 1 — Candidate Evaluation Sheet',
  description: 'Three interview rounds totaling 60 marks. Rate each criterion 1–5. A candidate proceeds only if the round score reaches 60% (12 of 20).',
  totalMarks: 60,
  passPercent: 60,
  scoreLabels: ['Poor', 'Weak', 'Acceptable', 'Good', 'Outstanding'],
  rounds: [
    {
      key: 'screening',
      order: 1,
      name: 'Screening (HR)',
      interviewerRole: 'HR',
      focus: 'CV and experience match, communication, practical fit, attitude and stability',
      maxMarks: 20,
      passMark: 12,
      criteria: [
        { key: 'cv_experience', name: 'CV & experience match', lookFor: 'Similar role, projects and scale; clear career track', maxMarks: 5 },
        { key: 'communication', name: 'Communication', lookFor: 'Clear, concise, listens; answers to the point', maxMarks: 5 },
        { key: 'practical_fit', name: 'Practical fit', lookFor: 'CTC within budget, notice workable, can travel to site', maxMarks: 5 },
        { key: 'attitude_stability', name: 'Attitude & stability', lookFor: 'Sound reasons for leaving; likely to stay 2+ years', maxMarks: 5 },
      ],
    },
    {
      key: 'technical',
      order: 2,
      name: 'Technical (Dept head)',
      interviewerRole: 'Department head',
      focus: 'Role knowledge, problem-solving, past results, tools and systems',
      maxMarks: 20,
      passMark: 12,
      criteria: [
        { key: 'role_knowledge', name: 'Role knowledge & skills', lookFor: 'Knows the processes, rules and standards the job needs', maxMarks: 5 },
        { key: 'problem_solving', name: 'Problem-solving', lookFor: 'Works through a real case or scenario correctly', maxMarks: 5 },
        { key: 'past_results', name: 'Past results', lookFor: 'Specific outcomes with numbers, not just duties', maxMarks: 5 },
        { key: 'tools_systems', name: 'Tools & systems', lookFor: 'Excel, ERP, AutoCAD or role software as relevant', maxMarks: 5 },
      ],
    },
    {
      key: 'operational',
      order: 3,
      name: 'Operational (Ops head)',
      interviewerRole: 'Operations head',
      focus: 'Execution, coordination, ownership, integrity and culture fit',
      maxMarks: 20,
      passMark: 12,
      criteria: [
        { key: 'execution_planning', name: 'Execution & planning', lookFor: 'Plans work, tracks timelines, follows to closure', maxMarks: 5 },
        { key: 'coordination', name: 'Coordination', lookFor: 'Handles site staff, vendors, consultants and clients', maxMarks: 5 },
        { key: 'ownership', name: 'Ownership & accountability', lookFor: 'Owns mistakes, escalates on time, documents decisions', maxMarks: 5 },
        { key: 'integrity_culture', name: 'Integrity & culture fit', lookFor: 'Consistent story, honest answers, matches our values', maxMarks: 5 },
      ],
    },
  ],
  finalDecision: { strongHireMin: 48, hireMin: 39 },
  directorDecisions: [
    { value: 'approve', label: 'Approve' },
    { value: 'approve_with_conditions', label: 'Approve with conditions' },
    { value: 'hold', label: 'Hold' },
    { value: 'reject', label: 'Reject' },
  ],
};

export function parseScores(raw: unknown): Record<string, any> {
  if (raw && typeof raw === 'object') return raw as Record<string, any>;
  try {
    const parsed = JSON.parse(String(raw || '{}'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function resolveRound(template: EvaluationTemplate, stage?: { name?: string | null; roundOrder?: number | null } | null): EvaluationRound {
  const name = String(stage?.name || '').toLowerCase();
  const byName = template.rounds.find((round) => {
    const short = round.name.toLowerCase();
    return name.includes(round.key) || name.includes(short) || (!!name && short.includes(name));
  });
  if (byName) return byName;
  const byOrder = template.rounds.find((round) => round.order === Number(stage?.roundOrder));
  return byOrder || template.rounds[Math.min(template.rounds.length, Math.max(1, Number(stage?.roundOrder) || 1)) - 1] || template.rounds[0];
}

export function roundTotalFromScores(raw: unknown): number | null {
  const parsed = parseScores(raw);
  if (Number.isFinite(Number(parsed.roundTotal))) return Number(parsed.roundTotal);
  if (parsed.criteria && typeof parsed.criteria === 'object') {
    const ratings = Object.values(parsed.criteria).map((cell: any) => Number(cell?.rating ?? cell));
    if (ratings.length && ratings.every((n) => Number.isFinite(n))) return ratings.reduce((sum, n) => sum + n, 0);
  }
  const legacy = [parsed.technical, parsed.communication].map(Number).filter((n) => Number.isFinite(n));
  if (legacy.length) return legacy.reduce((sum, n) => sum + n, 0);
  return null;
}

export function hireRecommendation(total: number, template: EvaluationTemplate = TEMPLATE_1): string {
  if (total >= template.finalDecision.strongHireMin) return 'Strong hire';
  if (total >= template.finalDecision.hireMin) return 'Hire';
  return 'Do not hire';
}

export function candidateSource(app: any): string {
  const submission = (app?.submissions || [])[0];
  if (!submission) return '';
  if (submission.consultancy?.name) return `Consultant · ${submission.consultancy.name}`;
  const source = String(submission.sourceType || '').replace(/_/g, ' ');
  return source;
}

export function averageRoundScore(evaluations: any[]): number | null {
  const totals = (evaluations || []).map((ev) => roundTotalFromScores(ev.scores)).filter((n): n is number => n != null);
  if (!totals.length) return null;
  return Math.round((totals.reduce((sum, n) => sum + n, 0) / totals.length) * 10) / 10;
}

export function candidateGrandTotal(app: any, template: EvaluationTemplate): { total: number | null; rounds: { round: EvaluationRound; score: number | null; result: string }[] } {
  const rounds = template.rounds.map((round) => {
    const interview = (app?.interviews || []).find((iv: any) => resolveRound(template, iv.stage).key === round.key && iv.status !== 'cancelled');
    const score = interview ? averageRoundScore(interview.evaluations || []) : null;
    let result = '—';
    if (score != null) result = score >= round.passMark ? 'P' : 'R';
    const recs = (interview?.evaluations || []).map((ev: any) => String(ev.recommendation || '').toLowerCase());
    if (recs.includes('hold')) result = 'H';
    if (recs.includes('reject') && score != null && score < round.passMark) result = 'R';
    return { round, score, result };
  });
  const scored = rounds.map((row) => row.score).filter((n): n is number => n != null);
  const total = scored.length === template.rounds.length ? Math.round(scored.reduce((sum, n) => sum + n, 0) * 10) / 10 : (scored.length ? Math.round(scored.reduce((sum, n) => sum + n, 0) * 10) / 10 : null);
  return { total, rounds };
}
