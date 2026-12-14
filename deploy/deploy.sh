#!/usr/bin/env bash
# LifeNote one-command build / push / deploy.
#
#   ./deploy/deploy.sh build    # build backend + frontend images locally
#   ./deploy/deploy.sh push     # tag and push both images to ECR
#   ./deploy/deploy.sh deploy   # ssh to the server, pull and restart
#   ./deploy/deploy.sh all      # build + push + deploy
#
# Configuration (env vars, all optional except EC2_HOST for deploy):
#   ECR_REGION   ecr region                       (default us-east-1)
#   ECR_REGISTRY ecr registry host                (default <account>.dkr.ecr.<region>.amazonaws.com)
#   BACKEND_IMAGE / FRONTEND_IMAGE                (default lifenote-backend:latest etc.)
#   EC2_HOST     server ip or hostname            (required for deploy)
#   EC2_USER     ssh user                         (default ec2-user)
#   EC2_SSH_KEY  ssh private key (.pem)           (default D:/Desktop/aws 密钥对/ying.pem)
#   EC2_DIR      compose project dir on the server (default /opt/lifenote)
#   DEPLOY_ENV   env file to scp as .env          (default .env)
set -euo pipefail

cd "$(dirname "$0")/.."

ECR_REGION="${ECR_REGION:-us-east-1}"
BACKEND_IMAGE="${BACKEND_IMAGE:-lifenote-backend:latest}"
FRONTEND_IMAGE="${FRONTEND_IMAGE:-lifenote-frontend:latest}"
EC2_USER="${EC2_USER:-ec2-user}"
EC2_SSH_KEY="${EC2_SSH_KEY:-D:/Desktop/aws 密钥对/ying.pem}"
EC2_DIR="${EC2_DIR:-/opt/lifenote}"
DEPLOY_ENV="${DEPLOY_ENV:-.env}"
COMPOSE_FILE="docker-compose.prod.yml"

registry() {
  if [ -n "${ECR_REGISTRY:-}" ]; then echo "$ECR_REGISTRY"; return; fi
  local account
  account=$(aws sts get-caller-identity --query Account --output text)
  echo "${account}.dkr.ecr.${ECR_REGION}.amazonaws.com"
}

build() {
  echo ">> building backend image: ${BACKEND_IMAGE}"
  docker build -t "${BACKEND_IMAGE}" backend
  echo ">> building frontend image: ${FRONTEND_IMAGE}"
  docker build -t "${FRONTEND_IMAGE}" frontend
}

push() {
  local reg
  reg=$(registry)
  echo ">> logging in to ${reg}"
  aws ecr get-login-password --region "${ECR_REGION}" \
    | docker login --username AWS --password-stdin "${reg}"

  # create the repositories on first push ("name unknown" otherwise)
  local repo
  for repo in lifenote-backend lifenote-frontend; do
    if ! aws ecr describe-repositories --repository-names "${repo}" --region "${ECR_REGION}" >/dev/null 2>&1; then
      aws ecr create-repository --repository-name "${repo}" --region "${ECR_REGION}" >/dev/null
      echo ">> created ecr repository ${repo}"
    fi
  done

  local be fe
  be="${reg}/lifenote-backend:latest"
  fe="${reg}/lifenote-frontend:latest"
  docker tag "${BACKEND_IMAGE}" "${be}"
  docker tag "${FRONTEND_IMAGE}" "${fe}"
  echo ">> pushing ${be}"
  docker push "${be}"
  echo ">> pushing ${fe}"
  docker push "${fe}"
  echo ">> done. Put these lines into ${DEPLOY_ENV} on the server:"
  echo "BACKEND_IMAGE=${be}"
  echo "FRONTEND_IMAGE=${fe}"
}

deploy() {
  if [ -z "${EC2_HOST:-}" ]; then
    echo "EC2_HOST is required for deploy" >&2; exit 1
  fi
  if [ ! -f "${EC2_SSH_KEY}" ]; then
    echo "ssh key ${EC2_SSH_KEY} not found" >&2; exit 1
  fi
  echo ">> copying compose file and env to ${EC2_USER}@${EC2_HOST}:${EC2_DIR}"
  ssh -i "${EC2_SSH_KEY}" "${EC2_USER}@${EC2_HOST}" "mkdir -p ${EC2_DIR}"
  scp -i "${EC2_SSH_KEY}" "${COMPOSE_FILE}" "${EC2_USER}@${EC2_HOST}:${EC2_DIR}/"
  if [ -f "${DEPLOY_ENV}" ]; then
    scp -i "${EC2_SSH_KEY}" "${DEPLOY_ENV}" "${EC2_USER}@${EC2_HOST}:${EC2_DIR}/.env"
    ssh -i "${EC2_SSH_KEY}" "${EC2_USER}@${EC2_HOST}" "chmod 600 ${EC2_DIR}/.env"
  else
    echo "!! ${DEPLOY_ENV} not found, server keeps its existing .env" >&2
  fi
  echo ">> pulling images and restarting"
  ssh -i "${EC2_SSH_KEY}" "${EC2_USER}@${EC2_HOST}" \
    "cd ${EC2_DIR} && docker compose -f ${COMPOSE_FILE} pull && docker compose -f ${COMPOSE_FILE} up -d"
  echo ">> done. Check: curl http://${EC2_HOST}/ and docker compose -f ${COMPOSE_FILE} logs -f"
}

case "${1:-}" in
  build)  build ;;
  push)   push ;;
  deploy) deploy ;;
  all)    build; push; deploy ;;
  *) echo "usage: $0 build|push|deploy|all" >&2; exit 1 ;;
esac
