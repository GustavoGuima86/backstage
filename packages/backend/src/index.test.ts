import { createBackend } from '@backstage/backend-defaults';

describe('Backend', () => {
  it('should export createBackend', () => {
    expect(createBackend).toBeDefined();
    expect(typeof createBackend).toBe('function');
  });

  it('should create a backend instance', () => {
    const backend = createBackend();
    expect(backend).toBeDefined();
    expect(backend.add).toBeDefined();
    expect(backend.start).toBeDefined();
  });
});
