# Órdenes de desarrollo de la WebApp. Todo se ejecuta en contenedores.
export HOST_UID := $(shell id -u)
export HOST_GID := $(shell id -g)
DC := docker compose
RUN := $(DC) run --rm --no-deps -T dev
SERVER ?= ../Server

.PHONY: help api-imagen up down logs test sh lint fmt check estado estado-escribir diseno diseno-lint diseno-vistas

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
