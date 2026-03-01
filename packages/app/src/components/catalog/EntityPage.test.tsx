/**
 * Tests verifying that all frontend plugin components used in EntityPage can be imported.
 * This catches broken plugin imports or missing peer dependencies early.
 */
describe('EntityPage Plugin Imports', () => {
  it('should import Kubernetes plugin components', async () => {
    const k8s = await import('@backstage/plugin-kubernetes');
    expect(k8s.EntityKubernetesContent).toBeDefined();
    expect(k8s.isKubernetesAvailable).toBeDefined();
  });

  it('should import GitHub Actions plugin components', async () => {
    const ghActions = await import('@backstage-community/plugin-github-actions');
    expect(ghActions.EntityGithubActionsContent).toBeDefined();
    expect(ghActions.isGithubActionsAvailable).toBeDefined();
  });

  it('should import ArgoCD plugin components', async () => {
    const argocd = await import('@roadiehq/backstage-plugin-argo-cd');
    expect(argocd.EntityArgoCDOverviewCard).toBeDefined();
    expect(argocd.isArgocdAvailable).toBeDefined();
  });

  it('should import Grafana plugin components', async () => {
    const grafana = await import('@backstage-community/plugin-grafana');
    expect(grafana.EntityGrafanaDashboardsCard).toBeDefined();
    expect(grafana.EntityGrafanaAlertsCard).toBeDefined();
    expect(grafana.isDashboardSelectorAvailable).toBeDefined();
  });

  it('should import catalog plugin components', async () => {
    const catalog = await import('@backstage/plugin-catalog');
    expect(catalog.EntityAboutCard).toBeDefined();
    expect(catalog.EntityLayout).toBeDefined();
    expect(catalog.EntitySwitch).toBeDefined();
    expect(catalog.isComponentType).toBeDefined();
    expect(catalog.isKind).toBeDefined();
  });

  it('should import catalog-graph plugin', async () => {
    const graph = await import('@backstage/plugin-catalog-graph');
    expect(graph.EntityCatalogGraphCard).toBeDefined();
  });

  it('should import org plugin components', async () => {
    const org = await import('@backstage/plugin-org');
    expect(org.EntityUserProfileCard).toBeDefined();
    expect(org.EntityGroupProfileCard).toBeDefined();
    expect(org.EntityMembersListCard).toBeDefined();
  });

  it('should import api-docs plugin components', async () => {
    const apiDocs = await import('@backstage/plugin-api-docs');
    expect(apiDocs.EntityApiDefinitionCard).toBeDefined();
    expect(apiDocs.EntityProvidedApisCard).toBeDefined();
    expect(apiDocs.EntityConsumedApisCard).toBeDefined();
  });
});
