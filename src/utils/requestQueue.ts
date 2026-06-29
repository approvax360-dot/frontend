/**
 * Request Queue - prevents overwhelming the API with too many concurrent requests
 */

interface QueuedRequest {
  fn: () => Promise<any>;
  resolve: (value: any) => void;
  reject: (error: any) => void;
}

class RequestQueue {
  private queue: QueuedRequest[] = [];
  private activeRequests = 0;
  // Browsers already cap concurrent connections per host (~6). A higher ceiling
  // here lets dashboards fire their ~13 calls in parallel instead of serially.
  private maxConcurrent = 8;
  // No artificial inter-request delay: it added ~2.5s of dead time to dashboards
  // while masking (not fixing) backend latency. Backpressure now comes from the
  // server (rate limiter) and the browser's own connection pool.
  private minDelay = 0;
  private lastRequestTime = 0;

  async add<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push({ fn, resolve, reject });
      this.processQueue();
    });
  }

  private async processQueue() {
    if (this.activeRequests >= this.maxConcurrent || this.queue.length === 0) {
      return;
    }

    // Ensure minimum delay between requests
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    if (timeSinceLastRequest < this.minDelay) {
      await new Promise(resolve => setTimeout(resolve, this.minDelay - timeSinceLastRequest));
    }

    const request = this.queue.shift();
    if (!request) return;

    this.activeRequests++;
    this.lastRequestTime = Date.now();

    try {
      const result = await request.fn();
      request.resolve(result);
    } catch (error) {
      request.reject(error);
    } finally {
      this.activeRequests--;
      this.processQueue();
    }
  }
}

export const requestQueue = new RequestQueue();

































