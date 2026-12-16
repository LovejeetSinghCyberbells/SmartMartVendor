import { io, Socket } from 'socket.io-client';
import { getAccessToken, getApiBaseUrl, refreshAccessToken } from '../api/apiClient';

export type SocketEventHandler = (payload: any) => void;

class VendorRealtimeSocketClient {
  private socket: Socket | null = null;
  private listeners = new Map<string, Set<SocketEventHandler>>();

  private getSocketOrigin(): string {
    return getApiBaseUrl().replace(/\/api\/v1\/?$/, '');
  }

  connect(tokenOverride?: string | null): void {
    const token = tokenOverride ?? getAccessToken();
    if (!token) {
      return;
    }
    if (this.socket) {
      this.socket.auth = { token };
      if (!this.socket.connected) {
        this.socket.connect();
      }
      return;
    }

    const origin = this.getSocketOrigin();
    this.socket = io(origin, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: { token },
      reconnection: true,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 10000,
    });

    this.socket.on('connect_error', async (err: any) => {
      if (err?.message === 'auth_error' || String(err?.message || '').includes('auth')) {
        const refreshed = await refreshAccessToken().catch(() => null);
        if (refreshed && this.socket) {
          this.socket.auth = { token: refreshed };
          this.socket.connect();
        }
      }
    });

    this.listeners.forEach((handlers, event) => {
      handlers.forEach((handler) => {
        this.socket?.on(event, handler);
      });
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  on(event: string, handler: SocketEventHandler): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler);
    this.socket?.on(event, handler);

    return () => {
      this.listeners.get(event)?.delete(handler);
      this.socket?.off(event, handler);
    };
  }
}

export const vendorRealtimeSocket = new VendorRealtimeSocketClient();
