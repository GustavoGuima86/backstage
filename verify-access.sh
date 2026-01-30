#!/bin/bash
# Backstage EKS Access Verification Script

set -e

echo "🔍 Backstage EKS Cluster Access Verification"
echo "=============================================="
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

CLUSTER_NAME="gustavo"
REGION="eu-central-1"
NAMESPACE="backstage"

# Function to print status
print_status() {
    if [ $1 -eq 0 ]; then
        echo -e "${GREEN}✓${NC} $2"
    else
        echo -e "${RED}✗${NC} $2"
    fi
}

echo "1. Checking AWS CLI configuration..."
if aws sts get-caller-identity &> /dev/null; then
    ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
    print_status 0 "AWS CLI configured (Account: $ACCOUNT_ID)"
else
    print_status 1 "AWS CLI not configured"
    exit 1
fi

echo ""
echo "2. Checking EKS cluster access..."
if aws eks describe-cluster --name $CLUSTER_NAME --region $REGION &> /dev/null; then
    print_status 0 "EKS cluster '$CLUSTER_NAME' accessible"
else
    print_status 1 "Cannot access EKS cluster '$CLUSTER_NAME'"
    exit 1
fi

echo ""
echo "3. Updating kubeconfig..."
if aws eks update-kubeconfig --name $CLUSTER_NAME --region $REGION &> /dev/null; then
    print_status 0 "Kubeconfig updated"
else
    print_status 1 "Failed to update kubeconfig"
fi

echo ""
echo "4. Testing kubectl access..."
if kubectl cluster-info &> /dev/null; then
    print_status 0 "kubectl can connect to cluster"
else
    print_status 1 "kubectl cannot connect to cluster"
    exit 1
fi

echo ""
echo "5. Checking namespaces..."
NAMESPACES=("backstage" "test" "monitoring" "kube-system" "tooling")
for ns in "${NAMESPACES[@]}"; do
    if kubectl get namespace $ns &> /dev/null; then
        print_status 0 "Namespace '$ns' exists"
    else
        print_status 1 "Namespace '$ns' not found"
    fi
done

echo ""
echo "6. Checking Backstage deployment..."
if kubectl get deployment -n $NAMESPACE backstage &> /dev/null; then
    REPLICAS=$(kubectl get deployment -n $NAMESPACE backstage -o jsonpath='{.status.readyReplicas}')
    print_status 0 "Backstage deployment found ($REPLICAS replicas ready)"
else
    echo -e "${YELLOW}⚠${NC} Backstage deployment not found (may not be deployed yet)"
fi

echo ""
echo "7. Checking Backstage service account..."
if kubectl get serviceaccount -n $NAMESPACE backstage &> /dev/null; then
    print_status 0 "Backstage service account exists"
else
    echo -e "${YELLOW}⚠${NC} Backstage service account not found"
    echo "   Consider creating it with proper RBAC permissions"
fi

echo ""
echo "8. Checking ArgoCD..."
if kubectl get applications.argoproj.io -n test &> /dev/null; then
    APP_COUNT=$(kubectl get applications.argoproj.io -n test --no-headers 2>/dev/null | wc -l)
    print_status 0 "ArgoCD applications accessible ($APP_COUNT apps)"
else
    print_status 1 "Cannot access ArgoCD applications"
fi

echo ""
echo "9. Checking platform components..."
COMPONENTS=(
    "kube-system:deployment:karpenter"
    "kube-system:deployment:aws-load-balancer-controller"
    "monitoring:deployment:kube-prometheus-grafana"
    "monitoring:statefulset:prometheus-kube-prometheus-prometheus"
    "test:statefulset:argo-argocd-application-controller"
)

for component in "${COMPONENTS[@]}"; do
    IFS=':' read -r ns type name <<< "$component"
    if kubectl get $type -n $ns $name &> /dev/null; then
        print_status 0 "$name (in $ns)"
    else
        echo -e "${YELLOW}⚠${NC} $name not found in $ns"
    fi
done

echo ""
echo "10. Checking custom resources..."
if kubectl get nodepools.karpenter.sh &> /dev/null 2>&1; then
    NODEPOOL_COUNT=$(kubectl get nodepools.karpenter.sh --no-headers 2>/dev/null | wc -l)
    print_status 0 "Karpenter NodePools accessible ($NODEPOOL_COUNT pools)"
else
    echo -e "${YELLOW}⚠${NC} Cannot access Karpenter NodePools"
fi

echo ""
echo "11. Checking RBAC permissions..."
PERMISSIONS=(
    "pods:get"
    "deployments:list"
    "services:watch"
    "applications.argoproj.io:get"
)

for perm in "${PERMISSIONS[@]}"; do
    IFS=':' read -r resource verb <<< "$perm"
    if kubectl auth can-i $verb $resource --all-namespaces &> /dev/null; then
        print_status 0 "Can $verb $resource"
    else
        echo -e "${YELLOW}⚠${NC} Cannot $verb $resource (RBAC may need configuration)"
    fi
done

echo ""
echo "12. Getting cluster CA certificate..."
CA_DATA=$(aws eks describe-cluster --name $CLUSTER_NAME --region $REGION --query 'cluster.certificateAuthority.data' --output text 2>/dev/null)
if [ -n "$CA_DATA" ]; then
    print_status 0 "Cluster CA certificate retrieved"
    echo "   Set KUBERNETES_CA_DATA environment variable:"
    echo "   export KUBERNETES_CA_DATA=\"$CA_DATA\""
else
    print_status 1 "Failed to retrieve cluster CA certificate"
fi

echo ""
echo "13. Checking proxy endpoints..."
ENDPOINTS=(
    "http://kube-prometheus-prometheus.monitoring.svc.cluster.local:9090"
    "http://kube-prometheus-grafana.monitoring.svc.cluster.local:80"
    "http://argo-argocd-server.test.svc.cluster.local:80"
    "http://opencost.monitoring.svc.cluster.local:9003"
)

for endpoint in "${ENDPOINTS[@]}"; do
    SERVICE=$(echo $endpoint | sed -E 's|http://([^.]+)\.([^.]+).*|\1 in \2|')
    NS=$(echo $endpoint | sed -E 's|http://[^.]+\.([^.]+).*|\1|')
    SVC=$(echo $endpoint | sed -E 's|http://([^.]+)\..*|\1|')
    
    if kubectl get svc -n $NS $SVC &> /dev/null; then
        print_status 0 "$SERVICE service exists"
    else
        echo -e "${YELLOW}⚠${NC} $SERVICE service not found"
    fi
done

echo ""
echo "=============================================="
echo "Verification complete!"
echo ""
echo "📋 Summary:"
echo "   - Cluster: $CLUSTER_NAME"
echo "   - Region: $REGION"
echo "   - Account: $ACCOUNT_ID"
echo ""
echo "Next steps:"
echo "1. Review any warnings (⚠) above"
echo "2. Create RBAC permissions if needed"
echo "3. Deploy/update catalog files"
echo "4. Restart Backstage to pick up new catalog"
echo ""
echo "To view all catalog entities:"
echo "   cat catalog-k8s-components.yaml"
echo ""
echo "To test Backstage catalog discovery:"
echo "   kubectl port-forward -n backstage svc/backstage 7007:7007"
echo "   open http://localhost:7007/catalog"
