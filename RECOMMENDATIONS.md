# EKS Cluster Access & Backstage Catalog Review

## Executive Summary

This review analyzes the EKS cluster access configuration and provides a comprehensive Backstage catalog for all applications deployed via the terraform-aws-kubernetes repository.

## ✅ Current State - What's Working

### 1. EKS Cluster Access
Your cluster access is **properly configured**:

- **Cluster**: `gustavo` in `eu-central-1`
- **Authentication**: Service Account (in-cluster) ✅
- **IAM Policies**: Comprehensive permissions for:
  - EKS operations (describe, list)
  - Kubernetes resources discovery
  - Secrets Manager access
  - RDS, S3, CloudWatch, Cost Explorer access

### 2. Backstage Configuration
Your `app-config.yaml` includes:

- **Kubernetes Plugin**: ✅ Configured with multiTenant support
- **Custom Resources**: ArgoCD Applications, Karpenter NodePools ✅
- **ArgoCD Integration**: ✅ Connected to cluster
- **Prometheus/Grafana**: ✅ Proxy endpoints configured
- **OpenCost**: ✅ Cost tracking enabled

## 📦 Applications Catalog

### Platform Components (19 applications discovered)

#### Core Infrastructure
1. **ArgoCD** - GitOps continuous delivery
2. **Karpenter** - Node autoscaling
3. **AWS Load Balancer Controller** - Ingress management
4. **External DNS** - Automatic DNS configuration
5. **Backstage** - Developer portal (your app)

#### Observability (6 components)
6. **Prometheus** - Metrics collection
7. **Grafana** - Visualization dashboards
8. **Loki** - Log aggregation
9. **Promtail** - Log collection agent
10. **Mimir** - Long-term metrics storage
11. **OpenCost** - Kubernetes cost monitoring
12. **Falco** - Runtime security monitoring

#### Security & Policy (3 components)
13. **Gatekeeper** - Policy enforcement
14. **Gatekeeper Policies** - Policy definitions
15. **Velero** - Backup and disaster recovery

#### Storage & Secrets (4 components)
16. **EBS CSI Driver** - Persistent volumes
17. **Secrets Store CSI Driver** - Secrets management
18. **CloudNative PG** - PostgreSQL operator
19. **AWS Secrets Manager Provider** - AWS secrets integration

#### Service Mesh
20. **Istio** - Service mesh (network policies enabled)

#### Emerging
21. **AI-SRE** - AI-powered automation tools

## 🔧 Changes Made

### 1. Created Comprehensive Catalog
**File**: `catalog-k8s-components.yaml`

This file defines all platform components with:
- Proper system groupings (eks-platform, observability, security, storage, service-mesh)
- Kubernetes annotations for resource discovery
- Component dependencies
- Links to dashboards and UIs
- API definitions

### 2. Updated Catalog References
**File**: `catalog-entities.yaml`
- Fixed Location target to point to new catalog file

### 3. Enhanced Backstage Component
**File**: `catalog-info.yaml`
- Updated with proper metadata
- Added GitHub repository link
- Added ArgoCD annotation
- Defined API surface
- Set lifecycle to production

## 🎯 Recommended Next Steps

### Immediate Actions

#### 1. Verify Cluster Access (5 min)
```bash
# Test your current access
kubectl get nodes
kubectl get namespaces
kubectl get applications.argoproj.io -n test

# Verify service account permissions
kubectl auth can-i get pods --all-namespaces
kubectl auth can-i get applications.argoproj.io -n test
```

#### 2. Update IAM Policy for Full Kubernetes Access
Your current IAM policy only has EKS read access. Consider adding:

```json
{
  "Sid": "EKSNodeAccess",
  "Effect": "Allow",
  "Action": [
    "eks:AccessKubernetesApi"
  ],
  "Resource": "arn:aws:eks:eu-central-1:156041418374:cluster/gustavo"
}
```

#### 3. Configure RBAC for Backstage Service Account
Ensure the Backstage service account has appropriate permissions:

```yaml
# Add to your k8s directory or terraform
apiVersion: v1
kind: ServiceAccount
metadata:
  name: backstage
  namespace: backstage
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: backstage-read
rules:
  - apiGroups: [""]
    resources: ["pods", "services", "configmaps", "namespaces"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["apps"]
    resources: ["deployments", "replicasets", "statefulsets"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["argoproj.io"]
    resources: ["applications"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["karpenter.sh"]
    resources: ["nodepools", "nodeclaims"]
    verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: backstage-read-binding
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: backstage-read
subjects:
  - kind: ServiceAccount
    name: backstage
    namespace: backstage
```

#### 4. Update Kubernetes CA Data in app-config
If using environment variable, ensure it's properly set:

```bash
# Get the CA data
aws eks describe-cluster --name gustavo --region eu-central-1 \
  --query 'cluster.certificateAuthority.data' --output text
```

