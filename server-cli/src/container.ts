// Running in the Docker image (server-cli/Dockerfile sets NEXO_CONTAINER=1).
//
// There, a new version is a new image and Docker's restart policy starts the server, so `update` and
// `autostart` explain that instead, the start-up notice says to pull the image, and nothing tries to keep
// the host awake (the container can't, and a server host doesn't sleep).

/** Where the release workflow (.github/workflows/docker.yml) publishes the image. */
export const IMAGE = 'ghcr.io/campiohe/nexo-server'

export function inContainer(env: NodeJS.ProcessEnv = process.env): boolean {
  return !!env.NEXO_CONTAINER && env.NEXO_CONTAINER !== '0'
}

/** `nexo-server update` in the container. */
export const CONTAINER_UPDATE_HELP = [
  'In Docker, update by pulling the new image and recreating the container. Your data stays in its volume.',
  '  With Docker Compose:  docker compose pull && docker compose up -d',
  `  Without:              docker pull ${IMAGE}:latest, then remove and run the container again`,
  'Use the same version as your friends\' apps (image tags match the app releases, e.g. :1.3.2).',
]

/** `nexo-server autostart` in the container. */
export const CONTAINER_AUTOSTART_HELP = [
  'In Docker, the container\'s restart policy starts the server with the host:',
  '  restart: unless-stopped   (Docker Compose), or  --restart unless-stopped  (docker run)',
]
