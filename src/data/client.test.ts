import { describe, expect, it, vi } from 'vitest';
import { fetchEntry, ProxyRequestError } from './client';

function mockFetch(response: Response): typeof fetch {
  return vi.fn(async () => response) as unknown as typeof fetch;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('fetchEntry (proxy client)', () => {
  it('validates a 200 entry body with zod and returns it', async () => {
    const entry = await fetchEntry(5, mockFetch(jsonResponse({ id: 5, name: 'X' })));
    expect(entry.id).toBe(5);
  });

  it('maps a zod validation failure to unavailable_source without saving data', async () => {
    const promise = fetchEntry(5, mockFetch(jsonResponse({ wrong: true })));
    await expect(promise).rejects.toMatchObject({
      code: 'unavailable_source',
      status: 200,
      route: '/api/entry/5/',
    });
  });

  it('passes through proxy error codes from the {error} body', async () => {
    await expect(
      fetchEntry(5, mockFetch(jsonResponse({ error: 'not_found' }, 404))),
    ).rejects.toMatchObject({ code: 'not_found', status: 404 });
    await expect(
      fetchEntry(
        5,
        mockFetch(jsonResponse({ error: 'private_or_unavailable' }, 403)),
      ),
    ).rejects.toMatchObject({ code: 'private_or_unavailable', status: 403 });
  });

  it('falls back to status mapping when the error body is not JSON', async () => {
    const response = new Response('oops', { status: 502 });
    await expect(fetchEntry(5, mockFetch(response))).rejects.toMatchObject({
      code: 'unavailable_source',
    });
  });

  it('captures Retry-After on rate_limited', async () => {
    const response = new Response(JSON.stringify({ error: 'rate_limited' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', 'Retry-After': '17' },
    });
    const error = await fetchEntry(5, mockFetch(response)).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ProxyRequestError);
    expect((error as ProxyRequestError).code).toBe('rate_limited');
    expect((error as ProxyRequestError).retryAfterSeconds).toBe(17);
  });

  it('maps a network failure to unavailable_source', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('down');
    }) as unknown as typeof fetch;
    await expect(fetchEntry(5, fetchImpl)).rejects.toMatchObject({
      code: 'unavailable_source',
    });
  });
});
