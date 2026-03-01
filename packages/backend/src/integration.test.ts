/**
 * Integration tests for Backstage backend with mocked external services.
 *
 * These tests verify that:
 * - The mock handlers for GitHub, ArgoCD, Grafana, Prometheus, Kubernetes, and AWS are functional
 * - The mock server starts and stops cleanly
 * - All external API response shapes match expected contracts
 */
import { server } from './__testUtils__/server';
import {
  githubHandlers,
  argocdHandlers,
  grafanaHandlers,
  prometheusHandlers,
  kubernetesHandlers,
  awsHandlers,
} from './__testUtils__/handlers';

// Start MSW server before all tests, reset after each, close after all
beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('Mock Service Worker Integration', () => {
  it('should load all handler groups', () => {
    expect(githubHandlers.length).toBeGreaterThan(0);
    expect(argocdHandlers.length).toBeGreaterThan(0);
    expect(grafanaHandlers.length).toBeGreaterThan(0);
    expect(prometheusHandlers.length).toBeGreaterThan(0);
    expect(kubernetesHandlers.length).toBeGreaterThan(0);
    expect(awsHandlers.length).toBeGreaterThan(0);
  });
});

// ============================================================================
// GitHub Integration Tests
// ============================================================================
describe('GitHub API Mocks', () => {
  it('should return mock user data', async () => {
    const response = await fetch('https://api.github.com/user', {
      headers: { Authorization: 'Bearer mock-token' },
    });
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.login).toBe('test-user');
    expect(data.id).toBe(12345);
    expect(data.email).toBe('test@example.com');
  });

  it('should list repositories', async () => {
    const response = await fetch('https://api.github.com/user/repos', {
      headers: { Authorization: 'Bearer mock-token' },
    });
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(Array.isArray(data)).toBe(true);
    expect(data[0].name).toBe('test-repo');
    expect(data[0].full_name).toBe('test-org/test-repo');
  });

  it('should create a repository (scaffolder)', async () => {
    const response = await fetch('https://api.github.com/user/repos', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer mock-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'new-repo', private: false }),
    });
    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.name).toBe('new-repo');
    expect(data.clone_url).toContain('github.com');
  });

  it('should create a repository in an org', async () => {
    const response = await fetch(
      'https://api.github.com/orgs/my-org/repos',
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer mock-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: 'new-repo', private: true }),
      },
    );
    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.full_name).toBe('my-org/new-repo');
  });

  it('should return repo contents (catalog discovery)', async () => {
    const response = await fetch(
      'https://api.github.com/repos/test-org/test-repo/contents/catalog-info.yaml',
      { headers: { Authorization: 'Bearer mock-token' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.name).toBe('catalog-info.yaml');
    expect(data.encoding).toBe('base64');
    const decoded = Buffer.from(data.content, 'base64').toString();
    expect(decoded).toContain('backstage.io/v1alpha1');
    expect(decoded).toContain('kind: Component');
  });

  it('should return installation access token', async () => {
    const response = await fetch(
      'https://api.github.com/app/installations/12345/access_tokens',
      {
        method: 'POST',
        headers: { Authorization: 'Bearer mock-jwt' },
      },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.token).toBe('ghs_mock_installation_token');
    expect(data.permissions).toBeDefined();
  });
});

