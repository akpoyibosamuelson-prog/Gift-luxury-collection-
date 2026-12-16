(function () {
  'use strict';

  var root = document.getElementById('glc-wp-root');
  var config = window.GLC_WP_CONFIG || {};
  if (!root || !config.apiRoot) return;

  var state = {
    products: [],
    orders: [],
    expenses: [],
    debts: [],
    delivery: [],
    cart: [],
    category: 'All',
    query: '',
    cartOpen: false,
    checkoutOpen: false,
    activeProduct: null,
    activeTab: 'health',
    token: sessionStorage.getItem('glc_erp_token') || '',
    pinOpen: false,
    pinSetupRequired: false,
    message: '',
    messageType: '',
    loading: true,
    settings: {
      whatsappNumber: config.whatsappNumber || '',
      bankDetails: config.bankDetails || '',
      paystackKey: config.paystackKey || '',
      flutterwaveKey: config.flutterwaveKey || '',
      hasPaystackSecret: Boolean(config.hasPaystackSecret),
      hasFlutterwaveSecret: Boolean(config.hasFlutterwaveSecret)
    }
  };
  var categories = ['All', 'Shirts', 'Trousers', 'Polo Shirts', 'Shoes', 'Singlet Packs'];
  var states = ['Lagos', 'Abuja (FCT)', 'Delta', 'Rivers', 'Oyo', 'Ogun', 'Enugu', 'Anambra', 'Edo'];
  var checkout = { customer: '', phone: '', state: 'Lagos', address: '', paymentMethod: 'Paystack' };
  var form = { expenseCategory: 'Inventory Restock', expenseDescription: '', expenseAmount: '', pin: '' };
  var productForm = { name: '', sku: '', category: 'Shirts', price: '', cost: '', stock: '', sizes: '', colors: '', image: '', description: '' };
  var saleForm = { customer: '', phone: '', method: 'Cash', paymentStatus: 'Paid', productId: '', size: '', color: '', quantity: '1' };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
    });
  }
  function money(value) {
    return '₦' + Number(value || 0).toLocaleString('en-NG', { maximumFractionDigits: 0 });
  }
  function request(path, method, data, protectedRequest) {
    var headers = { 'Content-Type': 'application/json' };
    if (config.nonce) headers['X-WP-Nonce'] = config.nonce;
    if (protectedRequest && state.token) headers['X-GLC-Token'] = state.token;
    return fetch(config.apiRoot + path, {
      method: method || 'GET',
      headers: headers,
      credentials: 'same-origin',
      body: data ? JSON.stringify(data) : undefined
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (body) {
        if (!response.ok) {
          var error = new Error(body.message || 'The request could not be completed.');
          error.code = body.code || '';
          throw error;
        }
        return body;
      });
    });
  }
  function notice(message, type) {
    state.message = message;
    state.messageType = type || 'success';
    render();
    window.setTimeout(function () {
      if (state.message === message) {
        state.message = '';
        render();
      }
    }, 4200);
  }
  function hydrate(data) {
    state.products = Array.isArray(data.products) ? data.products : [];
    state.orders = Array.isArray(data.orders) ? data.orders : [];
    state.expenses = Array.isArray(data.expenses) ? data.expenses : [];
    state.debts = Array.isArray(data.debts) ? data.debts : [];
    state.delivery = Array.isArray(data.delivery) ? data.delivery : [];
    if (typeof data.pinSetupRequired === 'boolean') state.pinSetupRequired = data.pinSetupRequired;
    state.loading = false;
  }
  function load() {
    var dataRequest = request('/bootstrap');
    if (config.view === 'erp' && state.token) {
      dataRequest = dataRequest.then(function (storeData) {
        return request('/sync', 'GET', null, true).then(function (erpData) {
          return Object.assign(storeData, erpData);
        });
      });
    }
    dataRequest.then(hydrate).then(render).catch(function (error) {
      if (state.token && config.view === 'erp') {
        state.token = '';
        sessionStorage.removeItem('glc_erp_token');
      }
      state.loading = false;
      state.message = error.message;
      state.messageType = 'error';
      render();
    });
  }
  function sync() {
    return request('/sync', 'POST', {
      products: state.products,
      orders: state.orders,
      expenses: state.expenses,
      debts: state.debts
    }, true).then(hydrate);
  }
  function deliveryInfo() {
    return state.delivery.find(function (item) { return item.name === checkout.state; }) || { fee: 6000, pod: false };
  }
  function bagCount() {
    return state.cart.reduce(function (sum, item) { return sum + item.quantity; }, 0);
  }
  function subtotal() {
    return state.cart.reduce(function (sum, item) { return sum + item.price * item.quantity; }, 0);
  }
  function filteredProducts() {
    var query = state.query.trim().toLowerCase();
    return state.products.filter(function (product) {
      var matchesCategory = state.category === 'All' || product.category === state.category;
      var matchesQuery = !query || (product.name + ' ' + product.category + ' ' + product.description).toLowerCase().indexOf(query) !== -1;
      return matchesCategory && matchesQuery && Number(product.stock) > 0;
    });
  }
  function renderMessage() {
    return state.message ? '<div class="glc-alert ' + esc(state.messageType) + '">' + esc(state.message) + '</div>' : '';
  }
  function header() {
    var erpView = config.view === 'erp' || root.getAttribute('data-view') === 'erp';
    var nav = erpView
      ? '<button class="glc-button secondary" data-action="home">Storefront</button>' + (state.token ? '<button class="glc-button secondary" data-action="logout">Lock Hub</button>' : '')
      : '<button class="glc-button secondary" data-action="erp">Business Hub</button><button class="glc-button" data-action="cart">Bag (' + bagCount() + ')</button>';
    return '<header class="glc-header"><a class="glc-brand" href="#" data-action="home">GIFT LUXURY COLLECTION<small>Modern menswear, thoughtfully chosen</small></a><div class="glc-actions">' + nav + '</div></header>';
  }
  function footer() {
    return '<footer class="glc-footer">Gift Luxury Collection · Nigerian menswear, delivered with care.</footer>';
  }
  function productCard(product) {
    var sizeOptions = (product.sizes || []).map(function (size) {
      return '<option value="' + esc(size) + '">' + esc(size) + '</option>';
    }).join('');
    var colorOptions = (product.colors || []).map(function (color) {
      return '<option value="' + esc(color) + '">' + esc(color) + '</option>';
    }).join('');
    return '<article class="glc-card"><div class="glc-card-image"><img src="' + esc(product.image) + '" alt="' + esc(product.name) + '" loading="lazy">' +
      (product.badge ? '<span class="glc-badge">' + esc(product.badge) + '</span>' : '') + '</div><div class="glc-card-body">' +
      '<div class="glc-kicker">' + esc(product.category) + '</div><h3>' + esc(product.name) + '</h3><div class="glc-price">' + money(product.price) + '</div>' +
      '<div class="glc-muted">' + Number(product.stock) + ' in stock</div><div class="glc-product-controls">' +
      '<select class="glc-select" data-size-for="' + esc(product.id) + '" aria-label="Select size">' + sizeOptions + '</select>' +
      '<select class="glc-select" data-color-for="' + esc(product.id) + '" aria-label="Select color">' + colorOptions + '</select>' +
      '<button class="glc-button" data-action="add-cart" data-id="' + esc(product.id) + '">Add to bag</button></div></div></article>';
  }
  function storefront() {
    var cards = filteredProducts().map(productCard).join('');
    var categoryButtons = categories.map(function (category) {
      return '<button class="glc-chip ' + (state.category === category ? 'active' : '') + '" data-action="category" data-value="' + esc(category) + '">' + esc(category) + '</button>';
    }).join('');
    return '<div class="glc-shell">' + header() + renderMessage() +
      '<section class="glc-hero"><div class="glc-kicker">The considered wardrobe</div><h1>Dress well.<br>Live exceptionally.</h1><p class="glc-muted">Refined essentials and elevated menswear, selected for the way you move through the world.</p><button class="glc-button" data-action="shop">Explore the collection</button></section>' +
      '<div class="glc-toolbar"><div><div class="glc-kicker">The Collection</div><h2>Menswear essentials</h2></div><input class="glc-input glc-search" type="search" data-input="search" placeholder="Search the collection" value="' + esc(state.query) + '"></div>' +
      '<nav class="glc-categories" aria-label="Product categories">' + categoryButtons + '</nav>' +
      '<section class="glc-grid">' + (cards || '<p class="glc-muted">No items match your search. Try another category or search term.</p>') + '</section>' + footer() + '</div>' +
      (state.cartOpen ? cartDrawer() : '') + (state.checkoutOpen ? checkoutModal() : '') +
      (state.activeProduct ? productModal() : '');
  }
  function cartDrawer() {
    var rows = state.cart.map(function (item) {
      return '<div class="glc-cart-row"><img src="' + esc(item.image) + '" alt=""><div><strong>' + esc(item.name) + '</strong><div class="glc-muted">' + esc(item.size) + ' · ' + esc(item.color) + '</div><div>' + money(item.price) + '</div>' +
        '<div class="glc-inline"><button class="glc-button secondary small" data-action="quantity" data-id="' + esc(item.id) + '" data-size="' + esc(item.size) + '" data-color="' + esc(item.color) + '" data-delta="-1">−</button><span>' + item.quantity + '</span><button class="glc-button secondary small" data-action="quantity" data-id="' + esc(item.id) + '" data-size="' + esc(item.size) + '" data-color="' + esc(item.color) + '" data-delta="1">+</button></div></div>' +
        '<strong>' + money(item.price * item.quantity) + '</strong></div>';
    }).join('');
    return '<div class="glc-overlay" data-action="close-cart"></div><aside class="glc-cart-drawer"><div class="glc-modal-head"><div><div class="glc-kicker">Your selection</div><h2>Shopping bag</h2></div><button class="glc-close" data-action="close-cart" aria-label="Close">×</button></div>' +
      (rows || '<p class="glc-muted">Your bag is waiting for something exceptional.</p>') +
      (rows ? '<div class="glc-cart-summary"><div class="glc-inline" style="justify-content:space-between"><span>Subtotal</span><strong>' + money(subtotal()) + '</strong></div><p class="glc-muted">Delivery is calculated at checkout.</p><button class="glc-button" style="width:100%" data-action="checkout">Continue to checkout</button></div>' : '') + '</aside>';
  }
  function checkoutModal() {
    var info = deliveryInfo();
    var methods = ['Paystack', 'Flutterwave', 'Bank Transfer', 'Pay on Delivery'].filter(function (method) {
      return method !== 'Pay on Delivery' || info.pod;
    });
    return '<div class="glc-modal"><div class="glc-modal-card"><div class="glc-modal-head"><div><div class="glc-kicker">Secure checkout</div><h2>Delivery details</h2></div><button class="glc-close" data-action="close-checkout">×</button></div>' +
      '<form data-form="checkout"><div class="glc-form-grid">' +
      field('Full name', 'customer', checkout.customer, 'text', false, true) +
      field('Phone number', 'phone', checkout.phone, 'tel') +
      '<div class="glc-field"><label class="glc-label" for="glc-state">Nigerian state</label><select class="glc-select" id="glc-state" name="state">' + states.map(function (name) { return '<option ' + (checkout.state === name ? 'selected' : '') + '>' + esc(name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="glc-field full"><label class="glc-label" for="glc-address">Delivery address</label><textarea class="glc-textarea" id="glc-address" name="address" required rows="2">' + esc(checkout.address) + '</textarea></div>' +
      '<div class="glc-field full"><label class="glc-label">Payment method</label><div class="glc-form-grid">' + methods.map(function (method) {
        return '<label class="glc-payment-option"><input type="radio" name="paymentMethod" value="' + esc(method) + '" ' + (checkout.paymentMethod === method ? 'checked' : '') + '> ' + esc(method) + '</label>';
      }).join('') + '</div></div></div>' +
      (checkout.paymentMethod === 'Bank Transfer' ? '<div class="glc-alert">' + esc(state.settings.bankDetails || 'Bank transfer instructions will be provided by the store.') + '</div>' : '') +
      '<div class="glc-cart-summary"><div class="glc-inline" style="justify-content:space-between"><span>Items</span><span>' + money(subtotal()) + '</span></div><div class="glc-inline" style="justify-content:space-between"><span>Delivery to ' + esc(checkout.state) + '</span><span>' + money(info.fee) + '</span></div><div class="glc-inline" style="justify-content:space-between"><strong>Total</strong><strong>' + money(subtotal() + info.fee) + '</strong></div><button class="glc-button" style="width:100%;margin-top:14px" type="submit">Place order · ' + money(subtotal() + info.fee) + '</button></div></form></div></div>';
  }
  function field(label, name, value, type, full, required) {
    return '<div class="glc-field' + (full ? ' full' : '') + '"><label class="glc-label" for="glc-' + esc(name) + '">' + esc(label) + '</label><input class="glc-input" id="glc-' + esc(name) + '" name="' + esc(name) + '" type="' + (type || 'text') + '" value="' + esc(value) + '"' + (required === false ? '' : ' required') + '></div>';
  }
  function productModal() {
    var product = state.activeProduct;
    return '<div class="glc-modal" data-action="dismiss-product"><div class="glc-modal-card" data-modal-content><div class="glc-modal-head"><div><div class="glc-kicker">' + esc(product.category) + '</div><h2>' + esc(product.name) + '</h2></div><button class="glc-close" data-action="close-product">×</button></div><p>' + esc(product.description) + '</p><strong>' + money(product.price) + '</strong></div></div>';
  }

  function erp() {
    if (!state.token) return login();
    var names = { health: 'Business health', sales: 'Sales & POS', inventory: 'Inventory', expenses: 'Expenses', debts: 'Debts & payables', settings: 'Settings' };
    var tabs = Object.keys(names).map(function (key) {
      return '<button class="glc-tab ' + (state.activeTab === key ? 'active' : '') + '" data-action="tab" data-value="' + key + '">' + names[key] + '</button>';
    }).join('');
    return '<div class="glc-shell">' + header() + renderMessage() + '<main class="glc-admin"><div class="glc-kicker">Owner access</div><h1>Gift Luxury ERP</h1><p class="glc-muted">Your sales, stock and business health, together in one place.</p>' +
      '<div class="glc-tabs">' + tabs + '</div>' + erpPanel() + '</main>' + footer() + '</div>';
  }
  function login() {
    var formMarkup = state.pinSetupRequired
      ? '<p class="glc-muted">For security, the published initial PIN cannot unlock the ERP. Sign in to WordPress as an administrator and choose a unique PIN of at least 8 characters.</p><form data-form="setup-pin">' +
        '<label class="glc-label" for="glc-new-pin">New owner PIN</label><input class="glc-input" id="glc-new-pin" name="pin" type="password" minlength="8" autocomplete="new-password" required>' +
        '<label class="glc-label" for="glc-confirm-pin">Confirm owner PIN</label><input class="glc-input" id="glc-confirm-pin" name="confirmPin" type="password" minlength="8" autocomplete="new-password" required>' +
        '<button class="glc-button" style="margin-top:14px">Set secure PIN</button></form>'
      : '<p class="glc-muted">Enter your owner PIN to manage Gift Luxury Collection.</p><form data-form="pin"><label class="glc-label" for="glc-pin">Owner PIN</label><input class="glc-input" id="glc-pin" name="pin" inputmode="numeric" type="password" required><button class="glc-button" style="margin-top:14px">Unlock the hub</button></form>';
    return '<div class="glc-shell">' + header() + renderMessage() + '<div class="glc-admin" style="max-width:480px;margin:60px auto"><div class="glc-kicker">Private business access</div><h1>Business Management Hub</h1>' + formMarkup + '</div>' + footer() + '</div>';
  }
  function stat(label, amount, hint) {
    return '<div class="glc-stat"><span class="glc-muted">' + esc(label) + '</span><strong>' + esc(amount) + '</strong>' + (hint ? '<small class="glc-muted">' + esc(hint) + '</small>' : '') + '</div>';
  }
  function businessTotals() {
    var paidOrders = state.orders.filter(function (order) { return order.status === 'Paid' || order.status === 'POD Pending'; });
    var revenue = paidOrders.reduce(function (sum, order) { return sum + Number(order.revenue || 0); }, 0);
    var cogs = paidOrders.reduce(function (sum, order) { return sum + Number(order.cogs || 0); }, 0);
    var expenses = state.expenses.reduce(function (sum, expense) { return sum + Number(expense.amount || 0); }, 0);
    var receivables = state.debts.filter(function (debt) { return debt.type === 'Receivable' && debt.status !== 'Settled'; }).reduce(function (sum, debt) { return sum + Math.max(0, Number(debt.total) - Number(debt.paid)); }, 0);
    var payables = state.debts.filter(function (debt) { return debt.type === 'Payable' && debt.status !== 'Settled'; }).reduce(function (sum, debt) { return sum + Math.max(0, Number(debt.total) - Number(debt.paid)); }, 0);
    return { revenue: revenue, cogs: cogs, expenses: expenses, profit: revenue - cogs - expenses, receivables: receivables, payables: payables };
  }
  function erpPanel() {
    var totals = businessTotals();
    if (state.activeTab === 'health') {
      var margin = totals.revenue ? Math.round((totals.profit / totals.revenue) * 100) : 0;
      var health = Math.max(0, Math.min(100, 50 + margin - (state.products.filter(function (item) { return Number(item.stock) < 5; }).length * 5)));
      return '<div class="glc-stat-grid">' + stat('Gross revenue', money(totals.revenue)) + stat('Cost of goods', money(totals.cogs)) + stat('Operating expenses', money(totals.expenses)) + stat('True net profit', money(totals.profit), 'Margin ' + margin + '%') + stat('Business health score', health + '/100') + stat('Uncollected receivables', money(totals.receivables)) + stat('Unpaid payables', money(totals.payables)) + stat('Orders', state.orders.length) + '</div><div class="glc-actions"><button class="glc-button" data-action="csv">Export business report (CSV)</button><button class="glc-button secondary" data-action="reset">Reset demo data</button></div><h2>Low-stock alerts</h2>' + (state.products.filter(function (item) { return Number(item.stock) < 5; }).map(function (item) { return '<div class="glc-alert">' + esc(item.name) + ' · ' + item.stock + ' remaining <button class="glc-button small" data-action="restock" data-id="' + esc(item.id) + '">Restock</button></div>'; }).join('') || '<p class="glc-muted">All items are above the low-stock threshold.</p>');
    }
    if (state.activeTab === 'sales') return salesPanel();
    if (state.activeTab === 'inventory') return inventoryPanel();
    if (state.activeTab === 'expenses') return expensesPanel();
    if (state.activeTab === 'debts') return debtsPanel();
    return settingsPanel();
  }
  function salesPanel() {
    return '<div class="glc-actions"><button class="glc-button" data-action="sale-modal">+ Record Walk-in / WhatsApp Sale</button></div><h2>Orders and sales</h2>' + table(['Order', 'Date', 'Customer', 'Channel', 'Payment', 'Revenue', 'Status'], state.orders.map(function (order) {
      return [order.id, order.date, order.customer, order.channel, order.paymentMethod, money(order.revenue), order.status];
    }));
  }
  function inventoryPanel() {
    return '<div class="glc-actions"><button class="glc-button" data-action="product-modal">+ Add New Menswear Product</button></div><h2>Inventory & cost control</h2>' + table(['Product', 'SKU', 'Category', 'Cost', 'Price', 'Stock', 'Action'], state.products.map(function (product) {
      return [product.name, product.sku, product.category, money(product.cost), money(product.price), Number(product.stock) < 5 ? product.stock + ' (low)' : product.stock, { html: '<button class="glc-button secondary small" data-action="restock" data-id="' + esc(product.id) + '">Restock</button>' }];
    }), true);
  }
  function expensesPanel() {
    var rows = state.expenses.map(function (expense) { return [expense.date, expense.category, expense.description, money(expense.amount)]; });
    return '<h2>Expense ledger</h2>' + table(['Date', 'Category', 'Description', 'Amount'], rows) + '<form data-form="expense" class="glc-form-grid" style="margin-top:24px">' +
      '<div class="glc-field"><label class="glc-label">Category</label><select class="glc-select" name="category">' + ['Inventory Restock', 'Rent & Power', 'Logistics', 'Marketing', 'Packaging', 'Staff', 'Other'].map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select></div>' +
      field('Description', 'description', '', 'text') + field('Amount (NGN)', 'amount', '', 'number') + '<div class="glc-field"><button class="glc-button">Record expense</button></div></form>';
  }
  function debtsPanel() {
    return '<h2>Debt and settlement ledger</h2>' + table(['Type', 'Party', 'Description', 'Balance', 'Due date', 'Status', 'Action'], state.debts.map(function (debt) {
      var balance = Math.max(0, Number(debt.total) - Number(debt.paid));
      return [debt.type, debt.party, debt.description, money(balance), debt.dueDate, debt.status, debt.status === 'Settled' ? 'Settled' : { html: '<button class="glc-button secondary small" data-action="settle" data-id="' + esc(debt.id) + '">Settle</button>' }];
    }), true);
  }
  function settingsPanel() {
    return '<h2>Store settings</h2><form data-form="settings" class="glc-form-grid">' +
      field('WhatsApp number', 'whatsappNumber', state.settings.whatsappNumber) +
      field('Paystack public key', 'paystackKey', state.settings.paystackKey) +
      field('Flutterwave public key', 'flutterwaveKey', state.settings.flutterwaveKey) +
      field('Paystack secret key', 'paystackSecret', '', 'password', false, false) +
      field('Flutterwave secret key', 'flutterwaveSecret', '', 'password', false, false) +
      '<div class="glc-field full"><label class="glc-label">Bank transfer instructions</label><textarea class="glc-textarea" name="bankDetails" rows="3">' + esc(state.settings.bankDetails) + '</textarea></div>' +
      field('Change owner PIN', 'adminPin', '', 'password', false, false) +
      '<div class="glc-field full"><button class="glc-button">Save settings</button><p class="glc-muted">Gateway secret keys are stored server-side and never returned to the browser. Leave blank to keep the current secret. Owner PINs must be at least 8 characters.</p><p class="glc-muted">Paystack secret: ' + (state.settings.hasPaystackSecret ? 'configured' : 'not configured') + ' · Flutterwave secret: ' + (state.settings.hasFlutterwaveSecret ? 'configured' : 'not configured') + '</p></div></form>';
  }
  function table(headers, rows, trustedCells) {
    return '<div class="glc-table-wrap"><table class="glc-table"><thead><tr>' + headers.map(function (head) { return '<th>' + esc(head) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (rows.length ? rows.map(function (row) { return '<tr>' + row.map(function (cell) { return '<td>' + (trustedCells && cell && typeof cell === 'object' && typeof cell.html === 'string' ? cell.html : esc(cell)) + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="' + headers.length + '" class="glc-muted">No records yet.</td></tr>') + '</tbody></table></div>';
  }
  function render() {
    var view = config.view === 'erp' || root.getAttribute('data-view') === 'erp' ? erp() : storefront();
    root.innerHTML = state.loading ? '<div class="glc-shell"><div class="glc-loading">Loading Gift Luxury Collection…</div></div>' : view;
  }

  function addToCart(id, size, color) {
    var product = state.products.find(function (item) { return item.id === id; });
    if (!product || Number(product.stock) < 1) return notice('This item is currently unavailable.', 'error');
    var existing = state.cart.find(function (item) { return item.id === id && item.size === size && item.color === color; });
    var totalForProduct = state.cart.filter(function (item) { return item.id === id; }).reduce(function (sum, item) { return sum + item.quantity; }, 0);
    if (totalForProduct >= Number(product.stock)) return notice('The bag has reached the available stock for this item.', 'error');
    if (existing) existing.quantity += 1;
    else state.cart.push({ id: id, name: product.name, image: product.image, price: Number(product.price), size: size, color: color, quantity: 1 });
    render();
    notice('Added to your bag.');
  }
  function placeOrder() {
    var info = deliveryInfo();
    if (!state.cart.length) return notice('Your bag is empty.', 'error');
    if (checkout.paymentMethod === 'Pay on Delivery' && !info.pod) return notice('Pay on Delivery is not available in this state.', 'error');
    var payload = {
      customer: checkout.customer,
      phone: checkout.phone,
      state: checkout.state,
      address: checkout.address,
      paymentMethod: checkout.paymentMethod,
      items: state.cart.map(function (item) { return { id: item.id, size: item.size, color: item.color, quantity: item.quantity }; })
    };
    var total = subtotal() + Number(info.fee);
    function submitOrder(paymentDetails) {
      if (paymentDetails) {
        payload.paymentReference = paymentDetails.reference;
        if (paymentDetails.transactionId) payload.transactionId = paymentDetails.transactionId;
      }
      request('/order', 'POST', payload).then(function (result) {
        state.products = result.products;
        state.cart = [];
        state.cartOpen = false;
        state.checkoutOpen = false;
        render();
        notice('Order ' + result.order.id + ' was placed successfully.');
      }).catch(function (error) { notice(error.message, 'error'); });
    }
    if (checkout.paymentMethod === 'Paystack') {
      if (!state.settings.paystackKey || !state.settings.hasPaystackSecret || !window.PaystackPop) return notice('Paystack checkout and server verification are not configured. Choose another payment method or contact the store.', 'error');
      window.PaystackPop.setup({
        key: state.settings.paystackKey,
        email: checkout.phone.replace(/\D/g, '') + '@giftluxurycollection.store',
        amount: Math.round(total * 100),
        currency: 'NGN',
        ref: 'GLC-' + Date.now(),
        callback: function (response) {
          if (response && response.reference) submitOrder({ reference: response.reference });
          else notice('Paystack did not return a payment reference.', 'error');
        },
        onClose: function () { notice('Payment was not completed.', 'error'); }
      }).openIframe();
    } else if (checkout.paymentMethod === 'Flutterwave') {
      if (!state.settings.flutterwaveKey || !state.settings.hasFlutterwaveSecret || !window.FlutterwaveCheckout) return notice('Flutterwave checkout and server verification are not configured. Choose another payment method or contact the store.', 'error');
      var flutterwaveReference = 'GLC-' + Date.now();
      window.FlutterwaveCheckout({
        public_key: state.settings.flutterwaveKey,
        tx_ref: flutterwaveReference,
        amount: total,
        currency: 'NGN',
        payment_options: 'card,banktransfer,ussd',
        customer: { email: checkout.phone.replace(/\D/g, '') + '@giftluxurycollection.store', phonenumber: checkout.phone, name: checkout.customer },
        customizations: { title: 'Gift Luxury Collection', description: 'Menswear order', logo: '' },
        callback: function (response) {
          if (response && response.status === 'successful' && response.transaction_id) {
            submitOrder({ reference: response.tx_ref || flutterwaveReference, transactionId: response.transaction_id });
          }
          else notice('Payment was not completed.', 'error');
        },
        onclose: function () {}
      });
    } else {
      submitOrder();
    }
  }
  function recordSale() {
    var product = state.products.find(function (item) { return item.id === saleForm.productId; });
    var quantity = Math.max(1, parseInt(saleForm.quantity, 10) || 1);
    if (!product) throw new Error('Choose a product for this sale.');
    if (Number(product.stock) < quantity) throw new Error('Not enough stock is available for this sale.');
    if (!saleForm.customer.trim()) throw new Error('Enter the customer name.');
    product.stock = Number(product.stock) - quantity;
    var total = Number(product.price) * quantity;
    var order = {
      id: 'GLC-POS-' + Date.now(),
      date: new Date().toISOString().slice(0, 10),
      customer: saleForm.customer,
      phone: saleForm.phone,
      state: 'In-store',
      channel: saleForm.method === 'WhatsApp' ? 'WhatsApp POS' : 'Walk-in POS',
      paymentMethod: saleForm.paymentStatus === 'Credit' ? 'Credit / Part-payment' : saleForm.method,
      items: [{ id: product.id, name: product.name, size: saleForm.size || (product.sizes || [])[0], color: saleForm.color || (product.colors || [])[0], quantity: quantity, price: Number(product.price), lineTotal: total }],
      itemsSummary: product.name + ' x' + quantity,
      revenue: total,
      cogs: Number(product.cost) * quantity,
      deliveryFee: 0,
      status: saleForm.paymentStatus === 'Credit' ? 'Part-paid' : 'Paid'
    };
    state.orders.unshift(order);
    if (saleForm.paymentStatus === 'Credit') state.debts.unshift({ id: 'GLC-DBT-' + Date.now(), type: 'Receivable', party: saleForm.customer, phone: saleForm.phone, description: order.itemsSummary, total: total, paid: 0, dueDate: '', status: 'Pending' });
    return sync();
  }
  function csvExport() {
    var totals = businessTotals();
    var rows = [
      ['Gift Luxury Collection Business Report', new Date().toISOString().slice(0, 10)],
      ['Gross revenue', totals.revenue], ['Cost of goods', totals.cogs], ['Operating expenses', totals.expenses],
      ['True net profit', totals.profit], ['Receivables', totals.receivables], ['Payables', totals.payables],
      [], ['Orders'], ['ID', 'Date', 'Customer', 'Channel', 'Payment', 'Revenue', 'Status']
    ];
    state.orders.forEach(function (order) { rows.push([order.id, order.date, order.customer, order.channel, order.paymentMethod, order.revenue, order.status]); });
    var csv = rows.map(function (row) {
      return row.map(function (cell) {
        var value = String(cell == null ? '' : cell);
        if (/^[\u0000-\u0020\u007F-\u009F\u200B\uFEFF]*[=+\-@]/.test(value)) value = "'" + value;
        return '"' + value.replace(/"/g, '""') + '"';
      }).join(',');
    }).join('\r\n');
    var link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'gift-luxury-collection-business-' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }
  function showFormModal(kind) {
    var title = kind === 'product' ? '+ Add New Menswear Product' : '+ Record Walk-in / WhatsApp Sale';
    var productFields = '<form data-form="new-product"><div class="glc-form-grid">' +
      field('Product name', 'name', '', 'text', true) + field('SKU', 'sku', '') +
      '<div class="glc-field"><label class="glc-label">Category</label><select name="category" class="glc-select">' + categories.slice(1).map(function (category) { return '<option>' + category + '</option>'; }).join('') + '</select></div>' +
      field('Selling price (NGN)', 'price', '', 'number') + field('Cost price (NGN)', 'cost', '', 'number') + field('Opening stock', 'stock', '', 'number') +
      field('Sizes (comma-separated)', 'sizes', '') + field('Colors (comma-separated)', 'colors', '') + field('Image URL', 'image', '', 'url', true, false) + field('Description', 'description', '', 'text', true, false) +
      '<div class="glc-field full"><button class="glc-button">Save product</button></div></div></form>';
    var options = state.products.map(function (product) { return '<option value="' + esc(product.id) + '">' + esc(product.name) + ' (' + product.stock + ' available)</option>'; }).join('');
    var saleFields = '<form data-form="sale"><div class="glc-form-grid">' + field('Customer name', 'customer', '') + field('Phone', 'phone', '', 'tel', false, false) +
      '<div class="glc-field"><label class="glc-label">Product</label><select name="productId" class="glc-select">' + options + '</select></div>' +
      field('Quantity', 'quantity', '1', 'number') +
      '<div class="glc-field"><label class="glc-label">Channel</label><select name="method" class="glc-select"><option>Cash</option><option>Bank Transfer</option><option>WhatsApp</option></select></div>' +
      '<div class="glc-field"><label class="glc-label">Payment</label><select name="paymentStatus" class="glc-select"><option>Paid</option><option>Credit</option></select></div>' +
      '<div class="glc-field full"><button class="glc-button">Record sale and update stock</button></div></div></form>';
    root.insertAdjacentHTML('beforeend', '<div class="glc-modal" data-action="dismiss-action-modal"><div class="glc-modal-card" data-modal-content><div class="glc-modal-head"><h2>' + title + '</h2><button class="glc-close" data-action="close-action-modal">×</button></div>' + (kind === 'product' ? productFields : saleFields) + '</div></div>');
  }

  root.addEventListener('click', function (event) {
    var button = event.target.closest('[data-action]');
    if (!button) return;
    var action = button.getAttribute('data-action');
    if (action === 'home') { event.preventDefault(); config.view = 'store'; root.setAttribute('data-view', 'store'); render(); }
    if (action === 'shop') root.querySelector('.glc-toolbar').scrollIntoView({ behavior: 'smooth' });
    if (action === 'erp') { config.view = 'erp'; root.setAttribute('data-view', 'erp'); state.loading = true; render(); load(); }
    if (action === 'cart') { state.cartOpen = true; render(); }
    if (action === 'close-cart') { state.cartOpen = false; render(); }
    if (action === 'checkout') { state.cartOpen = false; state.checkoutOpen = true; render(); }
    if (action === 'close-checkout') { state.checkoutOpen = false; render(); }
    if (action === 'close-product' || (action === 'dismiss-product' && event.target === button)) { state.activeProduct = null; render(); }
    if (action === 'category') { state.category = button.getAttribute('data-value'); render(); }
    if (action === 'add-cart') {
      var id = button.getAttribute('data-id');
      var size = root.querySelector('[data-size-for="' + CSS.escape(id) + '"]').value;
      var color = root.querySelector('[data-color-for="' + CSS.escape(id) + '"]').value;
      addToCart(id, size, color);
    }
    if (action === 'quantity') {
      var cartItem = state.cart.find(function (item) { return item.id === button.dataset.id && item.size === button.dataset.size && item.color === button.dataset.color; });
      var product = state.products.find(function (item) { return item.id === button.dataset.id; });
      var next = cartItem.quantity + Number(button.dataset.delta);
      if (next < 1) state.cart = state.cart.filter(function (item) { return item !== cartItem; });
      else if (next <= Number(product.stock)) cartItem.quantity = next;
      else return notice('The bag cannot exceed available stock.', 'error');
      render();
    }
    if (action === 'tab') { state.activeTab = button.dataset.value; render(); }
    if (action === 'csv') csvExport();
    if (action === 'reset') {
      if (window.confirm('Reset products, orders, expenses and debts to the original demo records?')) {
        request('/reset', 'POST', {}, true).then(function (data) { hydrate(data); render(); notice('Demo data has been reset.'); }).catch(function (error) { notice(error.message, 'error'); });
      }
    }
    if (action === 'restock') {
      var product = state.products.find(function (item) { return item.id === button.dataset.id; });
      var amount = window.prompt('How many units of ' + product.name + ' should be added?', '10');
      if (amount === null) return;
      var units = parseInt(amount, 10);
      if (!Number.isInteger(units) || units < 1) return notice('Enter a whole number greater than zero.', 'error');
      product.stock = Number(product.stock) + units;
      sync().then(function () { render(); notice('Inventory restocked.'); }).catch(function (error) { notice(error.message, 'error'); });
    }
    if (action === 'settle') {
      var debt = state.debts.find(function (item) { return item.id === button.dataset.id; });
      if (window.confirm('Mark ' + debt.party + '\'s ledger balance as settled?')) {
        debt.paid = debt.total;
        debt.status = 'Settled';
        sync().then(function () { render(); notice('Ledger entry settled.'); }).catch(function (error) { notice(error.message, 'error'); });
      }
    }
    if (action === 'sale-modal') showFormModal('sale');
    if (action === 'product-modal') showFormModal('product');
    if (action === 'close-action-modal' || (action === 'dismiss-action-modal' && event.target === button)) button.closest('.glc-modal').remove();
    if (action === 'logout') {
      state.token = '';
      sessionStorage.removeItem('glc_erp_token');
      render();
    }
  });
  root.addEventListener('input', function (event) {
    if (event.target.matches('[data-input="search"]')) {
      var cursor = event.target.selectionStart;
      state.query = event.target.value;
      render();
      var input = root.querySelector('[data-input="search"]');
      input.focus();
      input.setSelectionRange(cursor, cursor);
    }
  });
  root.addEventListener('change', function (event) {
    if (event.target.name === 'state') {
      checkout.state = event.target.value;
      if (!deliveryInfo().pod && checkout.paymentMethod === 'Pay on Delivery') checkout.paymentMethod = 'Bank Transfer';
      render();
    }
    if (event.target.name === 'paymentMethod') {
      checkout.paymentMethod = event.target.value;
      render();
    }
  });
  root.addEventListener('submit', function (event) {
    event.preventDefault();
    var formNode = event.target;
    var kind = formNode.dataset.form;
    var data = new FormData(formNode);
    try {
      if (kind === 'checkout') {
        checkout.customer = String(data.get('customer') || '').trim();
        checkout.phone = String(data.get('phone') || '').trim();
        checkout.state = String(data.get('state') || 'Lagos');
        checkout.address = String(data.get('address') || '').trim();
        checkout.paymentMethod = String(data.get('paymentMethod') || 'Paystack');
        placeOrder();
      }
      if (kind === 'pin') {
        request('/verify-pin', 'POST', { pin: data.get('pin') }).then(function (result) {
          state.token = result.token;
          sessionStorage.setItem('glc_erp_token', state.token);
          state.pinOpen = false;
          load();
          notice('Business hub unlocked.');
        }).catch(function (error) {
          if (error.code === 'glc_pin_setup_required') state.pinSetupRequired = true;
          notice(error.message, 'error');
        });
      }
      if (kind === 'setup-pin') {
        request('/setup-pin', 'POST', { pin: data.get('pin'), confirmPin: data.get('confirmPin') }).then(function () {
          state.pinSetupRequired = false;
          return request('/verify-pin', 'POST', { pin: data.get('pin') });
        }).then(function (result) {
          state.token = result.token;
          sessionStorage.setItem('glc_erp_token', state.token);
          load();
          notice('Secure owner PIN configured. Business hub unlocked.');
        }).catch(function (error) { notice(error.message, 'error'); });
      }
      if (kind === 'expense') {
        var amount = Number(data.get('amount'));
        if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter an expense amount greater than zero.');
        state.expenses.unshift({ id: 'GLC-EXP-' + Date.now(), date: new Date().toISOString().slice(0, 10), category: data.get('category'), description: String(data.get('description') || '').trim(), amount: amount });
        sync().then(function () { render(); notice('Expense recorded.'); }).catch(function (error) { notice(error.message, 'error'); });
      }
      if (kind === 'sale') {
        saleForm.customer = String(data.get('customer') || '').trim();
        saleForm.phone = String(data.get('phone') || '').trim();
        saleForm.method = String(data.get('method') || 'Cash');
        saleForm.paymentStatus = String(data.get('paymentStatus') || 'Paid');
        saleForm.productId = String(data.get('productId') || '');
        saleForm.quantity = String(data.get('quantity') || '1');
        recordSale().then(function () { render(); notice('Sale recorded and inventory updated.'); }).catch(function (error) { notice(error.message, 'error'); });
        formNode.closest('.glc-modal').remove();
      }
      if (kind === 'new-product') {
        var product = {
          id: 'GLC-PRD-' + Date.now(),
          sku: String(data.get('sku') || '').trim(),
          name: String(data.get('name') || '').trim(),
          category: String(data.get('category') || 'Shirts'),
          price: Number(data.get('price')),
          cost: Number(data.get('cost')),
          stock: parseInt(data.get('stock'), 10) || 0,
          sizes: String(data.get('sizes') || '').split(',').map(function (value) { return value.trim(); }).filter(Boolean),
          colors: String(data.get('colors') || '').split(',').map(function (value) { return value.trim(); }).filter(Boolean),
          image: String(data.get('image') || ''),
          description: String(data.get('description') || ''),
          badge: 'New Arrival'
        };
        if (!product.name || !product.sku || !Number.isFinite(product.price) || product.price <= 0 || !Number.isFinite(product.cost) || product.cost < 0 || product.stock < 0 || !product.sizes.length || !product.colors.length) throw new Error('Complete the product details with valid prices, stock, sizes and colors.');
        if (state.products.some(function (item) { return item.sku.toLowerCase() === product.sku.toLowerCase(); })) throw new Error('That SKU is already in use.');
        state.products.unshift(product);
        sync().then(function () { render(); notice('Product added to inventory.'); }).catch(function (error) { notice(error.message, 'error'); });
        formNode.closest('.glc-modal').remove();
      }
      if (kind === 'settings') {
        var settings = {
          whatsappNumber: String(data.get('whatsappNumber') || ''),
          bankDetails: String(data.get('bankDetails') || ''),
          paystackKey: String(data.get('paystackKey') || ''),
          flutterwaveKey: String(data.get('flutterwaveKey') || ''),
          paystackSecret: String(data.get('paystackSecret') || ''),
          flutterwaveSecret: String(data.get('flutterwaveSecret') || ''),
          adminPin: String(data.get('adminPin') || '')
        };
        request('/settings', 'POST', settings, true).then(function (result) {
          state.settings = result;
          config.whatsappNumber = result.whatsappNumber;
          config.bankDetails = result.bankDetails;
          config.paystackKey = result.paystackKey;
          config.flutterwaveKey = result.flutterwaveKey;
          render();
          notice('Store settings saved.');
        }).catch(function (error) { notice(error.message, 'error'); });
      }
    } catch (error) {
      notice(error.message, 'error');
    }
  });

  if (state.token) {
    request('/settings', 'GET', null, true).then(function (settings) { state.settings = settings; }).catch(function () {
      state.token = '';
      sessionStorage.removeItem('glc_erp_token');
    }).finally(load);
  } else {
    load();
  }
}());
