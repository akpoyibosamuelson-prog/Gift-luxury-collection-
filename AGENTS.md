# Repository instructions

- Keep all WordPress plugin implementation under `gift-luxury-collection-wp-plugin/`.
- Use PHP 7.4+, vanilla ES6 JavaScript, and scoped CSS only. Do not add npm, Composer, bundlers, frameworks, or runtime dependencies.
- Keep all visible product, plugin, shortcode, REST, CSS selector, and option naming branded as Gift Luxury Collection (`gift-luxury-collection`, `[gift_luxury_store]`, `[gift_luxury_erp]`, `glc/v1`, `#glc-wp-root`).
- Preserve WordPress escaping, sanitization, capability checks, REST validation, and scoped styling. Never put payment secret keys in browser code. Server-verify gateway payment references, amounts, and currencies before marking orders paid.
- Update plugin documentation when behavior changes.
- Before handoff, run the PHP syntax checks for the plugin and REST class and `node --check` for the storefront script.
- Package the plugin from the exact plugin directory; do not include repository files in release archives.
