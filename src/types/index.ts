export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export type HttpMethod = (typeof METHODS)[number];

export interface KeyValue { key: string; value: string; enabled: boolean }

export interface AuthConfig {
  type: 'none' | 'bearer' | 'basic';
  token?: string;
  username?: string;
  password?: string;
}

export interface APIRequest {
  method: HttpMethod;
  url: string;
  params: KeyValue[];
  headers: KeyValue[];
  body: string;
  auth: AuthConfig;
}

export interface APIResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  rawBody: string;
  json: unknown;
  isJson: boolean;
  timeMs: number;
  sizeBytes: number;
  url: string;
}

export type ApiErrorKind = 'network' | 'timeout' | 'cancelled' | 'invalid-url' | 'invalid-body';
export type ApiResult =
  | { ok: true; response: APIResponse }
  | { ok: false; kind: ApiErrorKind; message: string; timeMs: number };

export type JsonType = 'string' | 'number' | 'boolean' | 'object' | 'array' | 'null';

/** Declarative assertion. Data only, so nothing imported or stored is ever executed. */
export type AssertionSpec =
  | { type: 'status'; expected: number }
  | { type: 'errorStatus' }
  | { type: 'responseTime'; maxMs: number }
  | { type: 'json' }
  | { type: 'bodyType'; expected: JsonType }
  | { type: 'propertyExists'; path: string }
  | { type: 'propertyType'; path: string; expected: JsonType }
  | { type: 'propertyEquals'; path: string; expected: unknown }
  | { type: 'notEmpty'; path: string }
  | { type: 'arrayLength'; expected: number }
  | { type: 'header'; name: string; contains: string }
  | { type: 'structure'; shape: Record<string, JsonType>; each?: boolean };

export interface AssertionResult {
  name: string;
  expected: string;
  actual: string;
  result: 'PASS' | 'FAIL';
  error?: string;
}

export type Priority = 'High' | 'Medium' | 'Low';
export type TestStatus = 'Pass' | 'Fail' | 'Blocked' | 'Not Run';
export const CATEGORIES = ['Positive', 'Negative', 'Validation', 'Header', 'Performance', 'QA Rule'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface TestCase {
  id: string;
  module: string;
  scenario: string;
  category: Category;
  preconditions: string;
  steps: string;
  testData: string;
  expectedResult: string;
  actualResult: string;
  priority: Priority;
  status: TestStatus;
  request: APIRequest;
  assertions: AssertionSpec[];
}

export interface TestExecution {
  id: string;
  testCaseId: string;
  scenario: string;
  method: HttpMethod;
  endpoint: string;
  executedAt: string;
  statusCode: number | null;
  timeMs: number;
  sizeBytes: number;
  expectedResult: string;
  actualResult: string;
  status: Exclude<TestStatus, 'Not Run'>;
  assertions: AssertionResult[];
  requestBody: string;
  responseHeaders: Record<string, string>;
  responseBody: string;
}

export interface RequestLog {
  id: string;
  method: HttpMethod;
  url: string;
  statusCode: number | null;
  timeMs: number;
  at: string;
  error?: string;
}

export const SEVERITIES = ['Critical', 'High', 'Medium', 'Low'] as const;
export const BUG_PRIORITIES = ['P1', 'P2', 'P3', 'P4'] as const;
export const BUG_STATUSES = ['Open', 'In Progress', 'Fixed', 'Retest', 'Closed', 'Rejected'] as const;

export interface BugReport {
  id: string;
  title: string;
  module: string;
  environment: string;
  preconditions: string;
  steps: string;
  expectedResult: string;
  actualResult: string;
  severity: (typeof SEVERITIES)[number];
  priority: (typeof BUG_PRIORITIES)[number];
  status: (typeof BUG_STATUSES)[number];
  reportedAt: string;
  evidence: string;
  screenshot?: string;
  testCaseId: string;
  executionId?: string;
}

export interface SavedRequest { id: string; name: string; folder: string; request: APIRequest }
export interface Collection { id: string; name: string; requests: SavedRequest[] }

export interface Settings { baseUrl: string; timeoutMs: number; theme: 'light' | 'dark' }

export interface AppData {
  testCases: TestCase[];
  executions: TestExecution[];
  bugs: BugReport[];
  collections: Collection[];
  requestLog: RequestLog[];
  settings: Settings;
}
