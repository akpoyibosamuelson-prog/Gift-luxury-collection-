<?php
/**
 * REST endpoints and default Nigerian menswear data for Gift Luxury Collection.
 */

if (!defined('ABSPATH')) {
    exit;
}

class GLC_REST_API
{
    const NAMESPACE = 'glc/v1';

    /**
     * Register REST routes.
     */
    public function __construct()
    {
        add_action('rest_api_init', array($this, 'register_routes'));
        add_action('init', array($this, 'seed_demo_data'), 20);
    }

    /**
     * Register the public storefront and protected ERP routes.
     */
    public function register_routes()
    {
        register_rest_route(self::NAMESPACE, '/bootstrap', array(
            'methods' => WP_REST_Server::READABLE,
            'callback' => array($this, 'bootstrap'),
            'permission_callback' => '__return_true',
        ));
        register_rest_route(self::NAMESPACE, '/verify-pin', array(
            'methods' => WP_REST_Server::CREATABLE,
            'callback' => array($this, 'verify_pin'),
            'permission_callback' => '__return_true',
            'args' => array('pin' => array('required' => true, 'sanitize_callback' => 'sanitize_text_field')),
        ));
        register_rest_route(self::NAMESPACE, '/setup-pin', array(
            'methods' => WP_REST_Server::CREATABLE,
            'callback' => array($this, 'setup_pin'),
            'permission_callback' => array($this, 'can_setup_pin'),
            'args' => array(
                'pin' => array('required' => true, 'sanitize_callback' => 'sanitize_text_field'),
                'confirmPin' => array('required' => true, 'sanitize_callback' => 'sanitize_text_field'),
            ),
        ));
        register_rest_route(self::NAMESPACE, '/order', array(
            'methods' => WP_REST_Server::CREATABLE,
            'callback' => array($this, 'create_order'),
            'permission_callback' => '__return_true',
        ));
        register_rest_route(self::NAMESPACE, '/sync', array(
            'methods' => array(WP_REST_Server::READABLE, WP_REST_Server::EDITABLE),
            'callback' => array($this, 'sync'),
            'permission_callback' => array($this, 'is_authorized'),
        ));
        register_rest_route(self::NAMESPACE, '/settings', array(
            array(
                'methods' => WP_REST_Server::READABLE,
                'callback' => array($this, 'get_settings'),
                'permission_callback' => array($this, 'is_authorized'),
            ),
            array(
                'methods' => WP_REST_Server::EDITABLE,
                'callback' => array($this, 'save_settings'),
                'permission_callback' => array($this, 'is_authorized'),
            ),
        ));
        register_rest_route(self::NAMESPACE, '/reset', array(
            'methods' => WP_REST_Server::CREATABLE,
            'callback' => array($this, 'reset_demo'),
            'permission_callback' => array($this, 'is_authorized'),
        ));
    }

    /**
     * Seed all demo ledgers on first install without overwriting existing data.
     */
    public function seed_demo_data()
    {
        $demo_data = $this->demo_data();
        $already_seeded = (bool) get_option('glc_demo_data_seeded', false);
        foreach ($demo_data as $option => $records) {
            $current = get_option($option, false);
            if (false === $current) {
                add_option($option, $records);
            } elseif (!$already_seeded && is_array($current) && empty($current)) {
                update_option($option, $records, false);
            }
        }
        if (!$already_seeded) {
            update_option('glc_demo_data_seeded', 1, false);
        }
    }

