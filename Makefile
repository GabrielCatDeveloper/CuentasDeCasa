# Órdenes de desarrollo de la WebApp. Todo se ejecuta en contenedores.
export HOST_UID := $(shell id -u)
export HOST_GID := $(shell id -g)
DC := docker compose
RUN := $(DC) run --rm --no-deps -T dev

export UID_GID := $(HOST_UID):$(HOST_GID)
NODE := docker run --rm -u $(UID_GID) -e HOME=/tmp -v $(CURDIR):/src -w /src/app

.PHONY: legal legal-publicar app-instalar app-dev app-check app-test app-build app-e2e app-textos f1-test f1-e2e f1-ci help up down logs test sh lint fmt check estado estado-escribir congelar diseno diseno-lint diseno-vistas

help: ## Muestra esta ayuda
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  make %-15s %s\n", $$1, $$2}'

up: ## Levanta el servidor de popdata (ws://localhost:8190)
	$(DC) up -d --force-recreate --wait popdata

down: ## Para todo
	$(DC) --profile dev down

logs: ## Sigue los logs del servidor de popdata
	$(DC) logs -f popdata

test: ## El servidor de popdata limpio y los tests del núcleo contra él
	$(DC) up -d --force-recreate --wait popdata
	$(DC) run --rm -T dev deno task test --allow-read

sh: ## Shell en el contenedor de desarrollo
	$(DC) run --rm dev bash

lint: ## deno lint
	$(RUN) deno lint

fmt: ## Formatea el código
	$(RUN) deno fmt

check: ## Lint + formato + tipos
	$(RUN) sh -c 'deno fmt --check && deno lint && deno check core/'

estado: ## Cómo va el proyecto: etapas, tarea en curso, cola y últimos commits
	@git log -8 --format='%h %s' | $(RUN) deno run --allow-read scripts/estado.ts

estado-escribir: ## Lo mismo, y lo guarda en ESTADO.md (bloque generado)
	@git log -8 --format='%h %s' | $(RUN) deno run --allow-read --allow-write=ESTADO.md scripts/estado.ts --escribir

congelar: ## Genera los libros de ejemplo congelados de esta versión (core/tests/congelados/v0.1)
	$(RUN) deno run --allow-read --allow-write=core/tests/congelados core/tests/congelar.ts

diseno: ## Regenera las pantallas del diseño en OpenDesign (por recorridos)
	python3 design/opendesign/scripts/regenerar-pantallas.py

diseno-repaso: ## Rehace solo las pantallas cuyo artefacto no quedó (una por run)
	python3 design/opendesign/scripts/regenerar-pantallas.py --reparar

diseno-sincronizar: ## Saca la instancia viva de OpenDesign al repositorio
	bash design/opendesign/scripts/sincronizar.sh

diseno-navegar: ## El índice y los enlaces entre pantallas (prototipo navegable)
	python3 design/opendesign/scripts/navegacion.py

diseno-lint: ## Comprueba que la interfaz usa la capa compartida (sin CSS en las pantallas)
	python3 design/opendesign/scripts/verificar-react.py

app-instalar: ## Instala las dependencias de la interfaz (app/)
	$(NODE) node:22-alpine npm ci

app-dev: ## La interfaz en desarrollo, en http://localhost:5173
	$(NODE) -it -p 127.0.0.1:5173:5173 node:22-alpine npm run dev

app-check: ## Tipos de la interfaz (y del núcleo, tal como lo usa)
	$(NODE) node:22-alpine npm run check

app-test: ## Pruebas de la lógica pura de la interfaz (p. ej. los porcentajes)
	$(DC) run --rm -T dev deno test --no-config -q app/src

app-build: ## La interfaz lista para publicar, en app/dist
	$(NODE) node:22-alpine npm run build

PLAYWRIGHT := docker run --rm --ipc=host -u $(UID_GID) -e HOME=/tmp -v $(CURDIR):/src -w /src/app mcr.microsoft.com/playwright:v1.66.0-noble

# Con E2E_POPDATA=1, la app se construye contra el popdata de docker-compose.yml
# (dos dispositivos que se sincronizan de verdad) y el navegador corre en su red.
app-e2e: ## El recorrido en el navegador con axe (WCAG 2.2 AA): es, ca y en, claro y oscuro
ifeq ($(E2E_POPDATA),1)
	$(DC) up -d --build popdata
	$(NODE) -e VITE_POPDATA_URL=ws://popdata:8080/ws node:22-alpine npm run build
	$(subst docker run,docker run --network cuentasdecasa-webapp_default,$(PLAYWRIGHT)) npx playwright test -c e2e $(E2E)
else
	$(NODE) node:22-alpine npm run build
	$(PLAYWRIGHT) npx playwright test -c e2e $(E2E)
endif

app-textos: ## Qué textos de la app faltan por traducir al catalán y al inglés
	$(RUN) deno run --allow-read --no-config scripts/textos.ts

# La fase F1 (la app de Tauri). Estas órdenes son las de la CI de la fase
# (`scripts/ci.sh`), que es la que las llama todas.
f1-test: ## Las pruebas del backend y los tipos de la interfaz
	cargo test --workspace
	npm --prefix ui run check

f1-e2e: ## Los recorridos de extremo a extremo (con axe, en los tres idiomas)
	npm --prefix ui run e2e

f1-ci: ## La CI de la fase: todo en verde
	bash scripts/ci.sh

legal: ## Los textos legales: mismos apartados en es, ca y en; cuenta lo pendiente
	$(RUN) deno run --allow-read scripts/legal.ts

legal-publicar: ## Lo mismo, y falla mientras quede algún [[PENDIENTE
	$(RUN) deno run --allow-read scripts/legal.ts --publicar
