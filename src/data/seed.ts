import type { AssertionSpec, Category, Collection, HttpMethod, JsonType, Priority, Settings, TestCase } from '../types';
import { METHODS } from '../types';
import { emptyRequest } from '../utils';

export const DEFAULT_SETTINGS: Settings = {
  baseUrl: 'https://jsonplaceholder.typicode.com', timeoutMs: 10000, theme: 'light',
};

const SHAPE: Record<string, JsonType> = { userId: 'number', id: 'number', title: 'string', body: 'string' };
const status = (expected: number): AssertionSpec => ({ type: 'status', expected });
const equals = (path: string, expected: unknown): AssertionSpec => ({ type: 'propertyEquals', path, expected });
const json: AssertionSpec = { type: 'json' };
const jsonHeader: AssertionSpec = { type: 'header', name: 'content-type', contains: 'application/json' };

const created = { title: 'API Testing Project', body: 'Testing POST API using API Test Studio', userId: 1 };
const replaced = { id: 1, title: 'Updated API Testing Title', body: 'Testing complete post replacement using PUT', userId: 1 };
const patched = { title: 'Partially Updated Post Title' };

type Row = [string, Category, Priority, HttpMethod, string, string, string, AssertionSpec[]];
const text = (o: unknown) => JSON.stringify(o, null, 2);

const ROWS: Row[] = [
  ['Retrieve all posts', 'Positive', 'High', 'GET', '/posts', '', '200 with an array of 100 posts',
    [status(200), json, { type: 'bodyType', expected: 'array' }, { type: 'arrayLength', expected: 100 }, jsonHeader]],
  ['Every post has valid userId, id, title and body', 'Validation', 'High', 'GET', '/posts', '', 'All items match the post schema',
    [status(200), { type: 'structure', shape: SHAPE, each: true }]],
  ['Retrieve a single post', 'Positive', 'High', 'GET', '/posts/1', '', '200 with post 1',
    [status(200), json, { type: 'bodyType', expected: 'object' }, equals('id', 1), { type: 'structure', shape: SHAPE }, { type: 'notEmpty', path: 'title' }]],
  ['Single post returns a JSON Content-Type', 'Header', 'Medium', 'GET', '/posts/1', '', 'Content-Type is application/json',
    [status(200), jsonHeader]],
  ['Single post responds within 2 seconds', 'Performance', 'Medium', 'GET', '/posts/1', '', 'Response time is at most 2000 ms',
    [status(200), { type: 'responseTime', maxMs: 2000 }]],
  ['Filter posts by userId', 'Positive', 'Medium', 'GET', '/posts?userId=1', '', '200 with the 10 posts of user 1',
    [status(200), { type: 'arrayLength', expected: 10 }, equals('0.userId', 1), equals('9.userId', 1)]],
  ['Non-existent post ID returns 404', 'Negative', 'High', 'GET', '/posts/101', '', '404 Not Found', [status(404)]],
  ['Non-numeric post ID returns 404', 'Negative', 'Medium', 'GET', '/posts/abc', '', '404 Not Found', [status(404)]],
  ['Create a post', 'Positive', 'High', 'POST', '/posts', text(created), '201 echoing the data with a generated ID (simulated, not saved)',
    [status(201), json, { type: 'propertyType', path: 'id', expected: 'number' }, equals('title', created.title),
      equals('body', created.body), equals('userId', 1), { type: 'structure', shape: SHAPE }]],
  ['Unsupported method on a single post (POST /posts/1)', 'Negative', 'Low', 'POST', '/posts/1', text(created), 'Request is rejected with 404', [status(404)]],
  ['Malformed JSON body is not accepted', 'Negative', 'Medium', 'POST', '/posts', '{"title": "broken",', 'Request is rejected with an error status; no resource is created', [{ type: 'errorStatus' }]],
  ['QA rule: missing required fields should be rejected', 'QA Rule', 'High', 'POST', '/posts', '{}', 'A strict API returns 400. A permissive mock may accept it, which shows here as a FAIL.', [status(400)]],
  ['QA rule: wrong data types should be rejected', 'QA Rule', 'Medium', 'POST', '/posts', text({ title: 123, body: false, userId: 'one' }), 'A strict API returns 400. A permissive mock may accept it, which shows here as a FAIL.', [status(400)]],
  ['Replace a post with PUT', 'Positive', 'High', 'PUT', '/posts/1', text(replaced), '200 echoing the replacement data',
    [status(200), json, equals('id', 1), equals('title', replaced.title), equals('body', replaced.body), equals('userId', 1)]],
  ['PUT on a non-existent post', 'Negative', 'Medium', 'PUT', '/posts/101', text({ ...replaced, id: 101 }), 'Request is rejected with an error status', [{ type: 'errorStatus' }]],
  ['Partially update a post title', 'Positive', 'High', 'PATCH', '/posts/1', text(patched), '200, new title, other fields kept',
    [status(200), equals('id', 1), equals('title', patched.title), { type: 'structure', shape: SHAPE }]],
  ['Delete a post', 'Positive', 'High', 'DELETE', '/posts/1', '', '200 with an empty object (simulated, not removed)',
    [status(200), json, equals('', {})]],
  ['QA rule: deleting a missing post should return 404', 'QA Rule', 'Low', 'DELETE', '/posts/9999', '', 'A strict API returns 404. A permissive mock may accept it, which shows here as a FAIL.', [status(404)]],
];

export const seedTestCases = (): TestCase[] =>
  ROWS.map(([scenario, category, priority, method, url, body, expectedResult, assertions], i) => ({
    id: `TC-${String(i + 1).padStart(3, '0')}`, module: 'Posts API', scenario, category, priority,
    preconditions: 'Network access to the configured API base URL.',
    steps: `1. Send ${method} ${url}${body ? ' with the test data as JSON body' : ''}.\n2. Inspect status, headers and body.\n3. Evaluate each assertion.`,
    testData: body || 'None', expectedResult, actualResult: '', status: 'Not Run',
    request: { ...emptyRequest(method, url), body }, assertions,
  }));

export const DEFAULT_COLLECTION_NAME = 'REST API Testing - JSONPlaceholder';
export const folderFor = (m: HttpMethod) => `${m} Requests`;

export const seedCollections = (): Collection[] => {
  const cases = seedTestCases();
  return [{
    id: 'COL-DEFAULT', name: DEFAULT_COLLECTION_NAME,
    requests: METHODS.flatMap((m) =>
      cases.filter((c) => c.request.method === m && c.category === 'Positive').map((c) => ({
        id: `REQ-${c.id}`, name: c.scenario, folder: folderFor(m), request: c.request,
      }))),
  }];
};
