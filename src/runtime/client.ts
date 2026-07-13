import type { RuntimeRequest, RuntimeResponse } from './protocol';

export async function sendRuntime<T>(request: RuntimeRequest): Promise<T> {
  const response = (await chrome.runtime.sendMessage(request)) as RuntimeResponse<T>;
  if (!response?.ok) throw new Error(response?.error.message ?? 'Service worker не відповів');
  return response.data;
}
