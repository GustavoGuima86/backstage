#!/usr/bin/env bash
# =============================================================================
# Backstage Local Development Launcher
# =============================================================================
# Starts Backstage + PostgreSQL using docker-compose, passing configuration
# via command-line arguments instead of requiring a .env file.
#
# Usage:
#   ./start-local.sh \
#     --github-app-id 12345 \
#     --github-client-id Iv1.abc123 \
#     --github-client-secret secret123 \
#     --github-private-key "$(cat path/to/private-key.pem)"
#
# All flags:
#   --github-app-id           GitHub App ID (required)
#   --github-client-id        GitHub OAuth Client ID (required)
#   --github-client-secret    GitHub OAuth Client Secret (required)
#   --github-webhook-secret   GitHub App Webhook Secret (optional, only if webhooks enabled)
#   --github-private-key      GitHub App Private Key PEM content (required)
#   --github-private-key-file Path to GitHub App Private Key PEM file
#   --postgres-user            PostgreSQL user (default: backstage)
#   --postgres-password        PostgreSQL password (default: backstage)
#   --postgres-db              PostgreSQL database (default: backstage_backend)
#   --k8s-cluster-url         Kubernetes API server URL (e.g. https://1.2.3.4)
#   --k8s-cluster-name        Display name for the cluster in Backstage
#   --k8s-service-account-token  ServiceAccount token with read access
#   --k8s-ca-data             Base64-encoded cluster CA certificate
#   --k8s-skip-tls-verify     Set to 'true' to skip TLS verification (default: false)
#   --domain                  Base domain shared by all in-cluster services.
#                              Auto-sets ArgoCD, Grafana, Prometheus URLs:
#                              https://argocd.<domain>, https://grafana.<domain>,
#                              https://prometheus.<domain>.
#                              Individual URL flags override this.
#   --grafana-url             Grafana URL (overrides --domain)
#   --grafana-token           Grafana service account token
#   --prometheus-url          Prometheus URL (overrides --domain)
#   --argocd-url              ArgoCD URL (overrides --domain)
#   --argocd-token            ArgoCD API token
#   --argocd-username         ArgoCD username (alternative to token auth)
#   --argocd-password         ArgoCD password (alternative to token auth)
#   --auto-secrets            Read ArgoCD + Grafana credentials from Kubernetes
#                              secrets automatically using kubectl (requires
#                              kubectl configured and pointing at the cluster):
#                                argocd-initial-admin-secret  (ns: argocd)
#                                <grafana-secret-name>        (ns: monitoring)
#                              Skips any credential already set via flags/env.
#   --grafana-secret-name     K8s secret holding Grafana admin credentials
#                              (default: kube-prometheus-stack-grafana)
#   --helm-values <file>      Load defaults from a Helm values.yaml file.
#                              Reads: domain, github.appId, github.clientId,
#                              github.clientSecret, github.webhookSecret,
#                              github.privateKey, github.privateKeyFile (custom),
#                              postgres.host/user/password/database,
#                              argocd.url, grafana.url, prometheus.url.
#                              Requires yq (https://github.com/mikefarah/yq).
#   --build                   Force rebuild the Docker image before starting
#   --detach / -d             Run in detached mode
#   --stop                    Stop all running containers and exit
#   --logs                    Show logs of running containers and exit
#
# Environment variables from .env file are also loaded if present,
# but CLI arguments take precedence.
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# ---- Defaults ----
POSTGRES_USER="${POSTGRES_USER:-backstage}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-backstage}"
POSTGRES_DATABASE="${POSTGRES_DATABASE:-backstage_backend}"
GITHUB_APP_ID="${GITHUB_APP_ID:-}"
AUTH_GITHUB_CLIENT_ID="${AUTH_GITHUB_CLIENT_ID:-}"
AUTH_GITHUB_CLIENT_SECRET="${AUTH_GITHUB_CLIENT_SECRET:-}"
GITHUB_APP_WEBHOOK_SECRET="${GITHUB_APP_WEBHOOK_SECRET:-}"
GITHUB_APP_PRIVATE_KEY="${GITHUB_APP_PRIVATE_KEY:-}"

