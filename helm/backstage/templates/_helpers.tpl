{{/*
Expand the name of the chart.
*/}}
{{- define "backstage.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Create a default fully qualified app name.
*/}}
{{- define "backstage.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $name := default .Chart.Name .Values.nameOverride }}
{{- if contains $name .Release.Name }}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}
{{- end }}

{{/*
Chart label
*/}}
{{- define "backstage.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Common labels
*/}}
{{- define "backstage.labels" -}}
helm.sh/chart: {{ include "backstage.chart" . }}
{{ include "backstage.selectorLabels" . }}
{{- if .Chart.AppVersion }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{/*
Selector labels
*/}}
{{- define "backstage.selectorLabels" -}}
app.kubernetes.io/name: {{ include "backstage.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/*
Resolve the ArgoCD URL: explicit value > domain derivation > in-cluster DNS
*/}}
{{- define "backstage.argocdUrl" -}}
{{- if .Values.argocd.url }}
{{- .Values.argocd.url }}
{{- else if .Values.domain }}
{{- printf "https://argocd.%s" .Values.domain }}
{{- else }}
{{- "https://argocd-server.argocd.svc.cluster.local" }}
{{- end }}
{{- end }}

{{/*
Resolve the Grafana URL: explicit value > domain derivation > in-cluster DNS
*/}}
{{- define "backstage.grafanaUrl" -}}
{{- if .Values.grafana.url }}
{{- .Values.grafana.url }}
{{- else if .Values.domain }}
{{- printf "https://grafana.%s" .Values.domain }}
{{- else }}
{{- "http://grafana.monitoring.svc.cluster.local:3000" }}
{{- end }}
{{- end }}

{{/*
Resolve the Prometheus URL: explicit value > domain derivation > in-cluster DNS
*/}}
{{- define "backstage.prometheusUrl" -}}
{{- if .Values.prometheus.url }}
{{- .Values.prometheus.url }}
{{- else if .Values.domain }}
{{- printf "https://prometheus.%s" .Values.domain }}
{{- else }}
{{- .Values.prometheus.inClusterUrl }}
{{- end }}
{{- end }}

{{/*
CloudNativePG cluster name (must be ≤ 63 chars, DNS-safe)
*/}}
{{- define "backstage.cnpgClusterName" -}}
{{- printf "%s-postgres" (include "backstage.fullname" .) | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
CNPG automatically creates a secret named '<cluster>-app' with lowercase keys:
  host, port, user, dbname, password, uri, jdbc-uri
*/}}
{{- define "backstage.cnpgSecretName" -}}
{{- printf "%s-app" (include "backstage.cnpgClusterName" .) }}
{{- end }}

{{/*
Resolve the secret that holds POSTGRES_PASSWORD (or 'password' for CNPG).
  cnpg.enabled=true  → CNPG '<cluster>-app' secret  (key: password)
  cnpg.enabled=false → postgres.existingSecret or 'backstage-postgres'
*/}}
{{- define "backstage.postgresSecretName" -}}
{{- if .Values.cnpg.enabled }}
{{- include "backstage.cnpgSecretName" . }}
{{- else if .Values.postgres.existingSecret }}
{{- .Values.postgres.existingSecret }}
{{- else }}
{{- "backstage-postgres" }}
{{- end }}
{{- end }}

{{/*
Backstage base URL
*/}}
{{- define "backstage.baseUrl" -}}
{{- if .Values.domain }}
{{- printf "https://backstage.%s" .Values.domain }}
{{- else }}
{{- "http://localhost:7007" }}
{{- end }}
{{- end }}

{{/*
Ingress host
*/}}
{{- define "backstage.ingressHost" -}}
{{- if .Values.ingress.host }}
{{- .Values.ingress.host }}
{{- else if .Values.domain }}
{{- printf "backstage.%s" .Values.domain }}
{{- else }}
{{- "backstage.local" }}
{{- end }}
{{- end }}
