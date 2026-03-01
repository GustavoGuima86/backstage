/**
 * Mock Service Worker handlers for external service integrations.
 * These mock GitHub, ArgoCD, Grafana, Prometheus, Kubernetes and AWS APIs
 * for integration testing without requiring real infrastructure.
 */
import { rest } from 'msw';

// ============================================================================
// GitHub API Mocks
// ============================================================================
export const githubHandlers = [
  // GitHub App installation access token
  rest.post(
    'https://api.github.com/app/installations/:installationId/access_tokens',
    (_req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          token: 'ghs_mock_installation_token',
          expires_at: new Date(Date.now() + 3600000).toISOString(),
          permissions: { contents: 'write', metadata: 'read' },
        }),
      ),
  ),

  // List repos for authenticated user/app
  rest.get('https://api.github.com/user/repos', (_req, res, ctx) =>
    res(
      ctx.status(200),
      ctx.json([
        {
          id: 1,
          name: 'test-repo',
          full_name: 'test-org/test-repo',
          html_url: 'https://github.com/test-org/test-repo',
          default_branch: 'main',
          private: false,
        },
      ]),
    ),
  ),

  // Create a repository (scaffolder)
  rest.post('https://api.github.com/user/repos', (_req, res, ctx) =>
    res(
      ctx.status(201),
      ctx.json({
        id: 2,
        name: 'new-repo',
        full_name: 'test-org/new-repo',
        html_url: 'https://github.com/test-org/new-repo',
        clone_url: 'https://github.com/test-org/new-repo.git',
        default_branch: 'main',
      }),
    ),
  ),

  // Create a repository in an org (scaffolder)
  rest.post('https://api.github.com/orgs/:org/repos', (_req, res, ctx) =>
    res(
      ctx.status(201),
      ctx.json({
        id: 3,
        name: 'new-repo',
        full_name: `${_req.params.org}/new-repo`,
        html_url: `https://github.com/${_req.params.org}/new-repo`,
        clone_url: `https://github.com/${_req.params.org}/new-repo.git`,
        default_branch: 'main',
      }),
    ),
  ),

  // Get repo contents (catalog reads)
  rest.get(
    'https://api.github.com/repos/:owner/:repo/contents/:path*',
    (_req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          name: 'catalog-info.yaml',
          path: 'catalog-info.yaml',
          sha: 'abc123',
          content: Buffer.from(
            'apiVersion: backstage.io/v1alpha1\nkind: Component\nmetadata:\n  name: test\nspec:\n  type: service\n  lifecycle: production\n  owner: guest',
          ).toString('base64'),
          encoding: 'base64',
        }),
      ),
  ),

  // Get raw file content
  rest.get(
    'https://raw.githubusercontent.com/:owner/:repo/:ref/:path*',
    (_req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.text(
          'apiVersion: backstage.io/v1alpha1\nkind: Component\nmetadata:\n  name: test\nspec:\n  type: service\n  lifecycle: production\n  owner: guest',
        ),
      ),
  ),

  // GitHub user endpoint
  rest.get('https://api.github.com/user', (_req, res, ctx) =>
    res(
      ctx.status(200),
      ctx.json({
        login: 'test-user',
        id: 12345,
        name: 'Test User',
        email: 'test@example.com',
        avatar_url: 'https://avatars.githubusercontent.com/u/12345',
      }),
    ),
  ),
];

// ============================================================================
// ArgoCD API Mocks
// ============================================================================
export const argocdHandlers = [
  // List applications
  rest.get('https://argocd.mock.local/api/v1/applications', (_req, res, ctx) =>
    res(
      ctx.status(200),
      ctx.json({
        items: [
          {
            metadata: {
              name: 'my-service',
              namespace: 'argocd',
            },
            spec: {
              project: 'default',
              source: {
                repoURL: 'https://github.com/test-org/test-repo',
                path: 'helm/my-service',
                targetRevision: 'main',
              },
              destination: {
                server: 'https://kubernetes.default.svc',
                namespace: 'default',
              },
            },
            status: {
              sync: { status: 'Synced' },
              health: { status: 'Healthy' },
              operationState: {
                finishedAt: new Date().toISOString(),
                message: 'successfully synced',
              },
            },
          },
        ],
      }),
    ),
  ),

  // Get single application
  rest.get(
    'https://argocd.mock.local/api/v1/applications/:name',
    (req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          metadata: {
            name: req.params.name,
            namespace: 'argocd',
          },
          spec: {
            project: 'default',
            source: {
              repoURL: 'https://github.com/test-org/test-repo',
              path: `helm/${req.params.name}`,
              targetRevision: 'main',
            },
            destination: {
              server: 'https://kubernetes.default.svc',
              namespace: 'default',
            },
          },
          status: {
            sync: { status: 'Synced' },
            health: { status: 'Healthy' },
          },
        }),
      ),
  ),

  // Sync application
  rest.post(
    'https://argocd.mock.local/api/v1/applications/:name/sync',
    (req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          metadata: { name: req.params.name },
          status: { sync: { status: 'Syncing' } },
        }),
      ),
  ),
];

