import { describe, it, expect, vi } from 'vitest';
import {
  MAX_FILES_PER_BATCH,
  computeRetryDelayMs,
  isTransientUploadError,
  partitionIntoBatches,
  runResilientBatchUpload,
} from './resilientUpload';

function makeFile(name: string, sizeBytes = 100): File {
  const file = new File(['x'.repeat(Math.min(sizeBytes, 10))], name, { type: 'text/plain' });
  Object.defineProperty(file, 'size', { value: sizeBytes });
  return file;
}

describe('resilientUpload engine', () => {
  it('partitions files into bounded batches of max MAX_FILES_PER_BATCH files and max 5MB', () => {
    const items = Array.from({ length: MAX_FILES_PER_BATCH * 2 + 5 }, (_, i) => ({
      clientFileId: `c-${i}`,
      file: makeFile(`FILE${i}.bms`, 1024),
    }));
    const batches = partitionIntoBatches(items);
    expect(batches).toHaveLength(3);
    expect(batches[0].items).toHaveLength(MAX_FILES_PER_BATCH);
    expect(batches[1].items).toHaveLength(MAX_FILES_PER_BATCH);
    expect(batches[2].items).toHaveLength(5);
  });

  it('isolates an oversized >5MB file into its own 1-file batch', () => {
    const items = [
      { clientFileId: 'c1', file: makeFile('SMALL.bms', 1024) },
      { clientFileId: 'c2', file: makeFile('HUGE.bms', 6 * 1024 * 1024) },
      { clientFileId: 'c3', file: makeFile('SMALL2.bms', 1024) },
    ];
    const batches = partitionIntoBatches(items);
    expect(batches).toHaveLength(3);
    expect(batches[1].items[0].clientFileId).toBe('c2');
  });

  it('classifies transient HTTP 429/502/503/504 and timeouts as retryable, 400 as non-retryable', () => {
    expect(isTransientUploadError({ status: 429 })).toBe(true);
    expect(isTransientUploadError({ status: 502 })).toBe(true);
    expect(isTransientUploadError({ status: 503 })).toBe(true);
    expect(isTransientUploadError({ status: 504 })).toBe(true);
    expect(isTransientUploadError({ code: 'ECONNABORTED', message: 'timeout of 120000ms exceeded' })).toBe(true);
    expect(isTransientUploadError({ status: 400 })).toBe(false);
    expect(isTransientUploadError({ status: 403 })).toBe(false);
  });

  it('respects Retry-After header when computing retry delay', () => {
    const delay = computeRetryDelayMs(0, { response: { headers: { 'retry-after': '3' } } });
    expect(delay).toBe(3000);
  });

  it('reconciles with server session after timeout and avoids duplicate upload', async () => {
    const items = [{ clientFileId: 'c1', file: makeFile('A.bms', 100) }];
    const uploadBatch = vi.fn().mockRejectedValueOnce({ code: 'ECONNABORTED', message: 'timeout' });
    const getSession = vi.fn().mockResolvedValue({
      sessionId: 'sess-1',
      status: 'UPLOADING',
      manifest: [],
      batches: [{ batchId: 'b1', idempotencyKey: 'idem-x', status: 'COMPLETED', fileNames: ['A.bms'] }],
    });
    const states: string[] = [];

    const result = await runResilientBatchUpload({
      items,
      createSession: async () => ({
        sessionId: 'sess-1',
        status: 'INITIATED',
        manifest: [],
        batches: [],
      }),
      getSession: async (sid) => {
        const res = await getSession(sid);
        // Match the generated batch idempotencyKey dynamically
        res.batches[0].idempotencyKey = uploadBatch.mock.calls[0][0].batch.idempotencyKey;
        return res;
      },
      finalizeSession: async () => ({
        sessionId: 'sess-1',
        status: 'FINALIZED',
        manifest: [],
        batches: [],
      }),
      uploadBatch,
      onFileStateChange: (_ids, status) => states.push(status),
      onOverallProgress: () => {},
    });

    expect(uploadBatch).toHaveBeenCalledTimes(1);
    expect(result.succeededIds).toEqual(['c1']);
    expect(result.failedIds).toEqual([]);
    expect(states).toContain('UPLOADED');
    expect(states).toContain('COMPLETED');
  });

  it('preserves succeeded batches when another batch fails with 400 parse/validation error', async () => {
    const items = Array.from({ length: MAX_FILES_PER_BATCH + 2 }, (_, i) => ({
      clientFileId: `c-${i}`,
      file: makeFile(`F${i}.bms`, 100),
    }));
    const uploadBatch = vi
      .fn()
      .mockResolvedValueOnce({ ok: true })
      .mockRejectedValueOnce({ status: 400, message: 'Invalid file F10.bms' });

    const stateMap = new Map<string, string>();
    const result = await runResilientBatchUpload({
      items,
      uploadBatch,
      onFileStateChange: (ids, status) => {
        ids.forEach((id) => stateMap.set(id, status));
      },
      onOverallProgress: () => {},
    });

    expect(result.succeededIds).toHaveLength(MAX_FILES_PER_BATCH);
    expect(result.failedIds).toHaveLength(2);
    expect(stateMap.get('c-0')).toBe('COMPLETED');
    expect(stateMap.get(`c-${MAX_FILES_PER_BATCH}`)).toBe('PARSE_FAILED');
  });

  it('supports AbortController cancellation and marks remaining files CANCELLED', async () => {
    const controller = new AbortController();
    controller.abort();
    const items = [{ clientFileId: 'c1', file: makeFile('A.bms', 100) }];
    const cancelSession = vi.fn().mockResolvedValue(undefined);
    const states: string[] = [];

    const result = await runResilientBatchUpload({
      items,
      signal: controller.signal,
      createSession: async () => ({
        sessionId: 'sess-cancel',
        status: 'INITIATED',
        manifest: [],
        batches: [],
      }),
      cancelSession,
      uploadBatch: vi.fn(),
      onFileStateChange: (_ids, status) => states.push(status),
      onOverallProgress: () => {},
    });

    expect(result.cancelledIds).toEqual(['c1']);
    expect(states).toContain('CANCELLED');
    expect(cancelSession).toHaveBeenCalledWith('sess-cancel');
  });
});
