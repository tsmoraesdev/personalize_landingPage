#!/usr/bin/env bash
# Cria labels, milestones (Semana 1..6) e issues do backlog (docs/backlog.md)
# usando o GitHub CLI. Pré-requisitos:  gh auth login   (e estar dentro do repo)
#
# Uso:
#   ./scripts/gh-bootstrap.sh                 # cria labels, milestones e issues
#   PROJECT_NUMBER=1 PROJECT_OWNER=@me ./scripts/gh-bootstrap.sh   # também adiciona ao GitHub Project
set -euo pipefail

BACKLOG="$(dirname "$0")/../docs/backlog.md"
command -v gh >/dev/null || { echo "Instale o GitHub CLI (gh)."; exit 1; }
REPO="$(gh repo view --json nameWithOwner -q .nameWithOwner)"
echo "Repositório: $REPO"

declare -A SEMANAS=(
  [1]="Semana 1 — Planejamento e infraestrutura"
  [2]="Semana 2 — Landing Page e Leads"
  [3]="Semana 3 — Segurança e OTP"
  [4]="Semana 4 — Pedidos e Pagamento"
  [5]="Semana 5 — Confirmação e Integrações"
  [6]="Semana 6 — Produção e Entrega"
)

for n in 1 2 3 4 5 6; do
  gh api "repos/$REPO/milestones" -f title="${SEMANAS[$n]}" >/dev/null 2>&1 || true
done

for l in docs design infra docker frontend backend banco segurança testes analytics observabilidade ci deploy; do
  gh label create "$l" --force >/dev/null 2>&1 || true
done

grep -E '^- \[S[1-6]\]' "$BACKLOG" | while IFS= read -r line; do
  semana="$(sed -E 's/^- \[S([1-6])\].*/\1/' <<<"$line")"
  resto="$(sed -E 's/^- \[S[1-6]\] //' <<<"$line")"
  titulo="$(awk -F' \\| ' '{print $1}' <<<"$resto")"
  labels="$(awk -F' \\| ' '{print $2}' <<<"$resto" | tr -d ' ')"
  reqs="$(awk -F' \\| ' '{print $3}' <<<"$resto")"
  url="$(gh issue create \
      --title "[S${semana}] ${titulo}" \
      --body "Requisitos relacionados: ${reqs}" \
      --label "${labels}" \
      --milestone "${SEMANAS[$semana]}")"
  echo "criada: $url"
  if [[ -n "${PROJECT_NUMBER:-}" ]]; then
    gh project item-add "$PROJECT_NUMBER" --owner "${PROJECT_OWNER:-@me}" --url "$url" >/dev/null
  fi
done
