#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"
cluster=cka-trainer

usage() {
  echo "Usage: bash cka.sh {start [--build]|stop|status|logs}" >&2
}

case "${1:-}" in
  start)
    if [[ $# -gt 2 || ( $# -eq 2 && ${2:-} != --build ) ]]; then usage; exit 2; fi
    ;;
  stop|status|logs)
    if [[ $# -ne 1 ]]; then usage; exit 2; fi
    ;;
  *) usage; exit 2 ;;
esac

if ! command -v docker >/dev/null 2>&1 || ! docker info >/dev/null 2>&1; then
  echo "Error: Docker must be installed and running." >&2
  exit 1
fi
docker compose version >/dev/null

cluster_nodes() {
  docker ps -aq --filter "label=io.x-k8s.kind.cluster=$cluster"
}

case "$1" in
  start)
    nodes=$(cluster_nodes)
    if [[ -n $nodes ]]; then
      # Docker IDs contain no whitespace. Restart existing nodes before cluster-init.
      read -r -a node_ids <<< "${nodes//$'\n'/ }"
      docker start "${node_ids[@]}" >/dev/null
      echo "Waiting for the existing cluster to become ready..."
      ready=false
      for ((attempt=0; attempt<60; attempt++)); do
        if MSYS_NO_PATHCONV=1 docker exec "$cluster-control-plane" kubectl --kubeconfig /etc/kubernetes/admin.conf \
          wait --for=condition=Ready nodes --all --timeout=2s >/dev/null 2>&1; then
          ready=true
          break
        fi
        sleep 2
      done
      if [[ $ready != true ]]; then
        echo "Error: existing cluster did not become ready. Inspect Docker logs for $cluster-control-plane." >&2
        exit 1
      fi
    fi
    if [[ ${2:-} == --build ]]; then
      docker compose up -d --build
    else
      docker compose up -d
    fi
    echo "Compose started. Web port defaults to 3002 (or the PORT value in your environment)."
    ;;
  stop)
    docker compose down
    nodes=$(cluster_nodes)
    if [[ -n $nodes ]]; then
      read -r -a node_ids <<< "${nodes//$'\n'/ }"
      docker stop "${node_ids[@]}" >/dev/null
    fi
    echo "App and cluster stopped. Cluster containers and volumes are preserved."
    ;;
  status)
    docker compose ps -a
    docker ps -a --filter "label=io.x-k8s.kind.cluster=$cluster" --format 'table {{.Names}}\t{{.Status}}'
    ;;
  logs) docker compose logs -f app cluster-init ;;
esac