// ============================================================================
// Grafana API Mocks
// ============================================================================
export const grafanaHandlers = [
  // Search dashboards
  rest.get('https://grafana.mock.local/api/search', (_req, res, ctx) =>
    res(
      ctx.status(200),
      ctx.json([
        {
          id: 1,
          uid: 'abc123',
          title: 'Service Overview',
          url: '/d/abc123/service-overview',
          type: 'dash-db',
          tags: ['backstage', 'service'],
          isStarred: false,
        },
        {
          id: 2,
          uid: 'def456',
          title: 'Kubernetes Cluster',
          url: '/d/def456/kubernetes-cluster',
          type: 'dash-db',
          tags: ['kubernetes', 'infrastructure'],
          isStarred: false,
        },
      ]),
    ),
  ),

  // Get dashboard by uid
  rest.get(
    'https://grafana.mock.local/api/dashboards/uid/:uid',
    (req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          dashboard: {
            id: 1,
            uid: req.params.uid,
            title: 'Service Overview',
            tags: ['backstage'],
            panels: [],
          },
          meta: {
            isStarred: false,
            url: `/d/${req.params.uid}/service-overview`,
            slug: 'service-overview',
          },
        }),
      ),
  ),

  // Unified alerting - get alerts
  rest.get(
    'https://grafana.mock.local/api/prometheus/grafana/api/v1/alerts',
    (_req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          status: 'success',
          data: {
            alerts: [
              {
                labels: {
                  alertname: 'HighErrorRate',
                  severity: 'critical',
                  service: 'my-service',
                },
                annotations: {
                  summary: 'High error rate detected',
                },
                state: 'firing',
                activeAt: new Date().toISOString(),
              },
            ],
          },
        }),
      ),
  ),
];

// ============================================================================
// Prometheus API Mocks
// ============================================================================
export const prometheusHandlers = [
  // Query
  rest.get('https://prometheus.mock.local/api/v1/query', (req, res, ctx) => {
    const query = req.url.searchParams.get('query') || '';
    return res(
      ctx.status(200),
      ctx.json({
        status: 'success',
        data: {
          resultType: 'vector',
          result: [
            {
              metric: {
                __name__: query.split('{')[0] || 'up',
                instance: 'localhost:9090',
                job: 'prometheus',
              },
              value: [Date.now() / 1000, '1'],
            },
          ],
        },
      }),
    );
  }),

  // Range query
  rest.get(
    'https://prometheus.mock.local/api/v1/query_range',
    (_req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          status: 'success',
          data: {
            resultType: 'matrix',
            result: [
              {
                metric: { instance: 'localhost:9090', job: 'prometheus' },
                values: [
                  [Date.now() / 1000 - 300, '0.95'],
                  [Date.now() / 1000 - 240, '0.97'],
                  [Date.now() / 1000 - 180, '0.96'],
                  [Date.now() / 1000 - 120, '0.98'],
                  [Date.now() / 1000 - 60, '0.99'],
                  [Date.now() / 1000, '0.97'],
                ],
              },
            ],
          },
        }),
      ),
  ),
];

