/**
 * Embeds decision text inside discussionNotes using existing session PATCH API.
 * Format is stable and stripped before showing the discussion textarea.
 */

const DECISION_START = '[DECISION]';
const DECISION_END = '[/DECISION]';

const DECISION_BLOCK_RE = new RegExp(
  `${DECISION_START}[\\s\\S]*?${DECISION_END}\\n?`,
  'g',
);

export function parseSessionNotes(raw?: string | null): {
  decision: string;
  discussionNotes: string;
} {
  if (!raw) return { decision: '', discussionNotes: '' };

  const startIdx = raw.indexOf(DECISION_START);
  const endIdx = raw.indexOf(DECISION_END);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return { decision: '', discussionNotes: raw };
  }

  const decision = raw
    .slice(startIdx + DECISION_START.length, endIdx)
    .trim();

  const discussionNotes = raw
    .slice(0, startIdx)
    .concat(raw.slice(endIdx + DECISION_END.length))
    .trim();

  return { decision, discussionNotes };
}

export function composeSessionNotes(decision: string, discussionNotes: string): string {
  const notes = discussionNotes.trim();
  const dec = decision.trim();
  if (!dec) return notes;
  const block = `${DECISION_START}\n${dec}\n${DECISION_END}`;
  return notes ? `${block}\n\n${notes}` : block;
}

export function stripDecisionBlock(raw?: string | null): string {
  if (!raw) return '';
  return raw.replace(DECISION_BLOCK_RE, '').trim();
}
