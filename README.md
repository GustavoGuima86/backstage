# Backstage Developer Portal

Production-grade [Backstage](https://backstage.io) developer portal with GitHub App integration, Kubernetes, ArgoCD, Grafana/Prometheus observability, and software templates for Java Spring Boot, Angular, Python, and Terraform.

## Table of Contents

- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [GitHub App Setup](#github-app-setup)
- [Local Development](#local-development)
- [Docker Compose (Local)](#docker-compose-local)
- [Testing](#testing)
- [Building for Production](#building-for-production)
- [Pushing to ECR](#pushing-to-ecr)
- [Production Deployment](#production-deployment)
- [Infrastructure Integrations](#infrastructure-integrations)
- [Software Templates](#software-templates)
- [Catalog Structure](#catalog-structure)
- [Project Structure](#project-structure)

---

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│                    Backstage Portal                       │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────┐  │
│  │   Frontend   │  │   Backend    │  │   Plugins      │  │
│  │   (React)    │  │  (Node.js)   │  │  K8s/ArgoCD/   │  │
│  │              │  │              │  │  Grafana/GitHub │  │
│  └──────┬───────┘  └──────┬───────┘  └────────┬───────┘  │
│         └─────────────────┼───────────────────┘          │
│                           │                               │
│                    ┌──────┴───────┐                       │
│                    │  PostgreSQL  │                       │
│                    └──────────────┘                       │
└──────────────────────────────────────────────────────────┘
        │                   │                    │
   ┌────┴────┐     ┌───────┴───────┐     ┌──────┴──────┐
   │ GitHub  │     │  Kubernetes   │     │  Grafana /  │
   │  App    │     │  + ArgoCD     │     │ Prometheus  │
   └─────────┘     └───────────────┘     └─────────────┘
```

## Prerequisites

| Tool       | Version  | Purpose                     |
|------------|----------|-----------------------------|
| Node.js    | 22+      | Runtime                     |
| Yarn       | 4.x      | Package manager             |
| Docker     | 24+      | Container builds            |
| PostgreSQL | 14+      | Database (or use compose)   |
| Git        | 2.30+    | Version control             |

## GitHub App Setup

This project uses a **GitHub App** (not a PAT) for GitHub integration, which provides:
- Fine-grained permissions per repository
- Higher API rate limits
- No dependency on individual user tokens
- Webhook support for catalog auto-discovery

### Create the GitHub App

1. Go to **GitHub Settings > Developer settings > GitHub Apps > New GitHub App**
2. Set the following:

   | Field                     | Value                                              |
   |---------------------------|-----------------------------------------------------|
   | App name                  | `backstage-dev-portal` (or your choice)             |
   | Homepage URL              | `http://localhost:3000`                              |
   | Callback URL              | `http://localhost:7007/api/auth/github/handler/frame`|
   | Webhook URL               | `http://localhost:7007/api/catalog/github/webhook`   |
   | Webhook secret            | Generate a strong secret                            |

3. **Permissions** (Repository):
   - Contents: Read & Write
   - Metadata: Read-only
   - Pull requests: Read & Write
   - Issues: Read & Write
   - Workflows: Read & Write
   - Administration: Read & Write (for creating repos)

4. **Permissions** (Organization):
   - Members: Read-only

5. After creating, note the **App ID** and **Client ID**
6. Generate a **Client Secret**
7. Generate a **Private Key** (download the `.pem` file)
8. Install the app on your GitHub organization/account

### Environment Variables

Copy `.env.example` to `.env` and fill in:

```bash
cp .env.example .env
```

| Variable                    | Description                                       |
|-----------------------------|----------------------------------------------------|
| `GITHUB_APP_ID`             | Your GitHub App ID                                 |
| `AUTH_GITHUB_CLIENT_ID`     | OAuth Client ID from the GitHub App                |
| `AUTH_GITHUB_CLIENT_SECRET` | OAuth Client Secret from the GitHub App            |
| `GITHUB_APP_WEBHOOK_SECRET` | Webhook secret you configured                      |
| `GITHUB_APP_PRIVATE_KEY`    | Full PEM private key content (see below)           |
| `DB_CLIENT`                 | `pg` for PostgreSQL                                |
| `POSTGRES_HOST`             | Database host (e.g., `localhost`)                   |
| `POSTGRES_PORT`             | Database port (default: `5432`)                    |
| `POSTGRES_USER`             | Database user                                      |
| `POSTGRES_PASSWORD`         | Database password                                  |
| `POSTGRES_DATABASE`         | Database name (e.g., `backstage_backend`)          |

**Private Key format** — the multi-line PEM must be passed as a single env var. Options:

```bash
# Option 1: Use $'...' with literal newlines
export GITHUB_APP_PRIVATE_KEY=$'-----BEGIN RSA PRIVATE KEY-----\nMIIE...\n-----END RSA PRIVATE KEY-----'

# Option 2: Read from file
export GITHUB_APP_PRIVATE_KEY=$(cat path/to/private-key.pem)
```

---

## Local Development

### Without Docker (recommended for development)

```bash
# 1. Install dependencies
yarn install

# 2. Set environment variables
export GITHUB_APP_ID=123456
export AUTH_GITHUB_CLIENT_ID=Iv1.xxxxxxxxxx
export AUTH_GITHUB_CLIENT_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
export GITHUB_APP_WEBHOOK_SECRET=your-webhook-secret
export GITHUB_APP_PRIVATE_KEY=$(cat ~/path-to/backstage-app.pem)
export DB_CLIENT=pg
export POSTGRES_HOST=localhost
export POSTGRES_PORT=5432
export POSTGRES_USER=gustavo
export POSTGRES_PASSWORD=your-password
export POSTGRES_DATABASE=backstage_backend

# 3. Start (frontend on :3000, backend on :7007)
yarn start
```

### With infrastructure integrations

```bash
# Set additional env vars for K8s, ArgoCD, Grafana
export K8S_CLUSTER_URL=https://your-eks-api.amazonaws.com
export K8S_CLUSTER_NAME=eks-cluster
export K8S_SERVICE_ACCOUNT_TOKEN=eyJhb...
export K8S_CLUSTER_CA_DATA=LS0tLS1...
export ARGOCD_BASE_URL=https://argocd.example.com
export ARGOCD_AUTH_TOKEN=eyJhb...
export GRAFANA_URL=https://grafana.example.com
export GRAFANA_TOKEN=glsa_xxx

# Start with infrastructure overlay
yarn start --config app-config.yaml --config app-config.infrastructure.yaml
```

---

## Docker Compose (Local)

The fastest way to get a full local environment running with PostgreSQL.

### Option A: CLI wrapper script (recommended)

Pass GitHub App credentials directly as command-line arguments — no `.env` file needed:

```bash
# Start (foreground)
./start-local.sh \
  --github-app-id 12345 \
  --github-client-id Iv1.abc123 \
  --github-client-secret your-client-secret \
  --github-webhook-secret your-webhook-secret \
  --github-private-key-file ~/path-to/private-key.pem

# Start in background
./start-local.sh \
  --github-app-id 12345 \
  --github-client-id Iv1.abc123 \
  --github-client-secret your-client-secret \
  --github-webhook-secret your-webhook-secret \
  --github-private-key-file ~/path-to/private-key.pem \
  --detach

# Force rebuild
./start-local.sh --build \
  --github-app-id 12345 \
  --github-client-id Iv1.abc123 \
  --github-client-secret your-client-secret \
  --github-webhook-secret your-webhook-secret \
  --github-private-key-file ~/path-to/private-key.pem

# View logs / stop
./start-local.sh --logs
./start-local.sh --stop
```

**All CLI flags:**

| Flag                        | Description                              | Default          |
|-----------------------------|------------------------------------------|------------------|
| `--github-app-id`           | GitHub App ID                            | *(required)*     |
| `--github-client-id`        | GitHub OAuth Client ID                   | *(required)*     |
| `--github-client-secret`    | GitHub OAuth Client Secret               | *(required)*     |
| `--github-webhook-secret`   | GitHub App Webhook Secret                | *(required)*     |
| `--github-private-key`      | PEM key content (as string)              | *(required)*     |
| `--github-private-key-file` | Path to PEM key file (alternative)       | *(required)*     |
| `--postgres-user`           | PostgreSQL user                          | `backstage`      |
| `--postgres-password`       | PostgreSQL password                      | `backstage`      |
| `--postgres-db`             | PostgreSQL database name                 | `backstage_backend` |
| `--build`                   | Force rebuild the Docker image           | cached           |
| `--detach` / `-d`           | Run in detached (background) mode        | foreground       |
| `--stop`                    | Stop containers and exit                 | —                |
| `--logs`                    | Follow container logs                    | —                |

### Option B: Using .env file

```bash
# 1. Copy and configure env file
cp .env.example .env
# Edit .env with your GitHub App credentials

# 2. Build and start
docker compose up --build

# 3. Access at http://localhost:7007

# Stop
docker compose down

# Stop and remove data
docker compose down -v
```

### What's included

- **PostgreSQL 16** with persistent volume and health checks
- **Backstage** container (backend + bundled frontend) with health checks
- Automatic database initialization
- Full multi-stage Docker build from source (no pre-build required)

---

## Testing

### Run all tests

```bash
yarn test --watchAll=false
```

### Run tests by workspace

```bash
# Backend tests (unit + integration)
yarn workspace backend test --watchAll=false

# Frontend tests (unit + component)
yarn workspace app test --watchAll=false
```

### Run tests with coverage

```bash
yarn test:all
```

### Test structure

```
packages/
├── backend/src/
│   ├── index.test.ts              # Backend creation smoke test
│   ├── plugins.test.ts            # Verifies all 16 backend plugins resolve
│   ├── catalog.test.ts            # Validates all catalog YAML files
│   ├── integration.test.ts        # Integration tests with MSW mocked APIs
│   └── __testUtils__/
│       ├── handlers.ts            # MSW request handlers for all services
│       └── server.ts              # MSW server setup
└── app/src/
    ├── App.test.tsx               # App rendering smoke test
    ├── apis.test.ts               # API factory tests
    └── components/catalog/
        └── EntityPage.test.tsx    # Plugin import verification tests
```

### What's tested

| Test Suite           | Count | What it covers                                              |
|----------------------|-------|--------------------------------------------------------------|
| Backend Smoke        | 2     | `createBackend` works, can create instance                   |
| Plugin Resolution    | 16    | All backend plugin modules are importable                    |
| Catalog Validation   | 11    | All YAML files well-formed, templates have required fields   |
| Integration (MSW)    | 30    | GitHub, ArgoCD, Grafana, Prometheus, K8s, AWS API contracts  |
| Frontend APIs        | 4     | API factories and plugin availability                        |
| EntityPage Imports   | 8     | All frontend plugin components importable                    |
| App Render           | 1     | Full app renders without crash                               |
| **Total**            | **73**|                                                              |

### Mocked services in integration tests

The integration tests use [MSW (Mock Service Worker)](https://mswjs.io/) to intercept HTTP requests:

- **GitHub API** — user auth, repo listing, repo creation (scaffolder), content reading, installation tokens
- **ArgoCD** — list applications, get application, sync application
- **Grafana** — search dashboards, get dashboard by UID, unified alerts
- **Prometheus** — instant queries, range queries
- **Kubernetes** — namespaces, pods, deployments, services, ingresses, ArgoCD CRDs
- **AWS** — ECR describe repositories, EKS describe cluster, S3 list buckets

---

## Building for Production

### Build Docker image

The Dockerfile is a full multi-stage build — no local pre-build step required:

```bash
# Build the image (compiles TypeScript and bundles frontend+backend inside Docker)
docker build -f packages/backend/Dockerfile -t backstage .

# Or using the convenience script
yarn build-image
```

### Test the image locally

```bash
docker run --rm -it \
  -p 7007:7007 \
  -e POSTGRES_HOST=host.docker.internal \
  -e POSTGRES_PORT=5432 \
  -e POSTGRES_USER=backstage \
  -e POSTGRES_PASSWORD=backstage \
  -e POSTGRES_DATABASE=backstage_backend \
  -e GITHUB_APP_ID=your-app-id \
  -e AUTH_GITHUB_CLIENT_ID=your-client-id \
  -e AUTH_GITHUB_CLIENT_SECRET=your-client-secret \
  -e GITHUB_APP_WEBHOOK_SECRET=your-webhook-secret \
  -e GITHUB_APP_PRIVATE_KEY="$(cat ~/path-to/private-key.pem)" \
  backstage
```

---

## Pushing to ECR

### Prerequisites

- AWS CLI configured (`aws configure`)
- ECR repository created

### Steps

```bash
# 1. Set variables
export AWS_ACCOUNT_ID=123456789012
export AWS_REGION=eu-west-1
export ECR_REPO=backstage

# 2. Authenticate Docker with ECR
aws ecr get-login-password --region $AWS_REGION | \
  docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com

# 3. Build the image (full multi-stage build, no pre-build needed)
docker build -f packages/backend/Dockerfile \
  -t $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO:latest \
  -t $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO:$(git rev-parse --short HEAD) \
  .

# 4. Push to ECR
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO:latest
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO:$(git rev-parse --short HEAD)
```

### Create ECR repository (if it doesn't exist)

```bash
aws ecr create-repository \
  --repository-name backstage \
  --image-scanning-configuration scanOnPush=true \
  --region $AWS_REGION
```

---

## Production Deployment

The Docker image uses `app-config.yaml` + `app-config.production.yaml` by default.

### Required environment variables for production

| Variable                      | Description                              |
|-------------------------------|------------------------------------------|
| `BACKSTAGE_DOMAIN`            | Public domain (e.g. `backstage.example.com`) |
| `POSTGRES_HOST`               | RDS endpoint                             |
| `POSTGRES_PORT`               | Usually `5432`                           |
| `POSTGRES_USER`               | DB user                                  |
| `POSTGRES_PASSWORD`           | DB password                              |
| `GITHUB_APP_ID`               | GitHub App ID                            |
| `AUTH_GITHUB_CLIENT_ID`       | OAuth Client ID                          |
| `AUTH_GITHUB_CLIENT_SECRET`   | OAuth Client Secret                      |
| `GITHUB_APP_WEBHOOK_SECRET`   | Webhook secret                           |
| `GITHUB_APP_PRIVATE_KEY`      | PEM private key                          |
| `K8S_CLUSTER_URL`             | EKS API endpoint                         |
| `K8S_CLUSTER_NAME`            | Cluster name                             |
| `K8S_SERVICE_ACCOUNT_TOKEN`   | SA token for Backstage                   |
| `K8S_CLUSTER_CA_DATA`         | Base64 CA cert                           |
| `ARGOCD_BASE_URL`             | ArgoCD server URL                        |
| `ARGOCD_USERNAME`             | ArgoCD username                          |
| `ARGOCD_PASSWORD`             | ArgoCD password                          |
| `ARGOCD_AUTH_TOKEN`           | ArgoCD API token                         |
| `GRAFANA_URL`                 | Grafana URL                              |
| `GRAFANA_TOKEN`               | Grafana API token                        |
| `PROMETHEUS_URL`              | Prometheus URL                           |

### Kubernetes RBAC for Backstage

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
  name: backstage-sa-token
  namespace: backstage
  annotations:
    kubernetes.io/service-account.name: backstage
type: kubernetes.io/service-account-token
```

---

## Infrastructure Integrations

| Integration    | Plugin                                  | Status    |
|----------------|-----------------------------------------|-----------|
| Kubernetes     | `@backstage/plugin-kubernetes`          | Installed |
| ArgoCD         | `@roadiehq/backstage-plugin-argo-cd`   | Installed |
| Grafana        | `@backstage-community/plugin-grafana`  | Installed |
| GitHub Actions | `@backstage-community/plugin-github-actions` | Installed |
| Cost Insights  | `@backstage-community/plugin-cost-insights`  | Installed |

These show conditionally on entity pages — components only display when the entity has the relevant annotations.

---

## Software Templates

| Template        | Language   | CI/CD            | Docker | Helm |
|-----------------|------------|------------------|--------|------|
| Java Spring Boot| Java 21    | GitHub Actions   | ✅     | ✅   |
| Angular         | TypeScript | GitHub Actions   | ✅     | ✅   |
| Python FastAPI  | Python 3.x | GitHub Actions   | ✅     | ✅   |
| Terraform Module| HCL        | GitHub Actions   | N/A    | N/A  |

All app templates include:
- Multi-stage Dockerfile building to ECR
- Helm chart with ALB ingress, HPA, PVC, pod security
- GitHub Actions pipeline: lint → test → build → push to ECR → update Helm values

---

## Catalog Structure

```
examples/
├── entities.yaml                    # Example component
├── org.yaml                         # Users and groups
├── catalog/
│   ├── platform-system.yaml         # Domain, Systems (EKS, observability, GitOps, security)
│   ├── aws-resources.yaml           # AWS resources (EKS, VPC, ECR, RDS, Route53, S3, IAM)
│   └── k8s-services.yaml           # K8s services (ArgoCD, Grafana, Prometheus, Istio, etc.)
└── templates/
    ├── java-springboot/             # Java Spring Boot template + content
    ├── angular/                     # Angular template + content
    ├── python/                      # Python FastAPI template + content
    └── terraform-module/            # Terraform template + content
```

---

## Project Structure

```
backstage/
├── app-config.yaml                  # Base config (dev)
├── app-config.docker.yaml           # Docker compose overlay
├── app-config.infrastructure.yaml   # K8s/ArgoCD/Grafana overlay
├── app-config.production.yaml       # Production overlay
├── docker-compose.yaml              # Local Docker environment
├── start-local.sh                   # CLI wrapper for docker-compose
├── .env.example                     # Environment variable template
├── .dockerignore                    # Docker build context filter
├── packages/
│   ├── app/                         # Frontend (React)
│   │   ├── src/
│   │   │   ├── App.tsx              # App routes and sign-in
│   │   │   ├── apis.ts              # API factories
│   │   │   └── components/catalog/
│   │   │       └── EntityPage.tsx   # Entity page with plugin cards
│   │   └── package.json
│   └── backend/                     # Backend (Node.js)
│       ├── src/
│       │   └── index.ts             # Backend plugin registration
│       ├── Dockerfile               # Multi-stage build (source → production)
│       └── package.json
└── examples/                        # Catalog data and templates
```
