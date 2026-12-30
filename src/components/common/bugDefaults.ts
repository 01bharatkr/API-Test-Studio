import type { BugReport, TestExecution } from '../../types';

export const blankBug = (): BugReport => ({
  id: '', title: '', module: 'Posts API', environment: `Browser: ${navigator.userAgent}`, preconditions: '', steps: '',
  expectedResult: '', actualResult: '', severity: 'Medium', priority: 'P3', status: 'Open',
  reportedAt: new Date().toISOString(), evidence: '', testCaseId: '',
});

export const bugFromExecution = (e: TestExecution): BugReport => ({
  ...blankBug(),
  title: `${e.method} ${e.testCaseId}: ${e.scenario} failed`,
  environment: `API: ${e.endpoint}\nBrowser: ${navigator.userAgent}`,
  preconditions: 'Network access to the API.',
  steps: `1. Send ${e.method} ${e.endpoint}${e.requestBody ? `\n   Body: ${e.requestBody}` : ''}\n2. Compare the response with the expected result.`,
  expectedResult: e.expectedResult,
  actualResult: e.actualResult,
  evidence: `Execution ${e.id}, HTTP ${e.statusCode}\n${e.responseBody.slice(0, 1000)}`,
  testCaseId: e.testCaseId,
  executionId: e.id,
});