    /**
     * Sample products, orders, expenses and debt ledger items.
     *
     * @return array<string, array<int, array<string, mixed>>>
     */
    private function demo_data()
    {
        $products = array(
            array('id' => 'PRD-001', 'sku' => 'GLC-SH-01', 'name' => 'Classic White Oxford Corporate Shirt', 'category' => 'Shirts', 'price' => 28500, 'cost' => 15000, 'stock' => 18, 'sizes' => array('S', 'M', 'L', 'XL', 'XXL'), 'colors' => array('Crisp White', 'Sky Blue'), 'badge' => 'Best Seller', 'image' => 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80', 'description' => 'Tailored breathable cotton Oxford shirt for work and everyday dressing.'),
            array('id' => 'PRD-002', 'sku' => 'GLC-SH-02', 'name' => 'Lagos Executive Patterned Shirt', 'category' => 'Shirts', 'price' => 24000, 'cost' => 12500, 'stock' => 4, 'sizes' => array('M', 'L', 'XL'), 'colors' => array('Sand/Noir', 'Olive Print'), 'badge' => 'Low Stock', 'image' => 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80', 'description' => 'Lightweight patterned short-sleeve shirt with a relaxed collar.'),
            array('id' => 'PRD-003', 'sku' => 'GLC-TR-01', 'name' => 'Tailored Navy Stretch Chinos', 'category' => 'Trousers', 'price' => 32000, 'cost' => 17000, 'stock' => 22, 'sizes' => array('30', '32', '34', '36', '38'), 'colors' => array('Deep Navy', 'Khaki', 'Charcoal'), 'badge' => 'Essential', 'image' => 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=800&q=80', 'description' => 'Tapered cotton twill chinos with comfortable stretch.'),
            array('id' => 'PRD-004', 'sku' => 'GLC-TR-02', 'name' => 'Selvedge Dark-Wash Denim Jeans', 'category' => 'Trousers', 'price' => 36000, 'cost' => 19500, 'stock' => 11, 'sizes' => array('30', '32', '34', '36'), 'colors' => array('Indigo Rinse', 'Washed Black'), 'badge' => 'New Arrival', 'image' => 'https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=800&q=80', 'description' => 'Structured stretch denim designed for lasting comfort.'),
            array('id' => 'PRD-005', 'sku' => 'GLC-PL-01', 'name' => 'Heavyweight Piqué Cotton Polo', 'category' => 'Polo Shirts', 'price' => 22000, 'cost' => 11000, 'stock' => 25, 'sizes' => array('S', 'M', 'L', 'XL', 'XXL'), 'colors' => array('Jet Black', 'Forest Green', 'Burgundy', 'White'), 'badge' => 'Top Rated', 'image' => 'https://images.unsplash.com/photo-1586363104862-3a5e2ab60d99?auto=format&fit=crop&w=800&q=80', 'description' => 'Combed cotton piqué polo with a structured collar.'),
            array('id' => 'PRD-006', 'sku' => 'GLC-PL-02', 'name' => 'Textured Knit Zip-Neck Polo', 'category' => 'Polo Shirts', 'price' => 27500, 'cost' => 14500, 'stock' => 3, 'sizes' => array('M', 'L', 'XL'), 'colors' => array('Espresso', 'Oatmeal'), 'badge' => 'Low Stock', 'image' => 'https://images.unsplash.com/photo-1626557981101-aae6f84aa6ff?auto=format&fit=crop&w=800&q=80', 'description' => 'Fine-gauge breathable knit polo with a half-zip placket.'),
            array('id' => 'PRD-007', 'sku' => 'GLC-FW-01', 'name' => 'Handcrafted Full-Grain Penny Loafers', 'category' => 'Shoes', 'price' => 68000, 'cost' => 38000, 'stock' => 9, 'sizes' => array('41', '42', '43', '44', '45'), 'colors' => array('Cognac Brown', 'Onyx Black'), 'badge' => 'Luxury Craft', 'image' => 'https://images.unsplash.com/photo-1614252369475-531eba835eb1?auto=format&fit=crop&w=800&q=80', 'description' => 'Hand-finished leather loafers with a cushioned insole.'),
            array('id' => 'PRD-008', 'sku' => 'GLC-FW-02', 'name' => 'Minimalist Court Leather Sneakers', 'category' => 'Shoes', 'price' => 54000, 'cost' => 29000, 'stock' => 14, 'sizes' => array('40', '41', '42', '43', '44', '45'), 'colors' => array('Triple White', 'White/Gum'), 'badge' => 'Best Seller', 'image' => 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80', 'description' => 'Clean leather low-top sneakers for versatile everyday wear.'),
            array('id' => 'PRD-009', 'sku' => 'GLC-SG-01', 'name' => '3-in-1 Premium Cotton Singlet Pack', 'category' => 'Singlet Packs', 'price' => 14500, 'cost' => 7200, 'stock' => 34, 'sizes' => array('M', 'L', 'XL', 'XXL'), 'colors' => array('All White', 'All Black', 'Mixed White/Black/Grey'), 'badge' => 'Value Pack', 'image' => 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=80', 'description' => 'Soft, tagless ribbed cotton undershirts in a convenient pack.'),
            array('id' => 'PRD-010', 'sku' => 'GLC-SG-02', 'name' => '6-in-1 Executive V-Neck Singlet Bundle', 'category' => 'Singlet Packs', 'price' => 26500, 'cost' => 13500, 'stock' => 16, 'sizes' => array('M', 'L', 'XL', 'XXL'), 'colors' => array('Pure White', 'Jet Black'), 'badge' => 'Save 15%', 'image' => 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=800&q=80', 'description' => 'Comfortable deep V-neck undershirts for layering.'),
        );
        return array(
            'glc_products' => $products,
            'glc_orders' => array(
                array('id' => 'ORD-8941', 'date' => '2026-12-10', 'customer' => 'Chinedu Okafor', 'phone' => '+234 803 412 8890', 'state' => 'Lagos', 'channel' => 'Online Store', 'paymentMethod' => 'Paystack', 'itemsSummary' => 'Classic White Oxford Corporate Shirt (L) x2, Tailored Navy Stretch Chinos (34) x1', 'items' => array(), 'revenue' => 89000, 'cogs' => 47000, 'deliveryFee' => 3500, 'status' => 'Paid'),
                array('id' => 'ORD-8942', 'date' => '2026-12-11', 'customer' => 'Tunde Bakare', 'phone' => '+234 812 904 1122', 'state' => 'Abuja (FCT)', 'channel' => 'Online Store', 'paymentMethod' => 'Flutterwave', 'itemsSummary' => 'Handcrafted Full-Grain Penny Loafers (43) x1', 'items' => array(), 'revenue' => 68000, 'cogs' => 38000, 'deliveryFee' => 5500, 'status' => 'Paid'),
                array('id' => 'ORD-8943', 'date' => '2026-12-12', 'customer' => 'Emeka Nwosu', 'phone' => '+234 706 551 0934', 'state' => 'Delta', 'channel' => 'WhatsApp POS', 'paymentMethod' => 'Bank Transfer', 'itemsSummary' => 'Heavyweight Piqué Cotton Polo (XL) x2, Premium Cotton Singlet Pack (XL) x1', 'items' => array(), 'revenue' => 58500, 'cogs' => 29200, 'deliveryFee' => 4000, 'status' => 'Paid'),
            ),
            'glc_expenses' => array(
                array('id' => 'EXP-01', 'date' => '2026-12-02', 'category' => 'Shop Rent & Power', 'description' => 'Inverter battery maintenance and generator diesel', 'amount' => 35000),
                array('id' => 'EXP-02', 'date' => '2026-12-05', 'category' => 'Marketing & Ads', 'description' => 'Social media menswear campaign', 'amount' => 28000),
                array('id' => 'EXP-03', 'date' => '2026-12-08', 'category' => 'Logistics & Waybill', 'description' => 'Courier and dispatch rider wallet', 'amount' => 18500),
                array('id' => 'EXP-04', 'date' => '2026-12-10', 'category' => 'Packaging', 'description' => 'Branded boxes and garment bags', 'amount' => 14000),
            ),
            'glc_debts' => array(
                array('id' => 'DBT-01', 'type' => 'Receivable', 'party' => 'Babatunde Adeyemi (VIP Client)', 'phone' => '+234 809 332 7711', 'description' => 'Corporate wardrobe bundle - part payment', 'total' => 89000, 'paid' => 50000, 'dueDate' => '2026-12-20', 'status' => 'Pending'),
                array('id' => 'DBT-02', 'type' => 'Payable', 'party' => 'Aba Leather & Footwear Guild', 'phone' => '+234 805 119 4400', 'description' => 'Balance on handcrafted loafers batch', 'total' => 180000, 'paid' => 120000, 'dueDate' => '2026-12-28', 'status' => 'Pending'),
            ),
        );
    }

    /**
     * Return storefront data and delivery settings.
     *
     * @return WP_REST_Response
     */
    public function bootstrap()
    {
        return rest_ensure_response(array(
            'products' => $this->public_products(get_option('glc_products', array())),
            'pinSetupRequired' => '1234' === (string) get_option('glc_admin_pin', '1234'),
            'delivery' => array(
                array('name' => 'Lagos', 'fee' => 3500, 'pod' => true),
                array('name' => 'Abuja (FCT)', 'fee' => 5500, 'pod' => true),
                array('name' => 'Delta', 'fee' => 4000, 'pod' => true),
                array('name' => 'Rivers', 'fee' => 4500, 'pod' => true),
                array('name' => 'Oyo', 'fee' => 4000, 'pod' => false),
                array('name' => 'Ogun', 'fee' => 3500, 'pod' => false),
                array('name' => 'Enugu', 'fee' => 5000, 'pod' => false),
                array('name' => 'Anambra', 'fee' => 5000, 'pod' => false),
                array('name' => 'Edo', 'fee' => 4000, 'pod' => false),
            ),
        ));
    }

    /**
     * Validate the configured PIN and issue a short-lived management token.
     *
     * @param WP_REST_Request $request Request.
     * @return WP_REST_Response|WP_Error
     */
    public function verify_pin($request)
    {
        $pin = (string) $request->get_param('pin');
        $stored_pin = (string) get_option('glc_admin_pin', '1234');
        if ('1234' === $stored_pin) {
            return new WP_Error('glc_pin_setup_required', __('A WordPress administrator must set a new owner PIN before ERP access is enabled.', 'gift-luxury-collection'), array('status' => 403));
        }

        $attempt_key = 'glc_pin_attempts_' . hash('sha256', isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : '');
        $attempts = (int) get_transient($attempt_key);
        if ($attempts >= 10) {
            return new WP_Error('glc_pin_rate_limited', __('Too many incorrect PIN attempts. Please try again in 15 minutes.', 'gift-luxury-collection'), array('status' => 429));
        }
        if ('' === $pin || (!password_verify($pin, $stored_pin) && !hash_equals($stored_pin, $pin))) {
            set_transient($attempt_key, $attempts + 1, 15 * MINUTE_IN_SECONDS);
            return new WP_Error('glc_invalid_pin', __('The PIN is incorrect.', 'gift-luxury-collection'), array('status' => 403));
        }

        delete_transient($attempt_key);
        $token = wp_generate_password(48, false, false);
        set_transient('glc_token_' . hash('sha256', $token), $this->auth_epoch(), 12 * HOUR_IN_SECONDS);
        return rest_ensure_response(array('token' => $token));
    }

    /**
     * Permit initial PIN setup only to an authenticated WordPress administrator.
     *
     * @return bool
     */
    public function can_setup_pin()
    {
        return '1234' === (string) get_option('glc_admin_pin', '1234') && current_user_can('manage_options');
    }

    /**
     * Replace the published initial PIN with a hashed, unique owner PIN.
     *
     * @param WP_REST_Request $request Request.
     * @return WP_REST_Response|WP_Error
     */
    public function setup_pin($request)
    {
        $pin = (string) $request->get_param('pin');
        $confirmation = (string) $request->get_param('confirmPin');
        if (strlen($pin) < 8 || '1234' === $pin || !hash_equals($pin, $confirmation)) {
            return new WP_Error('glc_invalid_new_pin', __('Choose a new PIN of at least 8 characters and enter it the same way twice.', 'gift-luxury-collection'), array('status' => 400));
        }

        update_option('glc_admin_pin', password_hash($pin, PASSWORD_DEFAULT), false);
        return rest_ensure_response(array('configured' => true));
    }

    /**
     * Check the management token supplied in the request header.
     *
     * @param WP_REST_Request $request Request.
     * @return bool
     */
    public function is_authorized($request)
    {
        $token = (string) $request->get_header('x-glc-token');
        if ('' === $token || '1234' === (string) get_option('glc_admin_pin', '1234')) {
            return false;
        }
        $token_epoch = get_transient('glc_token_' . hash('sha256', $token));
        return is_string($token_epoch) && hash_equals($this->auth_epoch(), $token_epoch);
    }

    /**
     * Bind management tokens to the current PIN and WordPress auth salt.
     *
     * @return string
     */
    private function auth_epoch()
    {
        return hash('sha256', wp_salt('auth') . '|' . (string) get_option('glc_admin_pin', '1234'));
    }

    /**
     * Create an order and deduct available inventory.
     *
     * @param WP_REST_Request $request Request.
     * @return WP_REST_Response|WP_Error
     */
    public function create_order($request)
    {
        $payload = $request->get_json_params();
        $customer = isset($payload['customer']) ? sanitize_text_field($payload['customer']) : '';
        $phone = isset($payload['phone']) ? sanitize_text_field($payload['phone']) : '';
        $state = isset($payload['state']) ? sanitize_text_field($payload['state']) : '';
        $address = isset($payload['address']) ? sanitize_textarea_field($payload['address']) : '';
        $method = isset($payload['paymentMethod']) ? sanitize_text_field($payload['paymentMethod']) : '';
        $items = isset($payload['items']) && is_array($payload['items']) ? $payload['items'] : array();
        $allowed_methods = array('Paystack', 'Flutterwave', 'Bank Transfer', 'Pay on Delivery');
        $pod_states = array('Lagos', 'Abuja (FCT)', 'Delta', 'Rivers');
        $allowed_states = array('Lagos', 'Abuja (FCT)', 'Delta', 'Rivers', 'Oyo', 'Ogun', 'Enugu', 'Anambra', 'Edo');
        if ('' === $customer || '' === $phone || '' === $address || empty($items) || !in_array($method, $allowed_methods, true)) {
            return new WP_Error('glc_invalid_order', __('Please provide valid customer, delivery, payment and item details.', 'gift-luxury-collection'), array('status' => 400));
        }
        if (!in_array($state, $allowed_states, true)) {
            return new WP_Error('glc_invalid_state', __('Please select a supported Nigerian delivery state.', 'gift-luxury-collection'), array('status' => 400));
        }
        if ('Pay on Delivery' === $method && !in_array($state, $pod_states, true)) {
            return new WP_Error('glc_pod_unavailable', __('Pay on Delivery is not available in the selected state.', 'gift-luxury-collection'), array('status' => 400));
        }

        $orders = get_option('glc_orders', array());
        $payment_reference = isset($payload['paymentReference']) ? sanitize_text_field($payload['paymentReference']) : '';
        $transaction_id = isset($payload['transactionId']) ? sanitize_text_field((string) $payload['transactionId']) : '';
        if (in_array($method, array('Paystack', 'Flutterwave'), true)) {
            if ('' === $payment_reference) {
                return new WP_Error('glc_payment_reference_required', __('The payment reference is missing.', 'gift-luxury-collection'), array('status' => 400));
            }
            foreach ($orders as $existing_order) {
                if (!empty($existing_order['paymentReference']) && hash_equals((string) $existing_order['paymentReference'], $payment_reference)) {
                    return new WP_Error('glc_payment_already_used', __('This payment has already been applied to an order.', 'gift-luxury-collection'), array('status' => 409));
                }
            }
        }

        $products = get_option('glc_products', array());
        $products_by_id = array();
        foreach ($products as $index => $product) {
            if (isset($product['id'])) {
                $products_by_id[$product['id']] = $index;
            }
        }
        $normalized_items = array();
        $subtotal = 0;
        $cogs = 0;
        foreach ($items as $item) {
            $id = isset($item['id']) ? sanitize_text_field($item['id']) : '';
            $quantity = isset($item['quantity']) ? absint($item['quantity']) : 0;
            if (!$quantity || !isset($products_by_id[$id])) {
                return new WP_Error('glc_invalid_item', __('An item in your bag is invalid.', 'gift-luxury-collection'), array('status' => 400));
            }
            $product = $products[$products_by_id[$id]];
            if ((int) $product['stock'] < $quantity) {
                return new WP_Error('glc_stock_unavailable', sprintf(__('Only %d unit(s) of %s are available.', 'gift-luxury-collection'), (int) $product['stock'], $product['name']), array('status' => 409));
            }
            $size = isset($item['size']) ? sanitize_text_field($item['size']) : '';
            $color = isset($item['color']) ? sanitize_text_field($item['color']) : '';
            if (!in_array($size, (array) $product['sizes'], true) || !in_array($color, (array) $product['colors'], true)) {
                return new WP_Error('glc_invalid_variant', __('A selected size or color is no longer available.', 'gift-luxury-collection'), array('status' => 400));
            }
            $line_total = (float) $product['price'] * $quantity;
            $subtotal += $line_total;
            $cogs += (float) $product['cost'] * $quantity;
            $products[$products_by_id[$id]]['stock'] -= $quantity;
            $normalized_items[] = array(
                'id' => $id,
                'name' => sanitize_text_field($product['name']),
                'size' => $size,
                'color' => $color,
                'quantity' => $quantity,
                'price' => (float) $product['price'],
                'lineTotal' => $line_total,
            );
        }

        $delivery_fee = $this->delivery_fee($state);
        if (in_array($method, array('Paystack', 'Flutterwave'), true)) {
            $verification = $this->verify_provider_payment($method, $payment_reference, $transaction_id, $subtotal + $delivery_fee);
            if (is_wp_error($verification)) {
                return $verification;
            }
        }

        $order_id = 'GLC-' . strtoupper(wp_generate_password(8, false, false));
        $order = array(
            'id' => $order_id,
            'date' => current_time('Y-m-d'),
            'customer' => $customer,
            'phone' => $phone,
            'state' => $state,
            'address' => $address,
            'channel' => 'Online Store',
            'paymentMethod' => $method,
            'items' => $normalized_items,
            'itemsSummary' => implode(', ', array_map(function ($item) {
                return $item['name'] . ' (' . $item['size'] . ', ' . $item['color'] . ') x' . $item['quantity'];
            }, $normalized_items)),
            'revenue' => $subtotal + $delivery_fee,
            'cogs' => $cogs,
            'deliveryFee' => $delivery_fee,
            'status' => 'Pay on Delivery' === $method ? 'POD Pending' : ('Bank Transfer' === $method ? 'Transfer Pending' : 'Paid'),
        );
        if (in_array($method, array('Paystack', 'Flutterwave'), true)) {
            $order['paymentReference'] = $payment_reference;
            $order['transactionId'] = $transaction_id;
        }

        update_option('glc_products', $products, false);
        array_unshift($orders, $order);
        update_option('glc_orders', $orders, false);
        return rest_ensure_response(array('order' => $order, 'products' => $this->public_products($products)));
    }

    /**
     * Verify a completed transaction with the payment provider before accepting it.
     *
     * @param string $method Payment provider.
     * @param string $reference Provider transaction reference.
     * @param string $transaction_id Flutterwave transaction ID.
     * @param float  $expected_total Expected NGN amount including delivery.
     * @return true|WP_Error
     */
    private function verify_provider_payment($method, $reference, $transaction_id, $expected_total)
    {
        if ('Paystack' === $method) {
            $secret = (string) get_option('glc_paystack_secret', '');
            if ('' === $secret) {
                return new WP_Error('glc_payment_not_configured', __('Paystack server verification is not configured.', 'gift-luxury-collection'), array('status' => 503));
            }
            $response = wp_safe_remote_get('https://api.paystack.co/transaction/verify/' . rawurlencode($reference), array(
                'timeout' => 15,
                'headers' => array('Authorization' => 'Bearer ' . $secret),
            ));
        } else {
            $secret = (string) get_option('glc_flutterwave_secret', '');
            if ('' === $secret) {
                return new WP_Error('glc_payment_not_configured', __('Flutterwave server verification is not configured.', 'gift-luxury-collection'), array('status' => 503));
            }
            if (!ctype_digit($transaction_id)) {
                return new WP_Error('glc_payment_invalid', __('The Flutterwave transaction ID is invalid.', 'gift-luxury-collection'), array('status' => 400));
            }
            $response = wp_safe_remote_get('https://api.flutterwave.com/v3/transactions/' . rawurlencode($transaction_id) . '/verify', array(
                'timeout' => 15,
                'headers' => array('Authorization' => 'Bearer ' . $secret),
            ));
        }

        if (is_wp_error($response) || 200 !== (int) wp_remote_retrieve_response_code($response)) {
            return new WP_Error('glc_payment_verification_failed', __('Payment verification could not be completed. No order was placed.', 'gift-luxury-collection'), array('status' => 502));
        }

        $body = json_decode(wp_remote_retrieve_body($response), true);
        if ('Paystack' === $method) {
            $data = isset($body['data']) && is_array($body['data']) ? $body['data'] : array();
            $valid = isset($data['status'], $data['reference'], $data['amount'], $data['currency'])
                && 'success' === $data['status']
                && hash_equals($reference, (string) $data['reference'])
                && 'NGN' === $data['currency']
                && (int) $data['amount'] === (int) round($expected_total * 100);
        } else {
            $data = isset($body['data']) && is_array($body['data']) ? $body['data'] : array();
            $valid = isset($data['status'], $data['tx_ref'], $data['amount'], $data['currency'], $data['id'])
                && isset($body['status']) && 'success' === $body['status']
                && 'successful' === $data['status']
                && hash_equals($reference, (string) $data['tx_ref'])
                && (string) $transaction_id === (string) $data['id']
                && 'NGN' === $data['currency']
                && (int) round((float) $data['amount'] * 100) === (int) round($expected_total * 100);
        }

        if (!$valid) {
            return new WP_Error('glc_payment_invalid', __('The provider could not confirm a successful payment for this order amount.', 'gift-luxury-collection'), array('status' => 402));
        }
        return true;
    }

    /**
     * Expose storefront fields only; inventory costs and SKUs stay in the ERP.
     *
     * @param array<int, array<string, mixed>> $products Product records.
     * @return array<int, array<string, mixed>>
     */
    private function public_products($products)
    {
        $public_products = array();
        $public_fields = array('id', 'name', 'category', 'price', 'stock', 'sizes', 'colors', 'badge', 'image', 'description');
        foreach ($products as $product) {
            if (!is_array($product)) {
                continue;
            }
            $public_products[] = array_intersect_key($product, array_flip($public_fields));
        }
        return $public_products;
    }

    /**
     * Resolve delivery price for Nigerian states.
     *
     * @param string $state State.
     * @return int
     */
    private function delivery_fee($state)
    {
        $fees = array('Lagos' => 3500, 'Abuja (FCT)' => 5500, 'Delta' => 4000, 'Rivers' => 4500, 'Oyo' => 4000, 'Ogun' => 3500, 'Enugu' => 5000, 'Anambra' => 5000, 'Edo' => 4000);
        return isset($fees[$state]) ? $fees[$state] : 6000;
    }

    /**
     * Replace ERP ledger data after validating the submitted collections.
     *
     * @param WP_REST_Request $request Request.
     * @return WP_REST_Response|WP_Error
     */
    public function sync($request)
    {
        if (WP_REST_Server::READABLE !== $request->get_method()) {
            $payload = $request->get_json_params();
            $keys = array('products' => 'glc_products', 'orders' => 'glc_orders', 'expenses' => 'glc_expenses', 'debts' => 'glc_debts');
            foreach ($keys as $field => $option) {
                if (isset($payload[$field])) {
                    if (!is_array($payload[$field])) {
                        return new WP_Error('glc_invalid_sync', __('ERP records must be supplied as lists.', 'gift-luxury-collection'), array('status' => 400));
                    }
                    update_option($option, $payload[$field], false);
                }
            }
        }
        return rest_ensure_response(array(
            'products' => get_option('glc_products', array()),
            'orders' => get_option('glc_orders', array()),
            'expenses' => get_option('glc_expenses', array()),
            'debts' => get_option('glc_debts', array()),
        ));
    }

    /**
     * Return editable settings without exposing payment secrets.
     *
     * @return WP_REST_Response
     */
    public function get_settings()
    {
        return rest_ensure_response(array(
            'whatsappNumber' => (string) get_option('glc_whatsapp_number', ''),
            'bankDetails' => (string) get_option('glc_bank_details', ''),
            'paystackKey' => (string) get_option('glc_paystack_key', ''),
            'flutterwaveKey' => (string) get_option('glc_flutterwave_key', ''),
            'hasPaystackSecret' => '' !== (string) get_option('glc_paystack_secret', ''),
            'hasFlutterwaveSecret' => '' !== (string) get_option('glc_flutterwave_secret', ''),
        ));
    }

    /**
     * Save ERP settings.
     *
     * @param WP_REST_Request $request Request.
     * @return WP_REST_Response
     */
    public function save_settings($request)
    {
        $payload = $request->get_json_params();
        $new_pin = null;
        if (isset($payload['adminPin']) && '' !== (string) $payload['adminPin']) {
            $new_pin = sanitize_text_field($payload['adminPin']);
            if (strlen($new_pin) < 8 || '1234' === $new_pin) {
                return new WP_Error('glc_invalid_new_pin', __('Choose a new owner PIN of at least 8 characters.', 'gift-luxury-collection'), array('status' => 400));
            }
        }
        $fields = array(
            'whatsappNumber' => 'glc_whatsapp_number',
            'bankDetails' => 'glc_bank_details',
            'paystackKey' => 'glc_paystack_key',
            'flutterwaveKey' => 'glc_flutterwave_key',
            'paystackSecret' => 'glc_paystack_secret',
            'flutterwaveSecret' => 'glc_flutterwave_secret',
        );
        foreach ($fields as $field => $option) {
            if (isset($payload[$field]) && '' !== (string) $payload[$field]) {
                $value = 'bankDetails' === $field ? sanitize_textarea_field($payload[$field]) : sanitize_text_field($payload[$field]);
                update_option($option, $value, false);
            }
        }
        if (null !== $new_pin) {
            update_option('glc_admin_pin', password_hash($new_pin, PASSWORD_DEFAULT), false);
        }
        return $this->get_settings();
    }

    /**
     * Reset demo records while retaining configured credentials and contact settings.
     *
     * @return WP_REST_Response
     */
    public function reset_demo()
    {
        foreach ($this->demo_data() as $option => $records) {
            update_option($option, $records, false);
        }
        return rest_ensure_response(array(
            'products' => get_option('glc_products', array()),
            'orders' => get_option('glc_orders', array()),
            'expenses' => get_option('glc_expenses', array()),
            'debts' => get_option('glc_debts', array()),
        ));
    }
}
