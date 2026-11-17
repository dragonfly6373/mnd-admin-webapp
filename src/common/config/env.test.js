import { describe, expect, it } from 'vitest';
import { readApiConfig } from './env.js';

describe('readApiConfig', () => {
  it('defaults to the same-origin /api path', () => {
    expect(readApiConfig({})).toEqual({ baseUrl: '/api' });
    expect(readApiConfig({ VITE_API_BASE_URL: '  ' })).toEqual({ baseUrl: '/api' });
  });

  it('uses VITE_API_BASE_URL without trailing slashes', () => {
    expect(readApiConfig({ VITE_API_BASE_URL: 'https://gateway.example.test/v1/' })).toEqual({
      baseUrl: 'https://gateway.example.test/v1',
    });
  });
});
