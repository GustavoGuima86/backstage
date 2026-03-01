# Backstage - Production Platform

Production-grade Backstage developer portal integrated with AWS EKS, ArgoCD, Grafana/Prometheus, and GitHub.

## Architecture

This Backstage instance integrates with:
- **Kubernetes (EKS)** — View pods, deployments, and services for each component
- **ArgoCD** — Monitor GitOps deployment status and sync state
- **Grafana** — View dashboards and alerts per service
- **Prometheus** — Metrics proxy for custom queries
- **GitHub** — Source code, CI/CD with GitHub Actions
- **AWS ECR** — Container image registry

## Software Templates

| Template | Description |
|----------|-------------|
| **Java Spring Boot** | Spring Boot 3.x with Gradle, actuator metrics, Prometheus integration |
| **Angular** | Angular 19 with Nginx, standalone components |
| **Python FastAPI** | Python 3.12 with FastAPI, Prometheus instrumentation |
| **Terraform Module** | AWS Terraform with S3 backend, environment-based structure |

All application templates include:
- Multi-stage Docker build
- GitHub Actions CI/CD pipeline (build, test, push to ECR)  
- Helm chart with Ingress (ALB), HPA, PVC, ServiceAccount
- Backstage catalog-info.yaml with K8s, ArgoCD, and Grafana annotations

## Catalog

### Systems
- `aws-eks-platform` — Core EKS platform
- `observability-stack` — Grafana, Prometheus, Loki, Mimir
- `gitops-system` — ArgoCD
- `security-system` — Falco, OpenCost, Gatekeeper

### AWS Resources
EKS, VPC, ECR, RDS, Route53, ACM, S3 (Loki, Mimir, Velero), IAM roles

### Kubernetes Services  
ArgoCD, Grafana, Prometheus, Loki, Mimir, Karpenter, Falco, OpenCost, Istio, AWS LB Controller, External DNS, Velero, EBS CSI, Secrets CSI, Gatekeeper

## Required Environment Variables

### Core
```
POSTGRES_HOST          # PostgreSQL host
POSTGRES_PORT          # PostgreSQL port (default: 5432)
POSTGRES_USER          # PostgreSQL username
POSTGRES_PASSWORD      # PostgreSQL password
POSTGRES_DATABASE      # PostgreSQL database name
```

### GitHub Integration
```
GITHUB_APP_ID              # GitHub App ID
AUTH_GITHUB_CLIENT_ID      # GitHub OAuth App client ID
AUTH_GITHUB_CLIENT_SECRET  # GitHub OAuth App client secret
GITHUB_APP_WEBHOOK_SECRET  # GitHub App webhook secret
GITHUB_APP_PRIVATE_KEY     # GitHub App private key (PEM format)
```

### Kubernetes
```
K8S_CLUSTER_URL            # EKS cluster API server URL
K8S_CLUSTER_NAME           # EKS cluster name
K8S_SERVICE_ACCOUNT_TOKEN  # ServiceAccount token for Backstage
K8S_CLUSTER_CA_DATA        # Base64-encoded cluster CA certificate
```

### ArgoCD
```
ARGOCD_BASE_URL       # ArgoCD server URL (e.g., https://argocd.example.com)
ARGOCD_USERNAME       # ArgoCD admin username
ARGOCD_PASSWORD       # ArgoCD admin password
ARGOCD_AUTH_TOKEN     # ArgoCD API token
```

### Grafana & Prometheus
```
GRAFANA_URL           # Grafana URL (e.g., https://grafana.example.com)
GRAFANA_TOKEN         # Grafana API token (with viewer permissions)
PROMETHEUS_URL        # Prometheus URL (e.g., http://prometheus-server.monitoring:9090)
```

### Production
```
BACKSTAGE_DOMAIN      # Backstage domain (e.g., backstage.example.com)
```

## Kubernetes RBAC Setup

Create a ServiceAccount for Backstage in the cluster:

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: backstage
  namespace: backstage
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: backstage-cluster-reader
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: view
subjects:
  - kind: ServiceAccount
    name: backstage
    namespace: backstage
---
apiVersion: v1
kind: Secret
metadata:
  name: backstage-token
  namespace: backstage
  annotations:
    kubernetes.io/service-account.name: backstage
type: kubernetes.io/service-account-token
```

## Local Development

```bash
# Set required environment variables
export POSTGRES_HOST=localhost
export POSTGRES_PORT=5432
export POSTGRES_USER=backstage
export POSTGRES_PASSWORD=backstage
export POSTGRES_DATABASE=backstage
export DB_CLIENT=pg

# Start
yarn install
yarn dev
```

## Production Deployment

Build and deploy using the included Dockerfile:

```bash
yarn build:backend
docker build -t backstage -f packages/backend/Dockerfile .
```

Deploy to your EKS cluster via ArgoCD by adding to the `argocd-applications` chart in the terraform-aws-kubernetes repo.
