# Gift Luxury Collection plugin guidance

Implement the Gift Luxury Collection Storefront & ERP Hub as a dependency-free WordPress plugin compatible with PHP 7.4 and vanilla ES6. Do not introduce npm, Composer, build tooling, or external frameworks.

All plugin source belongs under `gift-luxury-collection-wp-plugin/`. Keep styles scoped below `#glc-wp-root`. Use the Gift Luxury Collection brand and the established `glc_`/`glc/v1` naming throughout visible UI, shortcodes, options, REST routes, and assets.

Protect management endpoints, require an authenticated WordPress administrator to rotate the initial PIN, validate request data, escape rendered output, and keep payment secret keys server-side. Verify payment references, amounts, and currency with the provider before marking card orders paid. Maintain the storefront and ERP behavior documented in the plugin readme. Run the required PHP and JavaScript syntax checks before handoff.
