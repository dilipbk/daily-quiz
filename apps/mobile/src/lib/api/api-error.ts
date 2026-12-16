export interface Answered {
  readonly status?: number | undefined;
  readonly retryAfterSeconds?: number | undefined;
  readonly requestId?: string | undefined;
}

/**
 * The one error the client throws. `code` is a problem's, or the client's own: `network_error`,
 * `timeout`, `aborted`, `invalid_response` or `secure_store_unavailable`. It never holds a request's
 * body or headers, or the error underneath, since any of them could carry a secret (SEC-02).
 */
export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly code: string;
  readonly status: number | undefined;
  readonly retryAfterSeconds: number | undefined;
  readonly requestId: string | undefined;

  constructor(code: string, message: string, answered?: Answered) {
    super(message);
    this.code = code;
    this.status = answered?.status;
    this.retryAfterSeconds = answered?.retryAfterSeconds;
    this.requestId = answered?.requestId;
  }
}
