import { setAccessToken, setApiBaseUrl } from '../../../shared/api/apiClient';
import { vendorFloorApi } from './vendorFloorApi';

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

describe('vendorFloorApi', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setApiBaseUrl('http://49.13.70.253:9988/api/v1');
    setAccessToken('staff-token');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('handles attendance punch-in/out, leaves, pager alerts, notices, floor chat, and access requests', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse(201, { id: 'sh1', punchInAt: '2026-12-16T09:00:00Z', punchOutAt: null }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'sh1', punchOutAt: '2026-12-16T17:00:00Z', minutes: 480 }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(201, { id: 'lv1', category: 'casual', status: 'pending' }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(201, { id: 'al1', kind: 'summon', message: 'Come to cabin' }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'al1', response: 'on_my_way' }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { liked: true, likeCount: 3 }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(201, { id: 'msg1', body: 'Stock arrived', mine: true }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(201, { id: 'ar1', permissions: ['orders.update'], status: 'pending' }),
      );

    globalThis.fetch = fetchMock;

    const shift = await vendorFloorApi.punchIn();
    expect(shift.id).toBe('sh1');

    const out = await vendorFloorApi.punchOut('Handled evening shift');
    expect(out.minutes).toBe(480);

    const leave = await vendorFloorApi.applyLeave({
      category: 'casual',
      from: '2026-12-20',
      to: '2026-12-21',
      reason: 'Family event',
    });
    expect(leave.status).toBe('pending');

    const alert = await vendorFloorApi.summonStaff('st1', {
      message: 'Come to cabin',
      location: 'Cabin',
    });
    expect(alert.kind).toBe('summon');

    const responded = await vendorFloorApi.respondAlert('al1', 'on_my_way');
    expect(responded.response).toBe('on_my_way');

    const liked = await vendorFloorApi.toggleNoticeLike('n1');
    expect(liked.likeCount).toBe(3);

    const sent = await vendorFloorApi.sendStoreChatMessage('Stock arrived');
    expect(sent.body).toBe('Stock arrived');

    const req = await vendorFloorApi.createAccessRequest({
      permissions: ['orders.update'],
      reason: 'Need to confirm pack readiness',
    });
    expect(req.status).toBe('pending');
    expect(fetchMock).toHaveBeenCalledTimes(8);
  });
});