# Kubernetes cluster (optional)
K8S_CLUSTER_URL="${K8S_CLUSTER_URL:-}"

# Observability & GitOps (optional)
# Set --domain to derive all three URLs at once; individual flags override.
DOMAIN_NAME="${DOMAIN_NAME:-}"
GRAFANA_URL="${GRAFANA_URL:-}"
GRAFANA_TOKEN="${GRAFANA_TOKEN:-}"
PROMETHEUS_URL="${PROMETHEUS_URL:-}"
ARGOCD_BASE_URL="${ARGOCD_BASE_URL:-}"
ARGOCD_AUTH_TOKEN="${ARGOCD_AUTH_TOKEN:-}"
ARGOCD_USERNAME="${ARGOCD_USERNAME:-}"
ARGOCD_PASSWORD="${ARGOCD_PASSWORD:-}"

# Auto-secrets: read credentials from K8s secrets via kubectl
AUTO_SECRETS="${AUTO_SECRETS:-false}"
GRAFANA_SECRET_NAME="${GRAFANA_SECRET_NAME:-kube-prometheus-stack-grafana}"
HELM_VALUES_FILE=""
K8S_CLUSTER_NAME="${K8S_CLUSTER_NAME:-local}"
K8S_SERVICE_ACCOUNT_TOKEN="${K8S_SERVICE_ACCOUNT_TOKEN:-}"
K8S_CLUSTER_CA_DATA="${K8S_CLUSTER_CA_DATA:-}"
K8S_SKIP_TLS_VERIFY="${K8S_SKIP_TLS_VERIFY:-false}"

BUILD_FLAG=""
DETACH_FLAG=""
ACTION="up"

# ---- Parse arguments ----
while [[ $# -gt 0 ]]; do
  case "$1" in
    --github-app-id)
      GITHUB_APP_ID="$2"; shift 2 ;;
    --github-client-id)
      AUTH_GITHUB_CLIENT_ID="$2"; shift 2 ;;
    --github-client-secret)
      AUTH_GITHUB_CLIENT_SECRET="$2"; shift 2 ;;
    --github-webhook-secret)
      GITHUB_APP_WEBHOOK_SECRET="$2"; shift 2 ;;
    --github-private-key)
      GITHUB_APP_PRIVATE_KEY="$2"; shift 2 ;;
    --github-private-key-file)
      GITHUB_APP_PRIVATE_KEY="$(cat "$2")"; shift 2 ;;
    --k8s-cluster-url)
      K8S_CLUSTER_URL="$2"; shift 2 ;;
    --k8s-cluster-name)
      K8S_CLUSTER_NAME="$2"; shift 2 ;;
    --k8s-service-account-token)
      K8S_SERVICE_ACCOUNT_TOKEN="$2"; shift 2 ;;
    --k8s-ca-data)
      K8S_CLUSTER_CA_DATA="$2"; shift 2 ;;
    --k8s-skip-tls-verify)
      K8S_SKIP_TLS_VERIFY="$2"; shift 2 ;;
    --domain)
      DOMAIN_NAME="$2"; shift 2 ;;
    --grafana-url)
      GRAFANA_URL="$2"; shift 2 ;;
    --grafana-token)
      GRAFANA_TOKEN="$2"; shift 2 ;;
    --prometheus-url)
      PROMETHEUS_URL="$2"; shift 2 ;;
    --argocd-url)
      ARGOCD_BASE_URL="$2"; shift 2 ;;
    --argocd-token)
      ARGOCD_AUTH_TOKEN="$2"; shift 2 ;;
    --argocd-username)
      ARGOCD_USERNAME="$2"; shift 2 ;;
    --argocd-password)
      ARGOCD_PASSWORD="$2"; shift 2 ;;
    --auto-secrets)
      AUTO_SECRETS=true; shift ;;
    --grafana-secret-name)
      GRAFANA_SECRET_NAME="$2"; shift 2 ;;
    --helm-values)
      HELM_VALUES_FILE="$2"; shift 2 ;;
    --postgres-user)
      POSTGRES_USER="$2"; shift 2 ;;
    --postgres-password)
      POSTGRES_PASSWORD="$2"; shift 2 ;;
    --postgres-db)
      POSTGRES_DATABASE="$2"; shift 2 ;;
    --build)
      BUILD_FLAG="--build"; shift ;;
    --detach|-d)
      DETACH_FLAG="--detach"; shift ;;
    --stop)
      ACTION="stop"; shift ;;
    --logs)
      ACTION="logs"; shift ;;
    --help|-h)
      head -35 "$0" | tail -30
      exit 0 ;;
    *)
      echo "Unknown option: $1" >&2
      echo "Run '$0 --help' for usage." >&2
      exit 1 ;;
  esac
