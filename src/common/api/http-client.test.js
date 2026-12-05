import { describe, expect, it, vi } from 'vitest';
import { ApiErrorCode, ApiRequestError, ErrorKind } from './api-error.js';
import { createHttpClient } from './http-client.js';

// Responses shaped like mnd-store-api ApiResponse / ApiExceptionHandler output.
function envelope(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'req-from-server', ...headers },
  });
}
const failure = (status, errors) => envelope(status, { data: null, meta: null, errors });

function setup({ response, token = null, onUnauthorized, onForbidden } = {}) {
  const fetchImpl = vi.fn(async () => (typeof response === 'function' ? response() : response));
  const client = createHttpClient({
    baseUrl: '/api/',
    getAccessToken: () => token,
    onUnauthorized,
    onForbidden,
    fetchImpl,
    createRequestId: () => 'req-123',
  });
  const lastCall = () => {
    const [url, init] = fetchImpl.mock.calls.at(-1);
    return { url, init, headers: init.headers };
  };
  return { client, fetchImpl, lastCall };
}

async function rejection(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected the request to fail');
}

describe('createHttpClient: requests', () => {
  it('builds the URL from baseUrl, path and query (skipping null/undefined, repeating arrays)', async () => {
    const { client, lastCall } = setup({ response: envelope(200, { data: [], meta: null, errors: [] }) });
    await client.get('/keys', { query: { page: 2, status: ['a', 'b'], q: undefined, cursor: null } });
    expect(lastCall().url).toBe('/api/keys?page=2&status=a&status=b');
  });

  it('rejects paths that do not start with "/"', async () => {
    const { client } = setup({ response: envelope(200, { data: null, errors: [] }) });
    await expect(client.get('keys')).rejects.toThrow(TypeError);
  });

  it('sends JSON bodies, Accept, and a correlation X-Request-Id', async () => {
    const { client, lastCall } = setup({ response: envelope(200, { data: { id: 1 }, errors: [] }) });
    await client.post('/invites', { email: 'a@example.test' });
    const { init, headers } = lastCall();
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"email":"a@example.test"}');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('Accept')).toBe('application/json');
    expect(headers.get('X-Request-Id')).toBe('req-123');
  });

  it('attaches the in-memory access token as a Bearer credential, and nothing when signed out', async () => {
    const signedIn = setup({ token: 'user-token', response: envelope(200, { data: null, errors: [] }) });
    await signedIn.client.get('/keys');
    expect(signedIn.lastCall().headers.get('Authorization')).toBe('Bearer user-token');

    const signedOut = setup({ response: envelope(200, { data: null, errors: [] }) });
    await signedOut.client.get('/keys');
    expect(signedOut.lastCall().headers.has('Authorization')).toBe(false);
  });

  it('refuses to send secret API keys or secret-key headers from the browser', async () => {
    const withSecret = setup({ token: 'sk_0123abcd_secretvalue', response: envelope(200, { data: null, errors: [] }) });
    await expect(withSecret.client.get('/keys')).rejects.toThrow(/secret API key/);
    expect(withSecret.fetchImpl).not.toHaveBeenCalled();

    const withHeader = setup({ response: envelope(200, { data: null, errors: [] }) });
    await expect(withHeader.client.get('/keys', { headers: { 'X-Secret-Key': 'x' } })).rejects.toThrow(/secret credential header/);
    expect(withHeader.fetchImpl).not.toHaveBeenCalled();
  });

  it('an explicit Authorization header (challenge token) wins over the session token, still guarded', async () => {
    const challenge = setup({ token: 'session-token', response: envelope(200, { data: null, errors: [] }) });
    await challenge.client.post('/auth/mfa', { code: '123456' }, { headers: { Authorization: 'Bearer challenge-token' } });
    expect(challenge.lastCall().headers.get('Authorization')).toBe('Bearer challenge-token');

    const secret = setup({ response: envelope(200, { data: null, errors: [] }) });
    await expect(secret.client.get('/keys', { headers: { Authorization: 'Bearer sk_1_x' } })).rejects.toThrow(/secret API key/);
    expect(secret.fetchImpl).not.toHaveBeenCalled();
  });
});

describe('createHttpClient: success responses', () => {
  it('unwraps data and pagination meta from the envelope', async () => {
    const meta = { total: 41, page: 2, limit: 20 };
    const { client } = setup({ response: envelope(200, { data: [{ id: 'k1' }], meta, errors: [] }) });
    await expect(client.get('/keys')).resolves.toEqual({ data: [{ id: 'k1' }], meta });
  });

  it('returns empty data for 204 No Content', async () => {
    const { client } = setup({ response: new Response(null, { status: 204 }) });
    await expect(client.delete('/keys/k1')).resolves.toEqual({ data: null, meta: null });
  });

  it('treats a 2xx that is not a readable envelope as a server failure, not success', async () => {
    const { client } = setup({ response: new Response('<html>ok</html>', { status: 200, headers: { 'Content-Type': 'text/html' } }) });
    const error = await rejection(client.get('/keys'));
    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error.kind).toBe(ErrorKind.SERVER);
  });
});

