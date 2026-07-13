import type { JobService } from './jobService';
import { runtimeRequestSchema, type RuntimeResponse } from './protocol';

export async function dispatchRuntimeMessage(
  service: JobService,
  rawRequest: unknown,
  senderTabId: number | null,
): Promise<RuntimeResponse> {
  const parsed = runtimeRequestSchema.safeParse(rawRequest);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: 'invalid_message', message: 'Получено некорректное сообщение' },
    };
  }
  try {
    return { ok: true, data: await service.handle(parsed.data, senderTabId) };
  } catch (error) {
    return {
      ok: false,
      error: {
        code: 'runtime_error',
        message: error instanceof Error ? error.message : 'Неизвестная ошибка runtime',
      },
    };
  }
}
