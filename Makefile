dev:
	npm run dev

clean-nodemodules:
	find . -name "node_modules" -type d -prune -exec rm -rf '{}' +

clean-npm:
	find . -name "node_modules" -type d -prune -exec rm -rf '{}' +
	find . -name "package-lock.json" -type f -delete
	npm install

clean-turbo:
	find . -name ".turbo" -type d -prune -exec rm -rf '{}' +

clean-dist:
	find . -name "dist" -type d -prune -exec rm -rf '{}' +

.PHONY: dev clean-npm clean-turbo clean-dist clean-nodemodules