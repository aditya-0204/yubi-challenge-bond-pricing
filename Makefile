.PHONY: run test stop

run:
	docker compose up --detach --build app
	docker compose run --rm evaluator

test:
	npm test

stop:
	docker compose down
