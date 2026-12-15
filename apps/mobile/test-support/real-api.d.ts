interface Server {
  readonly url: string;
  readonly stop: () => Promise<void>;
}
export function startApi(): Promise<Server>;
export function silentServer(): Promise<Server>;
export function nodeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
