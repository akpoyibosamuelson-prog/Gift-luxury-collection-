<?php
/**
 * Plugin Name: Gift Luxury Collection Storefront & ERP Hub
 * Description: A Nigerian menswear storefront and PIN-protected business management hub.
 * Version: 1.1.0
 * Requires at least: 5.8
 * Requires PHP: 7.4
 * Author: Gift Luxury Collection
 * Text Domain: gift-luxury-collection
 */

if (!defined('ABSPATH')) {
    exit;
}

define('GLC_VERSION', '1.1.0');
define('GLC_PLUGIN_FILE', __FILE__);
define('GLC_PLUGIN_DIR', plugin_dir_path(__FILE__));
define('GLC_PLUGIN_URL', plugin_dir_url(__FILE__));

require_once GLC_PLUGIN_DIR . 'includes/class-glc-rest-api.php';

/**
 * Provides initial records for a new installation.
 *
 * @return array<string, mixed>
 */
function glc_default_options()
{
    return array(
        'glc_admin_pin' => '1234',
        'glc_paystack_key' => '',
        'glc_paystack_secret' => '',
        'glc_flutterwave_key' => '',
        'glc_flutterwave_secret' => '',
        'glc_whatsapp_number' => '',
        'glc_bank_details' => '',
        'glc_products' => array(),
        'glc_orders' => array(),
        'glc_expenses' => array(),
        'glc_debts' => array(),
    );
}

/**
 * Seed options and publish the storefront page on activation.
 *
 * @return void
 */
function glc_activate_plugin()
{
    foreach (glc_default_options() as $option_name => $default_value) {
        add_option($option_name, $default_value);
    }

    $page = get_page_by_path('gift-luxury-collection', OBJECT, 'page');
    if (!$page) {
        wp_insert_post(array(
            'post_title' => 'Gift Luxury Collection',
            'post_name' => 'gift-luxury-collection',
            'post_status' => 'publish',
            'post_type' => 'page',
            'post_content' => '[gift_luxury_store]',
        ));
    }
}
register_activation_hook(__FILE__, 'glc_activate_plugin');

/**
 * Register the storefront and ERP shortcodes.
 *
 * @return void
 */
function glc_register_shortcodes()
{
    add_shortcode('gift_luxury_store', 'glc_render_storefront');
    add_shortcode('gift_luxury_erp', 'glc_render_erp');
}
add_action('init', 'glc_register_shortcodes');

/**
 * Render the app mount point.
 *
 * @param array<string, mixed> $attributes Shortcode attributes.
 * @return string
 */
function glc_render_storefront($attributes = array())
{
    return '<div id="glc-wp-root" class="glc-wp-root" data-view="store"></div>';
}

/**
 * Render the ERP app mount point.
 *
 * @param array<string, mixed> $attributes Shortcode attributes.
 * @return string
 */
function glc_render_erp($attributes = array())
{
    return '<div id="glc-wp-root" class="glc-wp-root" data-view="erp"></div>';
}

/**
 * Register the private management menu.
 *
 * @return void
 */
function glc_register_admin_menu()
{
    add_menu_page(
        __('Gift Luxury ERP', 'gift-luxury-collection'),
        __('Gift Luxury ERP', 'gift-luxury-collection'),
        'manage_options',
        'gift-luxury-erp',
        'glc_render_admin_page',
        'dashicons-store',
        56
    );
}
add_action('admin_menu', 'glc_register_admin_menu');

/**
 * Render the ERP page in wp-admin.
 *
 * @return void
 */
function glc_render_admin_page()
{
    echo '<div class="wrap"><h1>' . esc_html__('Gift Luxury ERP', 'gift-luxury-collection') . '</h1>';
    echo do_shortcode('[gift_luxury_erp]');
    echo '</div>';
}

/**
 * Enqueue assets only on a storefront, ERP, or admin screen.
 *
 * @return void
 */
function glc_enqueue_assets()
{
    global $post;

    $is_shortcode_page = is_a($post, 'WP_Post')
        && (has_shortcode($post->post_content, 'gift_luxury_store') || has_shortcode($post->post_content, 'gift_luxury_erp'));
    $is_erp_admin = is_admin() && isset($_GET['page']) && 'gift-luxury-erp' === sanitize_key(wp_unslash($_GET['page']));
    if (!$is_shortcode_page && !$is_erp_admin) {
        return;
    }

    wp_enqueue_style('glc-store', GLC_PLUGIN_URL . 'assets/css/glc-store.css', array(), GLC_VERSION);
    wp_enqueue_script('glc-paystack', 'https://js.paystack.co/v1/inline.js', array(), null, true);
    wp_enqueue_script('glc-flutterwave', 'https://checkout.flutterwave.com/v3.js', array(), null, true);
    wp_enqueue_script('glc-store', GLC_PLUGIN_URL . 'assets/js/glc-store.js', array(), GLC_VERSION, true);

    wp_localize_script('glc-store', 'GLC_WP_CONFIG', array(
        'apiRoot' => esc_url_raw(rest_url('glc/v1')),
        'nonce' => wp_create_nonce('wp_rest'),
        'adminUrl' => esc_url_raw(admin_url('admin.php?page=gift-luxury-erp')),
        'paystackKey' => (string) get_option('glc_paystack_key', ''),
        'flutterwaveKey' => (string) get_option('glc_flutterwave_key', ''),
        'hasPaystackSecret' => '' !== (string) get_option('glc_paystack_secret', ''),
        'hasFlutterwaveSecret' => '' !== (string) get_option('glc_flutterwave_secret', ''),
        'whatsappNumber' => (string) get_option('glc_whatsapp_number', ''),
        'bankDetails' => (string) get_option('glc_bank_details', ''),
        'view' => $is_erp_admin || (is_a($post, 'WP_Post') && has_shortcode($post->post_content, 'gift_luxury_erp')) ? 'erp' : 'store',
        'currency' => 'NGN',
        'currencySymbol' => '₦',
    ));
}
add_action('wp_enqueue_scripts', 'glc_enqueue_assets');
add_action('admin_enqueue_scripts', 'glc_enqueue_assets');

new GLC_REST_API();
