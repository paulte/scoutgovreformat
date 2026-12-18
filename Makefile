PORT ?= 8181
.PHONY: help setup verify test test-timeline format format-check format-report hooks prepare-pr build dev clean

help:
	@echo 'make setup   Install locked dependencies and test browsers'
	@echo 'make verify  Run clean setup and the full Actions suite'
	@echo 'make test    Run the shared suite after setup'
	@echo 'make test-timeline  Run the hosted Chromium timeline journey after setup'
	@echo 'make format  Apply repository formatting fixes'
	@echo 'make format-check   Check formatting without writing'
	@echo 'make format-report  Show the formatting policy for every tracked path'
	@echo 'make hooks          Enable the staged formatting hook'
	@echo 'make prepare-pr  Install locked tools, format, and check before publishing'
	@echo 'make build   Rebuild the hosted app'
	@echo 'make dev     Build and serve locally (PORT=8181)'
	@echo 'make clean   Remove generated preview files'

# Keep Node selection local to this command. Never change the global installation.
define pinned
	@version=$$(cat .nvmrc) && \
	if [ "$$(node -v)" = "v$$version" ]; then \
		$(1); \
	else \
		npm exec --yes --package="node@$$version" -- $(1); \
	fi
endef

setup:
	$(call pinned,npm ci --ignore-scripts)
	$(call pinned,npm run setup)

verify:
	$(call pinned,sh scripts/verify-clean.sh)

test:
	$(call pinned,npm test)

test-timeline: build
	$(call pinned,node scripts/browser.mjs --timeline-journey)

format:
	$(call pinned,npm run format:fix)

format-check:
	$(call pinned,npm run format:check)

format-report:
	$(call pinned,npm run format:report)

hooks:
	$(call pinned,npm run hooks:install)

prepare-pr:
	$(call pinned,npm ci --ignore-scripts)
	$(call pinned,npm run format:fix)
	$(call pinned,npm run format:check)

build:
	$(call pinned,node build.mjs)

dev: export PORT := $(PORT)
dev: build
	python3 -m http.server "$$PORT" --bind 127.0.0.1 --directory site

clean:
	@test ! -L site || { echo 'Refusing to clean a linked site directory' >&2; exit 1; }
	rm -f site/app.bundle.mjs
