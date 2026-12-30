import type { TestCase, TestExecution } from '../types';
import { uid } from '../utils';
import { sendRequest, type SendOptions } from './apiClient';
import { runAssertion } from './assertions';

/** Returns null when the user cancels, so a cancelled run is never recorded as a result. */
export async function executeTestCase(tc: TestCase, opts: SendOptions): Promise<TestExecution | null> {
  const result = await sendRequest(tc.request, { ...opts, allowInvalidBody: true });
  if (!result.ok && result.kind === 'cancelled') return null;

  const base = {
    id: uid('EXE'), testCaseId: tc.id, scenario: tc.scenario, method: tc.request.method,
    executedAt: new Date().toISOString(), expectedResult: tc.expectedResult, requestBody: tc.request.body,
  };
  if (!result.ok) {
    return {
      ...base, endpoint: tc.request.url, statusCode: null, timeMs: result.timeMs, sizeBytes: 0,
      actualResult: result.message, status: 'Blocked', assertions: [], responseHeaders: {}, responseBody: '',
    };
  }
  const r = result.response;
  const assertions = tc.assertions.map((a) => runAssertion(r, a));
  const failed = assertions.filter((a) => a.result === 'FAIL');
  const status = assertions.length === 0 ? 'Blocked' : failed.length ? 'Fail' : 'Pass';
  const summary = assertions.length === 0
    ? 'No assertions defined, so nothing was verified.'
    : failed.length
      ? failed.map((a) => a.error).join('; ')
      : `All ${assertions.length} assertions passed.`;
  return {
    ...base, endpoint: r.url, statusCode: r.status, timeMs: r.timeMs, sizeBytes: r.sizeBytes,
    actualResult: `HTTP ${r.status}. ${summary}`, status, assertions, responseHeaders: r.headers,
    responseBody: r.rawBody.length > 4000 ? `${r.rawBody.slice(0, 4000)}\n… (truncated for storage)` : r.rawBody,
  };
}
