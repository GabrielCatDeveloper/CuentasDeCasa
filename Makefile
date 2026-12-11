# Órdenes de desarrollo de la WebApp. Todo se ejecuta en contenedores.
export HOST_UID := $(shell id -u)
export HOST_GID := $(shell id -g)
DC := docker compose
RUN := $(DC) run --rm --no-deps -T dev
SERVER ?= ../Server

export UID_GID := $(HOST_UID):$(HOST_GID)
NODE := docker run --rm -u $(UID_GID) -e HOME=/tmp -v $(CURDIR):/src -w /src/app

.PHONY: legal legal-publicar app-instalar app-dev app-check app-test app-build help api-imagen up down logs test sh lint fmt check estado estado-escribir diseno diseno-lint diseno-vistas

help: ## Muestra esta ayuda
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  make %-15s %s\n", $$1, $$2}'

api-imagen: ## Construye la imagen del servidor desde el último commit de ../Server
	git -C $(SERVER) archive --format=tar HEAD | docker build -q -t cuentasdecasa-api:webapp - >/dev/null

up: api-imagen ## Levanta una BD limpia y el servidor (http://localhost:8180)
	$(DC) up -d --force-recreate --wait db api

down: ## Para todo
	$(DC) --profile dev down

logs: ## Sigue los logs del servidor
	$(DC) logs -f api

test: up ## Servidor limpio y los tests del núcleo contra él
	$(DC) up -d --force-recreate --wait popdata
	$(DC) run --rm -T dev deno task test

sh: ## Shell de Deno con acceso a la API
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

diseno: ## Genera el prototipo design/ui.fig desde design/build/*.js (OpenPencil)
	bash design/build/build.sh

diseno-lint: ## Lint del prototipo (0 errores y 0 avisos) y su estructura
	bash design/build/lint.sh

diseno-vistas: ## Miniaturas de cada pantalla y el recorrido pantalla a pantalla (design/FLUJO.md, design/flujo.html)
	python3 design/build/vistas.py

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

legal: ## Los textos legales: mismos apartados en es, ca y en; cuenta lo pendiente
	$(RUN) deno run --allow-read scripts/legal.ts

legal-publicar: ## Lo mismo, y falla mientras quede algún [[PENDIENTE
	$(RUN) deno run --allow-read scripts/legal.ts --publicar