describe('createHttpClient: failures', () => {
  it('401: unauthorized kind, notifies onUnauthorized once, keeps the request id', async () => {
    const onUnauthorized = vi.fn();
    const { client } = setup({
      onUnauthorized,
      token: 'session-1',
      response: failure(401, [{ code: ApiErrorCode.VALIDATION_ERROR, message: 'A valid bearer credential is required' }]),
    });
    const error = await rejection(client.get('/keys'));
    expect(error).toMatchObject({ kind: ErrorKind.UNAUTHORIZED, status: 401, requestId: 'req-from-server' });
    expect(error.message).toBe('A valid bearer credential is required');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).toHaveBeenCalledWith(error, { accessToken: 'session-1' });
  });

  it('the E20-T10 codes UNAUTHORIZED and FORBIDDEN give the same kinds as VALIDATION_ERROR (the app branches on the status)', async () => {
    const onUnauthorized = vi.fn();
    const onForbidden = vi.fn();
    const a = setup({ onUnauthorized, token: 's', response: failure(401, [{ code: ApiErrorCode.UNAUTHORIZED, message: 'A valid bearer credential is required' }]) });
    const e401 = await rejection(a.client.get('/keys'));
    expect(e401).toMatchObject({ kind: ErrorKind.UNAUTHORIZED, status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    const b = setup({ onForbidden, response: failure(403, [{ code: ApiErrorCode.FORBIDDEN, message: 'Access is denied' }]) });
    const e403 = await rejection(b.client.get('/keys'));
    expect(e403).toMatchObject({ kind: ErrorKind.FORBIDDEN, status: 403, formErrors: ['Access is denied'] });
    expect(e403.isStepUpRequired).toBe(false);
    expect(onForbidden).toHaveBeenCalledTimes(1);
  });

  it('403: forbidden kind, notifies onForbidden with method and path, and does not trigger the 401 session flow', async () => {
    const onUnauthorized = vi.fn();
    const onForbidden = vi.fn();
    const { client } = setup({ onUnauthorized, onForbidden, response: failure(403, [{ code: 'VALIDATION_ERROR', message: 'Access is denied' }]) });
    const error = await rejection(client.delete('/keys/k1', { query: { force: true } }));
    expect(error.kind).toBe(ErrorKind.FORBIDDEN);
    expect(error.isStepUpRequired).toBe(false);
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(onForbidden).toHaveBeenCalledTimes(1);
    expect(onForbidden).toHaveBeenCalledWith(error, { method: 'DELETE', path: '/keys/k1' });
  });

  it('only 403 notifies onForbidden', async () => {
    const onForbidden = vi.fn();
    const { client } = setup({ onForbidden, response: () => failure(404, [{ code: 'NOT_FOUND', message: 'No such key' }]) });
    await rejection(client.get('/keys/k1'));
    expect(onForbidden).not.toHaveBeenCalled();
  });

  it('403 STEP_UP_REQUIRED is distinguishable from a plain denial (ADR-029)', async () => {
    const { client } = setup({ response: failure(403, [{ code: 'STEP_UP_REQUIRED', message: 'Step-up verification is required' }]) });
    const error = await rejection(client.post('/keys', {}));
    expect(error.isStepUpRequired).toBe(true);
  });

  it('400 field validation: parses "<path>: <reason>" into fieldErrors, keeps the rest form-level', async () => {
    const { client } = setup({
      response: failure(400, [
        { code: 'VALIDATION_ERROR', message: 'email: must be a well-formed email address' },
        { code: 'VALIDATION_ERROR', message: 'orders[1].action: has an unsupported value' },
        { code: 'VALIDATION_ERROR', message: 'email: must not be blank' },
        { code: 'VALIDATION_ERROR', message: 'Request body is not valid JSON' },
      ]),
    });
    const error = await rejection(client.post('/invites', {}));
    expect(error.kind).toBe(ErrorKind.VALIDATION);
    expect(error.fieldErrors).toEqual({
      email: ['must be a well-formed email address', 'must not be blank'],
      'orders[1].action': ['has an unsupported value'],
    });
    expect(error.formErrors).toEqual(['Request body is not valid JSON']);
  });

  it('400: a structured `field` property (requested from the backend) takes precedence', async () => {
    const { client } = setup({ response: failure(400, [{ code: 'VALIDATION_ERROR', field: 'name', message: 'is required' }]) });
    const error = await rejection(client.post('/invites', {}));
    expect(error.fieldErrors).toEqual({ name: ['is required'] });
  });

  it('422 domain rule: unprocessable kind, message stays form-level (not parsed as a field)', async () => {
    const { client } = setup({ response: failure(422, [{ code: 'VALIDATION_ERROR', message: 'Survey: the schedule has ended' }]) });
    const error = await rejection(client.post('/surveys/s1/resume', {}));
    expect(error.kind).toBe(ErrorKind.UNPROCESSABLE);
    expect(error.fieldErrors).toEqual({});
    expect(error.formErrors).toEqual(['Survey: the schedule has ended']);
  });

  it.each([
    [404, ErrorKind.NOT_FOUND],
    [409, ErrorKind.CONFLICT],
    [410, ErrorKind.CONFLICT],
    [429, ErrorKind.RATE_LIMITED],
    [418, ErrorKind.HTTP],
    [500, ErrorKind.SERVER],
    [503, ErrorKind.SERVER],
  ])('%i maps to kind "%s"', async (status, kind) => {
    const { client } = setup({ response: failure(status, [{ code: 'INTERNAL_ERROR', message: 'x' }]) });
    expect((await rejection(client.get('/x'))).kind).toBe(kind);
  });

  it('5xx without an envelope (e.g. a gateway HTML page) is still a server failure', async () => {
    const { client } = setup({ response: new Response('<h1>Bad Gateway</h1>', { status: 502, headers: { 'Content-Type': 'text/html' } }) });
    const error = await rejection(client.get('/keys'));
    expect(error).toMatchObject({ kind: ErrorKind.SERVER, status: 502, errors: [] });
  });

  it('network failure (no response): network kind with the original cause', async () => {
    const cause = new TypeError('Failed to fetch');
    const { client } = setup({ response: () => { throw cause; } });
    const error = await rejection(client.get('/keys'));
    expect(error).toMatchObject({ kind: ErrorKind.NETWORK, status: null });
    expect(error.cause).toBe(cause);
  });

  it('aborts are rethrown unchanged so the query layer can treat them as cancellation', async () => {
    const abort = new DOMException('The operation was aborted.', 'AbortError');
    const { client } = setup({ response: () => { throw abort; } });
    await expect(client.get('/keys')).rejects.toBe(abort);
  });
});

describe('binary downloads', () => {
  it('returns the file as a blob with the headers, and still maps failures to errors', async () => {
    const ok = setup({ response: new Response('a,b\n1,2\n', { status: 200, headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="x.csv"' } }), token: 't' });
    const { data, headers } = await ok.client.get('/files/x.csv', { binary: true });
    expect(await data.text()).toBe('a,b\n1,2\n');
    expect(headers.get('Content-Disposition')).toContain('x.csv');
    expect(ok.lastCall().headers.get('Accept')).toBe('*/*');
    expect(ok.lastCall().headers.get('Authorization')).toBe('Bearer t');

    const bad = setup({ response: failure(400, [{ code: 'VALIDATION_FAILED', message: 'too many' }]) });
    await expect(bad.client.get('/files/x.csv', { binary: true })).rejects.toBeInstanceOf(ApiRequestError);
  });
});

describe('multipart uploads', () => {
  it('sends a FormData body as is, without a JSON content type, and keeps the bearer token', async () => {
    const created = setup({ response: envelope(201, { data: { id: 'p1' }, meta: null }), token: 't' });
    const form = new FormData();
    form.append('file', new Blob(['x'], { type: 'image/png' }), 'a.png');
    form.append('caption', 'Front');
    const { data } = await created.client.post('/stores/s1/photos', form);
    expect(data).toEqual({ id: 'p1' });
    expect(created.lastCall().init.body).toBe(form);
    expect(created.lastCall().headers.get('Content-Type')).toBeNull();
    expect(created.lastCall().headers.get('Authorization')).toBe('Bearer t');
  });
});

describe('conditional reads (If-None-Match)', () => {
  it('answers 304 as "not modified" without a body instead of an error, and sends the header', async () => {
    let sent = null;
    const client = createHttpClient({
      baseUrl: '/api',
      fetchImpl: async (_url, init) => {
        sent = init.headers.get('If-None-Match');
        return new Response(null, { status: 304 });
      },
    });
    const result = await client.get('/stores/s1/warehouse/fulfillments/f1', { headers: { 'If-None-Match': 'W/"PLANNED:0:1"' } });
    expect(sent).toBe('W/"PLANNED:0:1"');
    expect(result).toEqual({ data: undefined, meta: null, notModified: true });
  });
});
