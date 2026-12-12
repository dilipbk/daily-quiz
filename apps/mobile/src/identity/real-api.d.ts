export function startApi(): Promise<{ readonly url: string; readonly stop: () => void }>;
export function nodeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