done

# ---- Load defaults from Helm values.yaml (--helm-values) ----
if [[ -n "$HELM_VALUES_FILE" ]]; then
  if ! command -v yq &>/dev/null; then
    echo "ERROR: --helm-values requires 'yq'. Install: brew install yq" >&2
    exit 1
  fi
  if [[ ! -f "$HELM_VALUES_FILE" ]]; then
    echo "ERROR: values file not found: $HELM_VALUES_FILE" >&2
    exit 1
  fi
  echo "Loading defaults from Helm values: $HELM_VALUES_FILE"
  _yq() { yq e "$1" "$HELM_VALUES_FILE" 2>/dev/null | grep -v '^null$' || true; }

  # Only set if not already provided by env / earlier flags
  : "${DOMAIN_NAME:=$(_yq '.domain')}"
  : "${GITHUB_APP_ID:=$(_yq '.github.appId')}"
  : "${AUTH_GITHUB_CLIENT_ID:=$(_yq '.github.clientId')}"
  : "${AUTH_GITHUB_CLIENT_SECRET:=$(_yq '.github.clientSecret')}"
  : "${GITHUB_APP_WEBHOOK_SECRET:=$(_yq '.github.webhookSecret')}"

  # Private key: support both inline PEM in values and a file path (custom key)
  if [[ -z "$GITHUB_APP_PRIVATE_KEY" ]]; then
    _pk="$(_yq '.github.privateKey')"
    if [[ -n "$_pk" && "$_pk" != '""' ]]; then
      GITHUB_APP_PRIVATE_KEY="$_pk"
    fi
    _pkf="$(_yq '.github.privateKeyFile')"
    if [[ -z "$GITHUB_APP_PRIVATE_KEY" && -n "$_pkf" && -f "$_pkf" ]]; then
      GITHUB_APP_PRIVATE_KEY="$(cat "$_pkf")"
    fi
    unset _pk _pkf
  fi

  : "${POSTGRES_USER:=$(_yq '.postgres.user')}"
  : "${POSTGRES_PASSWORD:=$(_yq '.postgres.password')}"
  : "${POSTGRES_DATABASE:=$(_yq '.postgres.database')}"

  # Postgres host is only useful when running outside docker-compose
  _ph="$(_yq '.postgres.host')"
  [[ -n "$_ph" ]] && export POSTGRES_HOST="$_ph"
  unset _ph

  : "${ARGOCD_BASE_URL:=$(_yq '.argocd.url')}"
  : "${GRAFANA_URL:=$(_yq '.grafana.url')}"
  : "${PROMETHEUS_URL:=$(_yq '.prometheus.url')}"
  _gsn="$(_yq '.grafana.adminSecretName')"
  [[ -n "$_gsn" ]] && GRAFANA_SECRET_NAME="$_gsn"
  unset _gsn _yq
  echo "  Done loading values."
fi

# ---- Auto-derive service URLs from --domain if individual URLs not set ----
if [[ -n "$DOMAIN_NAME" ]]; then
  : "${ARGOCD_BASE_URL:=https://argocd.${DOMAIN_NAME}}"
  : "${GRAFANA_URL:=https://grafana.${DOMAIN_NAME}}"
  : "${PROMETHEUS_URL:=https://prometheus.${DOMAIN_NAME}}"
fi

