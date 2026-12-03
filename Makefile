.PHONY: run test bench stop

run:
	docker compose up --detach --build app
	docker compose run --rm evaluator

test:
	npm test

bench:
	docker compose up --detach --build app
	docker compose run --rm k6

stop:
	docker compose down
