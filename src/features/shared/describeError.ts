import { ProviderError } from '../../providers/errors';

/** One plain sentence saying what failed and what the user can do instead. */
export function describeError(error: unknown, service: string, fallback: string): string {
  if (error instanceof ProviderError) {
    switch (error.kind) {
      case 'network':
        return `Couldn't reach the ${service}. Check your connection, or ${fallback}.`;
      case 'http':
        return `The ${service} returned an error (${error.message}). Try again later, or ${fallback}.`;
      case 'rate-limited':
        return `The ${service} is getting too many requests. Wait a minute, or ${fallback}.`;
      case 'invalid-response':
        return `The ${service} sent an answer this app doesn't understand. Try again later, or ${fallback}.`;
      case 'aborted':
        return 'Cancelled.';
    }
  }
  return `Something went wrong with the ${service}. Try again, or ${fallback}.`;
}

export function isAbort(error: unknown): boolean {
  return error instanceof ProviderError && error.kind === 'aborted';
}
