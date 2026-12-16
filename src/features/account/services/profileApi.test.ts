import { setAccessToken, setApiBaseUrl } from '../../../shared/api/apiClient';
import { profileApi } from './profileApi';

function mockJsonResponse(status: number, body?: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: () => 'application/json',
    },
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

describe('profileApi', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setApiBaseUrl('http://49.13.70.253:9988/api/v1');
    setAccessToken('user-token');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('fetches and updates authenticated user profile via /auth/me', async () => {
    const user = {
      id: 'u1',
      name: 'Aman Sharma',
      email: 'aman@example.com',
      phone: '9876543210',
      role: 'customer',
      vendorId: null,
    };

    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(mockJsonResponse(200, user))
      .mockResolvedValueOnce(
        mockJsonResponse(200, { ...user, name: 'Aman Kumar', email: 'aman.k@example.com' }),
      );

    globalThis.fetch = fetchMock;

    const me = await profileApi.getProfile();
    expect(me.name).toBe('Aman Sharma');

    const updated = await profileApi.updateProfile({
      name: '  Aman Kumar ',
      email: 'AMAN.K@Example.com',
      phoneToken: 'phone-token-123',
      currentPassword: 'Password123',
      gender: 'male',
    });
    expect(updated.name).toBe('Aman Kumar');
    expect(fetchMock.mock.calls[1][0]).toBe('http://49.13.70.253:9988/api/v1/auth/me');
    expect(fetchMock.mock.calls[1][1]).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify({
        name: 'Aman Kumar',
        email: 'aman.k@example.com',
        phoneToken: 'phone-token-123',
        currentPassword: 'Password123',
        gender: 'male',
      }),
    });
  });
});
