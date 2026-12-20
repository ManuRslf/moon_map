import { config } from 'zod';

/**
 * zod speeds itself up by generating code, which the site's security policy forbids (no
 * `unsafe-eval`). It would notice and fall back, but each try is reported as a violation. Import
 * this before any module that defines a schema.
 */
config({ jitless: true });
