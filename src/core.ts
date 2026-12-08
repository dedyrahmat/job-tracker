import '../core/jobdesk-core.js';
import type { Core } from '../core/jobdesk-core';

export type * from '../core/jobdesk-core';
export const JT = (globalThis as unknown as { JT: Core }).JT;