Add to your environment:
```bash
export KUBERNETES_CA_DATA="<ca-data-from-above>"
```

### Enhanced Catalog Features

#### 5. Add GitHub Integration for Auto-Discovery
Update `app-config.yaml` to auto-discover components from your repo:

```yaml
catalog:
  locations:
    # ... existing locations ...
    
    # Auto-discover from terraform repo
    - type: url
      target: https://github.com/GustavoGuima86/terraform-aws-kubernetes/blob/new-2026-features/catalog-info.yaml
      rules:
        - allow: [Component, System, API, Resource]
```

Then add a `catalog-info.yaml` in your terraform repo at the root with references to k8s components.

#### 6. Enable Kubernetes Backend Plugin Features
Ensure these plugins are installed in your Backstage backend:

```typescript
// packages/backend/src/index.ts
import { createBackend } from '@backstage/backend-defaults';

const backend = createBackend();
backend.add(import('@backstage/plugin-kubernetes-backend'));
backend.add(import('@backstage/plugin-catalog-backend'));
backend.add(import('@roadiehq/backstage-plugin-argo-cd-backend')); // If not already added
backend.start();
```

#### 7. Configure Cost Insights
Update the OpenCost integration:

```yaml
# app-config.yaml
costInsights:
  engineerCost: 200000
  engineerThreshold: 0.5
  products:
    computeEngine:
      name: Compute
      icon: compute
    cloudStorage:
      name: Storage
      icon: storage
  metrics:
    DAU:
      name: Daily Active Users
      default: true
  currencies:
    - kind: USD
      label: US Dollar
      unit: dollar
      
opencost:
  baseUrl: 'http://opencost.monitoring.svc.cluster.local:9003'
```

### Terraform Repository Updates

#### 8. Add Backstage Catalog to Terraform Repo
In your `terraform-aws-kubernetes` repo, create at root:

**`catalog-info.yaml`**:
```yaml
apiVersion: backstage.io/v1alpha1
kind: Location
metadata:
  name: kubernetes-platform
  description: Kubernetes platform components
spec:
  type: file
  targets:
    - ./k8s/*/catalog-info.yaml
```

Then in each k8s application directory (e.g., `k8s/argocd-core/catalog-info.yaml`):
```yaml
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: argocd-core
  description: ArgoCD Core Installation
spec:
  type: service
  lifecycle: production
  owner: platform-team
```

## 🔍 Access Verification Checklist

- [ ] IAM role has `eks:AccessKubernetesApi` permission
- [ ] Service account exists in `backstage` namespace
- [ ] ClusterRole and ClusterRoleBinding created for Backstage
- [ ] KUBERNETES_CA_DATA environment variable set (if not using in-cluster)
- [ ] Catalog file imported and visible in Backstage UI
- [ ] Kubernetes plugin showing resources
- [ ] ArgoCD applications visible in Backstage
- [ ] Prometheus metrics accessible via proxy
- [ ] Grafana dashboards accessible
- [ ] OpenCost data visible in Cost Insights

## 📊 Expected Results

After implementing these recommendations, you should see:

1. **Catalog**: 25+ components across 5 systems
2. **Kubernetes Tab**: Real-time pod status for all components
3. **ArgoCD Tab**: Deployment status and sync state
4. **Cost Insights**: Per-namespace cost breakdown
5. **Tech Docs**: Documentation for each component
6. **Dependency Graph**: Visual system dependencies

## 🚀 Advanced Features to Consider

### A. TechDocs Generation
Add documentation for each component:
```
k8s/
  argocd-core/
    docs/
      index.md
    mkdocs.yml
    catalog-info.yaml
```

### B. Software Templates
Create scaffolder templates for new services that automatically:
- Generate Kubernetes manifests
- Create ArgoCD applications
- Register in Backstage catalog

### C. GitHub Integration
Enable PR annotations, code coverage, and security scanning results in Backstage.

### D. Custom Dashboards
Create system health dashboards showing:
- Cluster resource utilization
- Application deployment status
- Cost trends
- Security scan results

## 📚 Resources

- [Backstage Kubernetes Plugin](https://backstage.io/docs/features/kubernetes/)
- [ArgoCD Integration](https://roadie.io/backstage/plugins/argo-cd/)
- [Catalog Model](https://backstage.io/docs/features/software-catalog/descriptor-format)
- [AWS EKS Best Practices](https://aws.github.io/aws-eks-best-practices/)

## 🤝 Support

For questions about specific components, refer to:
- ArgoCD: `https://argo-cd.readthedocs.io/`
- Karpenter: `https://karpenter.sh/docs/`
- Backstage: `https://backstage.io/docs/`

---

**Next**: Review the catalog in Backstage UI and verify all components are discoverable.
