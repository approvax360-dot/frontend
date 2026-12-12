type PerfListener = () => void;

export type PerfSample = {
  label: string;
  ms: number;
  at: number;
  ok: boolean;
};

const MAX_HISTORY = 24;
const MAX_ROLLING = 12;

class PerfTracker {
  lastMs: number | null = null;
  lastLabel = 'idle';
  lastOk = true;
  inFlight = 0;
  history: PerfSample[] = [];
  private rolling: number[] = [];
  private listeners = new Set<PerfListener>();

  subscribe(listener: PerfListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  begin() {
    this.inFlight += 1;
    this.emit();
    return performance.now();
  }

  /** Drop an in-flight mark without recording (e.g. before a retry). */
  cancel() {
    this.inFlight = Math.max(0, this.inFlight - 1);
    this.emit();
  }

  end(startedAt: number, label: string, ok = true) {
    const ms = Math.max(0, Math.round(performance.now() - startedAt));
    this.lastMs = ms;
    this.lastLabel = label;
    this.lastOk = ok;
    this.inFlight = Math.max(0, this.inFlight - 1);
    this.rolling.push(ms);
    if (this.rolling.length > MAX_ROLLING) this.rolling.shift();
    this.history.unshift({ label, ms, at: Date.now(), ok });
    if (this.history.length > MAX_HISTORY) this.history.pop();
    this.emit();
    return ms;
  }

  get avgMs(): number | null {
    if (this.rolling.length === 0) return null;
    const sum = this.rolling.reduce((a, b) => a + b, 0);
    return Math.round(sum / this.rolling.length);
  }

  /** green < 250 · amber < 700 · red otherwise */
  tone(ms: number | null = this.lastMs): 'idle' | 'good' | 'ok' | 'slow' {
    if (ms == null) return 'idle';
    if (!this.lastOk) return 'slow';
    if (ms < 250) return 'good';
    if (ms < 700) return 'ok';
    return 'slow';
  }
}

export const perfTracker = new PerfTracker();

export function shortApiLabel(method?: string, url?: string): string {
  const m = (method || 'GET').toUpperCase();
  if (!url) return m;
  try {
    const path = url.startsWith('http') ? new URL(url).pathname : url.split('?')[0];
    const clean = path.replace(/^\/api/, '') || '/';
    return `${m} ${clean}`;
  } catch {
    return `${m} ${url}`;
  }
}
