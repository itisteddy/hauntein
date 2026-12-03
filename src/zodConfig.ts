import { z } from 'zod';

/**
 * Must be imported before any module that parses a schema. zod's JIT probes `Function('')`, which our
 * CSP (script-src 'self', no 'unsafe-eval') blocks and Chrome reports as a ContentSecurityPolicyIssue.
 * Interpreted parsing is plenty fast for our small payloads.
 */
z.config({ jitless: true });
