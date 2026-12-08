export type ProviderErrorKind = 'network' | 'http' | 'invalid-response' | 'aborted';

/** The only error type providers throw: callers branch on `kind`, never on message text. */
export class ProviderError extends Error {
  override readonly name = 'ProviderError';
  readonly kind: ProviderErrorKind;

  constructor(kind: ProviderErrorKind, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.kind = kind;
  }
}
