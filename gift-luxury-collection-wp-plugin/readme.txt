=== Gift Luxury Collection Storefront & ERP Hub ===
Contributors: giftluxurycollection
Tags: storefront, menswear, inventory, point of sale, nigeria
Requires at least: 5.8
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 1.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A Nigerian menswear storefront and PIN-protected business management hub for Gift Luxury Collection.

== Description ==

Gift Luxury Collection Storefront & ERP Hub provides a responsive product storefront and an integrated business dashboard without a build step or external PHP/JavaScript framework.

Storefront features include NGN pricing, category filters, search, product sizes and colors, stock-limited shopping bags, Nigerian state delivery charges, Paystack and Flutterwave inline checkout, bank transfer, and eligible pay-on-delivery locations.

The private Business Management Hub includes business health reporting, sales/POS entry, inventory and restocking, expense tracking, debt settlement, settings, CSV export, and demo reset. Records are stored in WordPress options.

== Installation ==

1. Upload the `gift-luxury-collection-wp-plugin` folder to `/wp-content/plugins/`.
2. Activate **Gift Luxury Collection Storefront & ERP Hub** in WordPress.
3. Visit `/gift-luxury-collection/` for the published storefront.
4. Configure payment public keys, bank instructions, WhatsApp contact, and a private owner PIN in **Gift Luxury ERP**.

The stored initial owner PIN is `1234`, but it cannot unlock ERP access. Sign in to WordPress as an administrator, open **Gift Luxury ERP**, and set a unique owner PIN of at least 8 characters. PIN setup is available only to an authenticated WordPress administrator; subsequent owner PIN verification is rate-limited.

== Shortcodes ==

* `[gift_luxury_store]` displays the storefront.
* `[gift_luxury_erp]` displays the PIN-protected Business Management Hub.

== Payment setup ==

Enter Paystack and Flutterwave public checkout keys and corresponding secret keys under the ERP Settings tab. Secret keys are stored in WordPress options, never returned to the browser, and used by the server to verify transaction reference, amount, and NGN currency before accepting a card order. Add direct transfer instructions for bank transfer checkout. Pay-on-delivery is limited to Lagos, Abuja (FCT), Delta, and Rivers. Payment credentials are not embedded in plugin files.

== REST API ==

The plugin registers `glc/v1` routes for bootstrap, PIN verification, order submission, ERP synchronization, settings, and demo reset. ERP routes require a short-lived access token returned by PIN verification.

== Changelog ==

= 1.1.0 =
* Initial WordPress storefront and ERP hub release.
