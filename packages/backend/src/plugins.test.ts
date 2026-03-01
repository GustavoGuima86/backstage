/**
 * Tests verifying that all required backend plugin modules can be resolved.
 * This catches missing dependencies or broken imports early.
 */
describe('Backend Plugin Imports', () => {
  const plugins = [
    { name: 'app-backend', module: '@backstage/plugin-app-backend' },
    { name: 'proxy-backend', module: '@backstage/plugin-proxy-backend' },
    { name: 'scaffolder-backend', module: '@backstage/plugin-scaffolder-backend' },
    {
      name: 'scaffolder-github',
      module: '@backstage/plugin-scaffolder-backend-module-github',
    },
    { name: 'techdocs-backend', module: '@backstage/plugin-techdocs-backend' },
    { name: 'auth-backend', module: '@backstage/plugin-auth-backend' },
    {
      name: 'auth-guest-provider',
      module: '@backstage/plugin-auth-backend-module-guest-provider',
    },
    {
      name: 'auth-github-provider',
      module: '@backstage/plugin-auth-backend-module-github-provider',
    },
    { name: 'catalog-backend', module: '@backstage/plugin-catalog-backend' },
    { name: 'permission-backend', module: '@backstage/plugin-permission-backend' },
    { name: 'search-backend', module: '@backstage/plugin-search-backend' },
    { name: 'search-pg', module: '@backstage/plugin-search-backend-module-pg' },
    {
      name: 'kubernetes-backend',
      module: '@backstage/plugin-kubernetes-backend',
    },
    {
      name: 'argocd-backend',
      module: '@roadiehq/backstage-plugin-argo-cd-backend',
    },
    {
      name: 'notifications-backend',
      module: '@backstage/plugin-notifications-backend',
    },
    { name: 'signals-backend', module: '@backstage/plugin-signals-backend' },
  ];

  it.each(plugins)(
    'should resolve $name ($module)',
    ({ module }) => {
      // Use require.resolve to verify the module can be found without loading it
      const resolved = require.resolve(module);
      expect(resolved).toBeDefined();
      expect(typeof resolved).toBe('string');
      expect(resolved.length).toBeGreaterThan(0);
    },
  );
});
