import { apiClient } from '../../../shared/api/apiClient';

export type SupportIssueType =
  | 'delivery_failed'
  | 'missing_item'
  | 'damaged'
  | 'late'
  | 'payment'
  | 'refund_request'
  | 'other';

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface SupportTicketMessage {
  byRole: string | null;
  body: string;
  at: string;
}

export interface SupportTicketSummary {
  id: string;
  code: string;
  orderId: string | null;
  type: SupportIssueType;
  status: SupportTicketStatus;
  subject: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface SupportTicket extends SupportTicketSummary {
  description: string;
  resolution: string | null;
  messages: SupportTicketMessage[];
}

export interface PaginatedSupportTickets {
  data: SupportTicketSummary[];
  meta: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export type FaqCategory = 'orders' | 'payments' | 'delivery' | 'account' | 'stores' | 'other';
export type FaqAudience = 'all' | 'customer' | 'delivery' | 'vendor';

export interface Faq {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
  audience?: FaqAudience;
}

export interface PublicSettings {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  deliveryFeePaise?: number;
  freeDeliveryThresholdPaise?: number;
  serviceRadiusKm?: number;
}

export interface CreateTicketInput {
  type: SupportIssueType;
  subject: string;
  description: string;
  orderId?: string;
}

export const supportApi = {
  getFaqs(category?: FaqCategory): Promise<Faq[]> {
    const query = category ? `?category=${encodeURIComponent(category)}` : '';
    return apiClient.get<Faq[]>(`/support/faqs${query}`, { anonymous: true });
  },

  getPublicSettings(): Promise<PublicSettings> {
    return apiClient.get<PublicSettings>('/settings/public', { anonymous: true });
  },

  listTickets(page = 1, limit = 20): Promise<PaginatedSupportTickets> {
    return apiClient.get<PaginatedSupportTickets>(`/support/tickets?page=${page}&limit=${limit}`);
  },

  createTicket(input: CreateTicketInput): Promise<SupportTicket> {
    const body: Record<string, string> = {
      type: input.type,
      subject: input.subject.trim(),
      description: input.description.trim(),
    };
    if (input.orderId) {
      body.orderId = input.orderId;
    }
    return apiClient.post<SupportTicket>('/support/tickets', body);
  },

  getTicket(ticketId: string): Promise<SupportTicket> {
    return apiClient.get<SupportTicket>(`/support/tickets/${encodeURIComponent(ticketId)}`);
  },

  postTicketMessage(ticketId: string, bodyText: string): Promise<SupportTicket> {
    return apiClient.post<SupportTicket>(
      `/support/tickets/${encodeURIComponent(ticketId)}/messages`,
      { body: bodyText.trim() },
    );
  },
};
