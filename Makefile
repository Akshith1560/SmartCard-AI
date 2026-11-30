.PHONY: help setup dev build test clean seed

help:
	@echo "SmartCard AI - Available commands:"
	@echo "  make setup     - Install all dependencies"
	@echo "  make dev       - Start development servers"
	@echo "  make build     - Build for production"
	@echo "  make test      - Run all tests"
	@echo "  make seed      - Seed demo data"
	@echo "  make clean     - Remove generated files"

setup:
	cd backend && pip install -r requirements.txt
	cd frontend && npm install

dev:
	docker-compose up -d postgres redis
	cd backend && uvicorn app.main:app --reload &
	cd frontend && npm run dev

build:
	docker-compose build

test:
	cd backend && pytest tests/ -v --cov=app
	cd frontend && npm run type-check

seed:
	cd backend && python -m app.db.seed

clean:
	find . -type d -name __pycache__ -exec rm -rf {} +
	find . -name "*.pyc" -delete
	cd frontend && rm -rf .next node_modules
