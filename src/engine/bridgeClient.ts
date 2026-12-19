// Park86 Studio — WebSocket Bridge Client for Live Windows emu8086.exe Sync

export type BridgeStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface BridgeCallbacks {
  onStatus: (status: BridgeStatus, detail?: string) => void;
  onPorts: (ports: Record<number, number>, ioFile?: string, emuExePath?: string) => void;
  onSyncOk: (path: string) => void;
  onLaunchOk?: (path: string, exe?: string) => void;
  onLaunchError?: (message: string) => void;
}

export class Emu8086BridgeClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private active = false;
  private url: string;
  private callbacks: BridgeCallbacks;

  constructor(callbacks: BridgeCallbacks, url = 'ws://localhost:8086') {
    this.callbacks = callbacks;
    this.url = url;
  }

  public connect(): void {
    this.active = true;
    this.openSocket();
  }

  public disconnect(): void {
    this.active = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.callbacks.onStatus('disconnected');
  }

  private openSocket(): void {
    if (!this.active) return;
    this.callbacks.onStatus('connecting');
    try {
      const ws = new WebSocket(this.url);
      this.ws = ws;

      ws.onopen = () => {
        this.callbacks.onStatus('connected', this.url);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'ports' && data.ports) {
            const parsed: Record<number, number> = {};
            for (const [k, v] of Object.entries(data.ports)) {
              parsed[Number(k)] = Number(v) & 0xff;
            }
            this.callbacks.onPorts(parsed, data.io_file, data.emu_exe_path || undefined);
          } else if (data.type === 'sync_ok') {
            this.callbacks.onSyncOk(data.path || 'asm/smart_parking.asm');
          } else if (data.type === 'launch_ok') {
            this.callbacks.onLaunchOk?.(data.path || 'asm/smart_parking.asm', data.exe);
          } else if (data.type === 'launch_error') {
            this.callbacks.onLaunchError?.(data.message || 'Could not launch C:\\emu8086\\emu8086.exe');
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onerror = () => {
        this.callbacks.onStatus('error', 'Bridge offline — run python bridge/bridge.py');
      };

      ws.onclose = () => {
        this.ws = null;
        if (this.active) {
          this.callbacks.onStatus('disconnected', 'Reconnecting to ws://localhost:8086...');
          this.reconnectTimer = window.setTimeout(() => this.openSocket(), 2500);
        }
      };
    } catch {
      this.callbacks.onStatus('error', 'WebSocket unavailable');
    }
  }

  public writePort(port: number, value: number): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'write_port', port, value: value & 0xff }));
      return true;
    }
    return false;
  }

  public syncAsm(code: string): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'sync_asm', code }));
      return true;
    }
    return false;
  }

  public launchEmu8086(code: string): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'launch_emu8086', code }));
      return true;
    }
    return false;
  }
}