// ============================================================================
// Kubernetes API Mocks
// ============================================================================
export const kubernetesHandlers = [
  // Get namespaces
  rest.get('https://k8s.mock.local/api/v1/namespaces', (_req, res, ctx) =>
    res(
      ctx.status(200),
      ctx.json({
        kind: 'NamespaceList',
        items: [
          {
            metadata: { name: 'default', uid: 'ns-1' },
            status: { phase: 'Active' },
          },
          {
            metadata: { name: 'backstage', uid: 'ns-2' },
            status: { phase: 'Active' },
          },
          {
            metadata: { name: 'argocd', uid: 'ns-3' },
            status: { phase: 'Active' },
          },
        ],
      }),
    ),
  ),

  // Get pods
  rest.get(
    'https://k8s.mock.local/api/v1/namespaces/:namespace/pods',
    (req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          kind: 'PodList',
          items: [
            {
              metadata: {
                name: 'my-service-abc123',
                namespace: req.params.namespace,
                labels: { app: 'my-service' },
              },
              spec: {
                containers: [
                  {
                    name: 'my-service',
                    image: '123456789.dkr.ecr.eu-west-1.amazonaws.com/my-service:latest',
                    ports: [{ containerPort: 8080 }],
                  },
                ],
              },
              status: {
                phase: 'Running',
                conditions: [
                  { type: 'Ready', status: 'True' },
                ],
                containerStatuses: [
                  {
                    name: 'my-service',
                    ready: true,
                    restartCount: 0,
                    state: { running: { startedAt: new Date().toISOString() } },
                  },
                ],
              },
            },
          ],
        }),
      ),
  ),

  // Get deployments
  rest.get(
    'https://k8s.mock.local/apis/apps/v1/namespaces/:namespace/deployments',
    (req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          kind: 'DeploymentList',
          items: [
            {
              metadata: {
                name: 'my-service',
                namespace: req.params.namespace,
                labels: { app: 'my-service' },
              },
              spec: {
                replicas: 2,
                selector: { matchLabels: { app: 'my-service' } },
              },
              status: {
                replicas: 2,
                readyReplicas: 2,
                availableReplicas: 2,
              },
            },
          ],
        }),
      ),
  ),

  // Get services
  rest.get(
    'https://k8s.mock.local/api/v1/namespaces/:namespace/services',
    (req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          kind: 'ServiceList',
          items: [
            {
              metadata: {
                name: 'my-service',
                namespace: req.params.namespace,
              },
              spec: {
                type: 'ClusterIP',
                ports: [{ port: 80, targetPort: 8080, protocol: 'TCP' }],
                selector: { app: 'my-service' },
              },
            },
          ],
        }),
      ),
  ),

  // Get ingresses
  rest.get(
    'https://k8s.mock.local/apis/networking.k8s.io/v1/namespaces/:namespace/ingresses',
    (req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          kind: 'IngressList',
          items: [
            {
              metadata: {
                name: 'my-service',
                namespace: req.params.namespace,
                annotations: {
                  'kubernetes.io/ingress.class': 'alb',
                },
              },
              spec: {
                rules: [
                  {
                    host: 'my-service.example.com',
                    http: {
                      paths: [
                        {
                          path: '/',
                          pathType: 'Prefix',
                          backend: {
                            service: {
                              name: 'my-service',
                              port: { number: 80 },
                            },
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            },
          ],
        }),
      ),
  ),

  // ArgoCD CRD - Applications
  rest.get(
    'https://k8s.mock.local/apis/argoproj.io/v1alpha1/namespaces/:namespace/applications',
    (_req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          kind: 'ApplicationList',
          items: [
            {
              metadata: { name: 'my-service', namespace: 'argocd' },
              spec: {
                destination: { server: 'https://kubernetes.default.svc', namespace: 'default' },
                source: { repoURL: 'https://github.com/test-org/test-repo', path: 'helm/my-service' },
              },
              status: { sync: { status: 'Synced' }, health: { status: 'Healthy' } },
            },
          ],
        }),
      ),
  ),
];

// ============================================================================
// AWS API Mocks (ECR, EKS, S3, RDS, Route53)
// ============================================================================
export const awsHandlers = [
  // ECR - Describe repositories
  rest.post('https://api.ecr.eu-west-1.amazonaws.com', (_req, res, ctx) =>
    res(
      ctx.status(200),
      ctx.json({
        repositories: [
          {
            repositoryArn: 'arn:aws:ecr:eu-west-1:123456789:repository/my-service',
            repositoryName: 'my-service',
            repositoryUri: '123456789.dkr.ecr.eu-west-1.amazonaws.com/my-service',
            createdAt: new Date().toISOString(),
            imageTagMutability: 'MUTABLE',
            imageScanningConfiguration: { scanOnPush: true },
          },
        ],
      }),
    ),
  ),

  // EKS - Describe cluster
  rest.get(
    'https://eks.eu-west-1.amazonaws.com/clusters/:name',
    (req, res, ctx) =>
      res(
        ctx.status(200),
        ctx.json({
          cluster: {
            name: req.params.name,
            arn: `arn:aws:eks:eu-west-1:123456789:cluster/${req.params.name}`,
            version: '1.28',
            status: 'ACTIVE',
            endpoint: 'https://k8s.mock.local',
            platformVersion: 'eks.5',
          },
        }),
      ),
  ),

  // S3 - List buckets
  rest.get('https://s3.eu-west-1.amazonaws.com', (_req, res, ctx) =>
    res(
      ctx.status(200),
      ctx.xml(`<?xml version="1.0" encoding="UTF-8"?>
        <ListAllMyBucketsResult>
          <Buckets>
            <Bucket>
              <Name>loki-storage-bucket</Name>
              <CreationDate>2024-01-01T00:00:00.000Z</CreationDate>
            </Bucket>
            <Bucket>
              <Name>mimir-storage-bucket</Name>
              <CreationDate>2024-01-01T00:00:00.000Z</CreationDate>
            </Bucket>
            <Bucket>
              <Name>velero-backup-bucket</Name>
              <CreationDate>2024-01-01T00:00:00.000Z</CreationDate>
            </Bucket>
          </Buckets>
        </ListAllMyBucketsResult>`),
    ),
  ),
];

// ============================================================================
// All handlers combined
// ============================================================================
export const allHandlers = [
  ...githubHandlers,
  ...argocdHandlers,
  ...grafanaHandlers,
  ...prometheusHandlers,
  ...kubernetesHandlers,
  ...awsHandlers,
];
