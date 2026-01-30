#!/bin/bash
# Quick deploy script for Backstage

set -e

echo "🚀 Starting Backstage deployment..."

# Configuration
AWS_REGION=${AWS_REGION:-us-east-1}
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
ECR_REPO="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/backstage"
NAMESPACE="backstage"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}Step 1: Building Docker image...${NC}"
yarn install --frozen-lockfile
yarn tsc
yarn build:backend

docker build . -f packages/backend/Dockerfile --tag backstage:latest

echo -e "${YELLOW}Step 2: Pushing to ECR...${NC}"
aws ecr create-repository --repository-name backstage --region ${AWS_REGION} 2>/dev/null || true
aws ecr get-login-password --region ${AWS_REGION} | docker login --username AWS --password-stdin ${ECR_REPO}

docker tag backstage:latest ${ECR_REPO}:latest
docker push ${ECR_REPO}:latest

echo -e "${YELLOW}Step 3: Updating Kubernetes manifests...${NC}"
sed -i.bak "s|image: backstage:latest|image: ${ECR_REPO}:latest|g" k8s/deployment.yaml

echo -e "${YELLOW}Step 4: Applying Kubernetes resources...${NC}"
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/rbac.yaml
kubectl apply -f k8s/secrets.yaml
kubectl apply -f k8s/postgres.yaml

echo "Waiting for PostgreSQL to be ready..."
kubectl wait --for=condition=ready pod -l app=postgres -n ${NAMESPACE} --timeout=300s

kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml
kubectl apply -f k8s/ingress.yaml

echo -e "${GREEN}✅ Deployment initiated!${NC}"
echo ""
echo "Monitor deployment:"
echo "  kubectl get pods -n ${NAMESPACE} -w"
echo ""
echo "View logs:"
echo "  kubectl logs -f -n ${NAMESPACE} -l app=backstage"
echo ""
echo "Port-forward for testing:"
echo "  kubectl port-forward -n ${NAMESPACE} svc/backstage 7007:80"
