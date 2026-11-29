compose-dev:
	node scripts/dev-cert.mjs
	cd dev-env && docker compose  up --build --force-recreate -d --remove-orphans