import { ScmIntegrationsApi, ScmAuth } from '@backstage/integration-react';
import { GithubActionsClient } from '@backstage-community/plugin-github-actions';
import { apis } from './apis';

describe('APIs', () => {
  it('should export an array of API factories', () => {
    expect(Array.isArray(apis)).toBe(true);
    expect(apis.length).toBeGreaterThan(0);
  });

  it('should contain at least 3 API factories', () => {
    // ScmIntegrationsApi, ScmAuth default, GithubActionsClient
    expect(apis.length).toBeGreaterThanOrEqual(3);
  });

  it('should have ScmIntegrationsApi available', () => {
    expect(ScmIntegrationsApi).toBeDefined();
    expect(ScmIntegrationsApi.fromConfig).toBeDefined();
  });

  it('should have ScmAuth available', () => {
    expect(ScmAuth).toBeDefined();
    expect(ScmAuth.createDefaultApiFactory).toBeDefined();
  });

  it('should have GithubActionsClient available', () => {
    expect(GithubActionsClient).toBeDefined();
  });
});
