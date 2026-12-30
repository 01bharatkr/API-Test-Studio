import { isAssertionSpec } from '../../services/assertions';
import type { AssertionSpec } from '../../types';

export const stringifyAssertions = (a: AssertionSpec[]) => `[\n${a.map((x) => `  ${JSON.stringify(x)}`).join(',\n')}\n]`;

export function parseAssertions(text: string): { value: AssertionSpec[]; error: string } {
  if (!text.trim()) return { value: [], error: '' };
  try {
    const x: unknown = JSON.parse(text);
    if (!Array.isArray(x)) return { value: [], error: 'Assertions must be a JSON array' };
    const bad = x.findIndex((a) => !isAssertionSpec(a));
    return bad >= 0 ? { value: [], error: `Assertion ${bad + 1} is not a supported assertion` } : { value: x as AssertionSpec[], error: '' };
  } catch (e) {
    return { value: [], error: `Invalid JSON: ${(e as Error).message}` };
  }
}

export const ASSERTION_HELP = 'Types: status {expected}, errorStatus, responseTime {maxMs}, json, bodyType {expected}, propertyExists {path}, propertyType {path, expected}, propertyEquals {path, expected}, notEmpty {path}, arrayLength {expected}, header {name, contains}, structure {shape, each}.';
