import { setAccessToken, setApiBaseUrl } from '../../../shared/api/apiClient';
import { supportApi } from './supportApi';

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

describe('Vendor supportApi', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setApiBaseUrl('http://49.13.70.253:9988/api/v1');
    setAccessToken('vendor-token');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('creates and replies to support tickets and loads FAQs and settings', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse(200, [{ id: 'f1', category: 'stores', question: 'Q?', answer: 'A.' }]),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          platformName: 'Tokri',
          supportEmail: 'help@tokri.in',
          supportPhone: '1800-000-000',
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(201, {
          id: 't1',
          code: 'ISS-001',
          type: 'payment',
          status: 'open',
          subject: 'Settlement delay',
          description: 'Pending since Monday',
          messages: [],
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          id: 't1',
          code: 'ISS-001',
          status: 'in_progress',
          messages: [{ byRole: 'vendor', body: 'Following up', at: '2026-12-16T08:00:00Z' }],
        }),
      );

    globalThis.fetch = fetchMock;

    const faqs = await supportApi.getFaqs('stores');
    expect(faqs[0].id).toBe('f1');

    const settings = await supportApi.getPublicSettings();
    expect(settings.platformName).toBe('Tokri');

    const ticket = await supportApi.createTicket({
      type: 'payment',
      subject: 'Settlement delay',
      description: 'Pending since Monday',
    });
    expect(ticket.code).toBe('ISS-001');

    const replied = await supportApi.postTicketMessage('t1', 'Following up');
    expect(replied.messages).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