// ============================================================================
// ArgoCD Integration Tests
// ============================================================================
describe('ArgoCD API Mocks', () => {
  it('should list applications', async () => {
    const response = await fetch(
      'https://argocd.mock.local/api/v1/applications',
      { headers: { Cookie: 'argocd.token=mock-token' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.items).toBeDefined();
    expect(data.items.length).toBeGreaterThan(0);
    expect(data.items[0].metadata.name).toBe('my-service');
    expect(data.items[0].status.sync.status).toBe('Synced');
    expect(data.items[0].status.health.status).toBe('Healthy');
  });

  it('should get a single application', async () => {
    const response = await fetch(
      'https://argocd.mock.local/api/v1/applications/my-service',
      { headers: { Cookie: 'argocd.token=mock-token' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.metadata.name).toBe('my-service');
    expect(data.spec.source.repoURL).toContain('github.com');
  });

  it('should sync an application', async () => {
    const response = await fetch(
      'https://argocd.mock.local/api/v1/applications/my-service/sync',
      {
        method: 'POST',
        headers: {
          Cookie: 'argocd.token=mock-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.status.sync.status).toBe('Syncing');
  });
});

// ============================================================================
// Grafana Integration Tests
// ============================================================================
describe('Grafana API Mocks', () => {
  it('should search dashboards', async () => {
    const response = await fetch(
      'https://grafana.mock.local/api/search?type=dash-db',
      { headers: { Authorization: 'Bearer mock-grafana-token' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBe(2);
    expect(data[0].title).toBe('Service Overview');
    expect(data[1].title).toBe('Kubernetes Cluster');
  });

  it('should get dashboard by uid', async () => {
    const response = await fetch(
      'https://grafana.mock.local/api/dashboards/uid/abc123',
      { headers: { Authorization: 'Bearer mock-grafana-token' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.dashboard.uid).toBe('abc123');
    expect(data.dashboard.title).toBe('Service Overview');
    expect(data.meta.url).toBeDefined();
  });

  it('should get unified alerts', async () => {
    const response = await fetch(
      'https://grafana.mock.local/api/prometheus/grafana/api/v1/alerts',
      { headers: { Authorization: 'Bearer mock-grafana-token' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.status).toBe('success');
    expect(data.data.alerts.length).toBeGreaterThan(0);
    expect(data.data.alerts[0].labels.alertname).toBe('HighErrorRate');
    expect(data.data.alerts[0].state).toBe('firing');
  });
});

// ============================================================================
// Prometheus Integration Tests
// ============================================================================
describe('Prometheus API Mocks', () => {
  it('should execute instant query', async () => {
    const response = await fetch(
      'https://prometheus.mock.local/api/v1/query?query=up',
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.status).toBe('success');
    expect(data.data.resultType).toBe('vector');
    expect(data.data.result.length).toBeGreaterThan(0);
    expect(data.data.result[0].value).toBeDefined();
  });

  it('should execute range query', async () => {
    const response = await fetch(
      'https://prometheus.mock.local/api/v1/query_range?query=up&start=0&end=1&step=60',
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.status).toBe('success');
    expect(data.data.resultType).toBe('matrix');
    expect(data.data.result[0].values.length).toBeGreaterThan(0);
  });
});

// ============================================================================
// Kubernetes Integration Tests
// ============================================================================
describe('Kubernetes API Mocks', () => {
  it('should list namespaces', async () => {
    const response = await fetch(
      'https://k8s.mock.local/api/v1/namespaces',
      { headers: { Authorization: 'Bearer mock-sa-token' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.kind).toBe('NamespaceList');
    expect(data.items.length).toBe(3);
    expect(data.items.map((i: any) => i.metadata.name)).toContain('backstage');
    expect(data.items.map((i: any) => i.metadata.name)).toContain('argocd');
  });

  it('should list pods in a namespace', async () => {
    const response = await fetch(
      'https://k8s.mock.local/api/v1/namespaces/default/pods',
      { headers: { Authorization: 'Bearer mock-sa-token' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.kind).toBe('PodList');
    expect(data.items[0].status.phase).toBe('Running');
    expect(data.items[0].status.containerStatuses[0].ready).toBe(true);
  });

  it('should list deployments', async () => {
    const response = await fetch(
      'https://k8s.mock.local/apis/apps/v1/namespaces/default/deployments',
      { headers: { Authorization: 'Bearer mock-sa-token' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.kind).toBe('DeploymentList');
    expect(data.items[0].status.readyReplicas).toBe(2);
    expect(data.items[0].status.availableReplicas).toBe(2);
  });

  it('should list services', async () => {
    const response = await fetch(
      'https://k8s.mock.local/api/v1/namespaces/default/services',
      { headers: { Authorization: 'Bearer mock-sa-token' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.kind).toBe('ServiceList');
    expect(data.items[0].spec.type).toBe('ClusterIP');
  });

  it('should list ingresses', async () => {
    const response = await fetch(
      'https://k8s.mock.local/apis/networking.k8s.io/v1/namespaces/default/ingresses',
      { headers: { Authorization: 'Bearer mock-sa-token' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.kind).toBe('IngressList');
    expect(data.items[0].spec.rules[0].host).toBe('my-service.example.com');
  });

  it('should list ArgoCD Application CRDs', async () => {
    const response = await fetch(
      'https://k8s.mock.local/apis/argoproj.io/v1alpha1/namespaces/argocd/applications',
      { headers: { Authorization: 'Bearer mock-sa-token' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.kind).toBe('ApplicationList');
    expect(data.items[0].status.sync.status).toBe('Synced');
    expect(data.items[0].status.health.status).toBe('Healthy');
  });
});

// ============================================================================
// AWS API Integration Tests
// ============================================================================
describe('AWS API Mocks', () => {
  it('should describe ECR repositories', async () => {
    const response = await fetch(
      'https://api.ecr.eu-west-1.amazonaws.com',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-amz-json-1.1',
          'X-Amz-Target':
            'AmazonEC2ContainerRegistry_V20150921.DescribeRepositories',
        },
        body: JSON.stringify({}),
      },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.repositories).toBeDefined();
    expect(data.repositories[0].repositoryName).toBe('my-service');
    expect(data.repositories[0].repositoryUri).toContain(
      'dkr.ecr.eu-west-1.amazonaws.com',
    );
  });

  it('should describe EKS cluster', async () => {
    const response = await fetch(
      'https://eks.eu-west-1.amazonaws.com/clusters/my-cluster',
      { headers: { Authorization: 'AWS4-HMAC-SHA256 mock' } },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.cluster.name).toBe('my-cluster');
    expect(data.cluster.status).toBe('ACTIVE');
    expect(data.cluster.version).toBe('1.28');
  });

  it('should list S3 buckets', async () => {
    const response = await fetch('https://s3.eu-west-1.amazonaws.com', {
      headers: { Authorization: 'AWS4-HMAC-SHA256 mock' },
    });
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).toContain('loki-storage-bucket');
    expect(text).toContain('mimir-storage-bucket');
    expect(text).toContain('velero-backup-bucket');
  });
});
