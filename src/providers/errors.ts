export type ProviderErrorKind =
  'network' | 'http' | 'rate-limited' | 'invalid-response' | 'aborted';

/** The only error type providers throw: callers branch on `kind`, never on message text. */
export class ProviderError extends Error {
  override readonly name = 'ProviderError';
  readonly kind: ProviderErrorKind;
  /** `rate-limited` only: asking again before then fails too. */
  readonly retryAt: Date | undefined;

  constructor(
    kind: ProviderErrorKind,
    message: string,
    options?: { cause?: unknown; retryAt?: Date },
  ) {
    super(message, options);
    this.kind = kind;
    this.retryAt = options?.retryAt;
  }
}