# ---- Read credentials from Kubernetes secrets (--auto-secrets) ----
if [[ "$AUTO_SECRETS" == "true" ]]; then
  if ! command -v kubectl &>/dev/null; then
    echo "WARNING: --auto-secrets requires kubectl in PATH. Skipping." >&2
  else
    echo "Reading credentials from Kubernetes secrets..."

    # ── ArgoCD: argocd-initial-admin-secret ──────────────────────────────────
    if [[ -z "$ARGOCD_AUTH_TOKEN" && -z "$ARGOCD_PASSWORD" ]]; then
      _argocd_pass="$(kubectl get secret argocd-initial-admin-secret \
        -n argocd -o jsonpath='{.data.password}' 2>/dev/null | base64 -d)" || true
      if [[ -n "$_argocd_pass" ]]; then
        ARGOCD_USERNAME="${ARGOCD_USERNAME:-admin}"
        ARGOCD_PASSWORD="$_argocd_pass"
        echo "  ✓ ArgoCD: read admin password from argocd-initial-admin-secret"
      else
        echo "  ✗ ArgoCD: argocd-initial-admin-secret not found (check namespace/context)"
      fi
      unset _argocd_pass
    else
      echo "  - ArgoCD: credentials already set, skipping secret lookup"
    fi

    # ── Grafana: read admin creds → create/retrieve Viewer service account token ─
    if [[ -z "$GRAFANA_TOKEN" ]]; then
      _gf_user="$(kubectl get secret "$GRAFANA_SECRET_NAME" \
        -n monitoring -o jsonpath='{.data.admin-user}' 2>/dev/null | base64 -d)" || true
      _gf_pass="$(kubectl get secret "$GRAFANA_SECRET_NAME" \
        -n monitoring -o jsonpath='{.data.admin-password}' 2>/dev/null | base64 -d)" || true

      if [[ -n "$_gf_user" && -n "$_gf_pass" && -n "$GRAFANA_URL" ]]; then
        # Find or create a 'backstage' service account
        _sa_id="$(curl -sf \
          -u "${_gf_user}:${_gf_pass}" \
          "${GRAFANA_URL}/api/serviceaccounts/search?query=backstage" 2>/dev/null \
          | grep -o '"id":[0-9]*' | head -1 | cut -d: -f2)" || true

        if [[ -z "$_sa_id" ]]; then
          _sa_id="$(curl -sf -X POST \
            -u "${_gf_user}:${_gf_pass}" \
            -H 'Content-Type: application/json' \
            "${GRAFANA_URL}/api/serviceaccounts" \
            -d '{"name":"backstage","role":"Viewer"}' 2>/dev/null \
            | grep -o '"id":[0-9]*' | head -1 | cut -d: -f2)" || true
        fi

        if [[ -n "$_sa_id" ]]; then
          GRAFANA_TOKEN="$(curl -sf -X POST \
            -u "${_gf_user}:${_gf_pass}" \
            -H 'Content-Type: application/json' \
            "${GRAFANA_URL}/api/serviceaccounts/${_sa_id}/tokens" \
            -d '{"name":"backstage-token"}' 2>/dev/null \
            | grep -o '"key":"[^"]*"' | cut -d'"' -f4)" || true
          [[ -n "$GRAFANA_TOKEN" ]] && echo "  ✓ Grafana: created Viewer service account token" \
            || echo "  ✗ Grafana: service account found but token creation failed"
        else
          echo "  ✗ Grafana: could not create service account (check Grafana URL: ${GRAFANA_URL:-not set})"
        fi
        unset _sa_id
      elif [[ -z "$GRAFANA_URL" ]]; then
        echo "  ✗ Grafana: GRAFANA_URL not set — use --grafana-url or --domain first"
      else
        echo "  ✗ Grafana: secret '${GRAFANA_SECRET_NAME}' not found in monitoring namespace"
      fi
      unset _gf_user _gf_pass
    else
      echo "  - Grafana: GRAFANA_TOKEN already set, skipping secret lookup"
    fi
  fi
fi

# ---- Handle stop / logs ----
if [[ "$ACTION" == "stop" ]]; then
  echo "Stopping Backstage containers..."
  docker compose down
  exit 0
fi

if [[ "$ACTION" == "logs" ]]; then
  docker compose logs -f
  exit 0
fi

# ---- Validate required parameters ----
MISSING=()
[[ -z "$GITHUB_APP_ID" ]]              && MISSING+=("--github-app-id or GITHUB_APP_ID")
[[ -z "$AUTH_GITHUB_CLIENT_ID" ]]      && MISSING+=("--github-client-id or AUTH_GITHUB_CLIENT_ID")
[[ -z "$AUTH_GITHUB_CLIENT_SECRET" ]]   && MISSING+=("--github-client-secret or AUTH_GITHUB_CLIENT_SECRET")
[[ -z "$GITHUB_APP_PRIVATE_KEY" ]]      && MISSING+=("--github-private-key / --github-private-key-file or GITHUB_APP_PRIVATE_KEY")

if [[ ${#MISSING[@]} -gt 0 ]]; then
  echo "ERROR: Missing required parameters:" >&2
  for m in "${MISSING[@]}"; do
    echo "  - $m" >&2
  done
  echo "" >&2
  echo "Provide them as CLI args or environment variables. Run '$0 --help' for details." >&2
  exit 1
fi

# ---- Export for docker-compose ----
export POSTGRES_USER
export POSTGRES_PASSWORD
export POSTGRES_DATABASE
export GITHUB_APP_ID
export AUTH_GITHUB_CLIENT_ID
export AUTH_GITHUB_CLIENT_SECRET
export GITHUB_APP_WEBHOOK_SECRET
export GITHUB_APP_PRIVATE_KEY
export K8S_CLUSTER_URL
export K8S_CLUSTER_NAME
export K8S_SERVICE_ACCOUNT_TOKEN
export K8S_CLUSTER_CA_DATA
export K8S_SKIP_TLS_VERIFY
export DOMAIN_NAME
export GRAFANA_URL
export GRAFANA_TOKEN
export PROMETHEUS_URL
export ARGOCD_BASE_URL
export ARGOCD_AUTH_TOKEN
export ARGOCD_USERNAME
export ARGOCD_PASSWORD
export GRAFANA_SECRET_NAME

# ---- Print summary ----
echo "============================================"
echo " Backstage Local Development"
echo "============================================"
echo " PostgreSQL:   ${POSTGRES_USER}@db:5432/${POSTGRES_DATABASE}"
echo " GitHub App:   ID ${GITHUB_APP_ID}"
echo " Client ID:    ${AUTH_GITHUB_CLIENT_ID}"
[[ -n "$K8S_CLUSTER_URL" ]]   && echo " K8s Cluster:  ${K8S_CLUSTER_NAME} (${K8S_CLUSTER_URL})"
[[ -n "$DOMAIN_NAME" ]]       && echo " Domain:       ${DOMAIN_NAME} (auto-derives service URLs)"
[[ -n "$GRAFANA_URL" ]]       && echo " Grafana:      ${GRAFANA_URL}$([ -n "$GRAFANA_TOKEN" ] && echo ' [token set]' || echo ' [no token]')"
[[ -n "$PROMETHEUS_URL" ]]    && echo " Prometheus:   ${PROMETHEUS_URL}"
[[ -n "$ARGOCD_BASE_URL" ]]   && echo " ArgoCD:       ${ARGOCD_BASE_URL}$([ -n "$ARGOCD_AUTH_TOKEN" ] && echo ' [token]' || ([ -n "$ARGOCD_USERNAME" ] && echo " [user: ${ARGOCD_USERNAME}]" || echo ' [no auth]'))"
[[ "$AUTO_SECRETS" == "true" ]] && echo " Auto-secrets: enabled (kubectl)"
echo " Build:        ${BUILD_FLAG:-cached}"
echo " Mode:         ${DETACH_FLAG:-foreground}"
echo "============================================"
echo ""

# ---- Launch ----
# shellcheck disable=SC2086
docker compose up $BUILD_FLAG $DETACH_FLAG

if [[ -n "$DETACH_FLAG" ]]; then
  echo ""
  echo "Backstage is starting in the background."
  echo "  Open:  http://localhost:7007"
  echo "  Logs:  $0 --logs"
  echo "  Stop:  $0 --stop"
fi
