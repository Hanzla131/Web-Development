/**
 * Hanzla Store - Central State Management & Deep Backend API Client
 * Seamlessly interfaces with the Python Flask REST API & SQLite database,
 * with graceful offline fallback for maximum versatility.
 */
class StoreManager {
  constructor() {
    this.API_BASE = ""; // Relative path to communicate with Flask backend
    this.isBackendConnected = false;

    this.STORAGE_KEYS = {
      CART: "hanzla_store_cart_v2",
      WISHLIST: "hanzla_store_wishlist_v2",
      THEME: "hanzla_store_theme_v2",
      COUPON: "hanzla_store_coupon_v2",
      CURRENCY: "hanzla_store_currency_v2",
      COMPARE: "hanzla_store_compare_v2"
    };

    this.FREE_SHIPPING_THRESHOLD = 150.00;
    this.FLAT_SHIPPING_FEE = 15.00;
    this.TAX_RATE = 0.08;

    this.currency = this.loadCurrency();
    this.cart = this.loadCart();
    this.wishlist = this.loadWishlist();
    this.appliedCoupon = this.loadCoupon();
    this.comparisonList = this.loadCompare();

    // Catalog & Pagination state
    this.products = [];
    this.totalItems = 0;
    this.totalPages = 1;
    this.currentPage = 1;
    this.itemsPerPage = 24;
    this.categoriesCount = {};
    this.isLoading = false;

    this.filters = {
      category: "All",
      searchQuery: "",
      maxPrice: 5000,
      inStockOnly: false,
      sortBy: "featured"
    };

    this.listeners = [];
  }

  // --- Persistence Handlers ---
  loadCurrency() {
    return localStorage.getItem(this.STORAGE_KEYS.CURRENCY) || "USD";
  }

  setCurrency(currCode) {
    if (STORE_CURRENCIES[currCode]) {
      this.currency = currCode;
      localStorage.setItem(this.STORAGE_KEYS.CURRENCY, currCode);
      this.notify();
    }
  }

  loadCart() {
    const saved = localStorage.getItem(this.STORAGE_KEYS.CART);
    return saved ? JSON.parse(saved) : [];
  }

  saveCart() {
    localStorage.setItem(this.STORAGE_KEYS.CART, JSON.stringify(this.cart));
    this.notify();
  }

  loadWishlist() {
    const saved = localStorage.getItem(this.STORAGE_KEYS.WISHLIST);
    return saved ? JSON.parse(saved) : [];
  }

  saveWishlist() {
    localStorage.setItem(this.STORAGE_KEYS.WISHLIST, JSON.stringify(this.wishlist));
    this.notify();
  }

  loadCoupon() {
    const saved = localStorage.getItem(this.STORAGE_KEYS.COUPON);
    return saved ? JSON.parse(saved) : null;
  }

  saveCoupon(coupon) {
    this.appliedCoupon = coupon;
    if (coupon) {
      localStorage.setItem(this.STORAGE_KEYS.COUPON, JSON.stringify(coupon));
    } else {
      localStorage.removeItem(this.STORAGE_KEYS.COUPON);
    }
    this.notify();
  }

  loadCompare() {
    const saved = localStorage.getItem(this.STORAGE_KEYS.COMPARE);
    return saved ? JSON.parse(saved) : [];
  }

  saveCompare() {
    localStorage.setItem(this.STORAGE_KEYS.COMPARE, JSON.stringify(this.comparisonList));
    this.notify();
  }

  // --- Subscriptions ---
  subscribe(callback) {
    this.listeners.push(callback);
  }

  notify() {
    this.listeners.forEach(cb => cb(this));
  }

  // ===========================================================================
  // Backend REST API Integration
  // ===========================================================================

  async fetchProducts() {
    this.isLoading = true;
    this.notify();

    const params = new URLSearchParams({
      page: this.currentPage,
      limit: this.itemsPerPage,
      category: this.filters.category,
      search: this.filters.searchQuery,
      max_price: this.filters.maxPrice,
      in_stock: this.filters.inStockOnly ? "true" : "false",
      sort: this.filters.sortBy
    });

    try {
      const response = await fetch(`${this.API_BASE}/api/products?${params.toString()}`);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();

      this.isBackendConnected = true;
      this.products = data.items || [];
      this.totalItems = data.totalItems || 0;
      this.totalPages = data.totalPages || 1;
      this.categoriesCount = data.categories || {};
    } catch (err) {
      console.warn("Backend API not reachable, using client-side engine:", err.message);
      this.isBackendConnected = false;
      this.fallbackClientProducts();
    } finally {
      this.isLoading = false;
      this.notify();
    }
  }

  fallbackClientProducts() {
    // Graceful offline fallback
    if (!this._localCatalog) {
      this._localCatalog = generate1000Products();
    }

    let filtered = this._localCatalog.filter(item => {
      if (this.filters.category !== "All" && item.category !== this.filters.category) return false;
      if (item.price > this.filters.maxPrice) return false;
      if (this.filters.inStockOnly && item.stock <= 0) return false;
      if (this.filters.searchQuery) {
        const q = this.filters.searchQuery.toLowerCase();
        if (!item.name.toLowerCase().includes(q) && !item.category.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    this.totalItems = filtered.length;
    this.totalPages = Math.max(1, Math.ceil(filtered.length / this.itemsPerPage));
    const offset = (this.currentPage - 1) * this.itemsPerPage;
    this.products = filtered.slice(offset, offset + this.itemsPerPage);

    const counts = { "All": this._localCatalog.length };
    this._localCatalog.forEach(p => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    this.categoriesCount = counts;
  }

  async fetchProductDetail(productId) {
    try {
      const res = await fetch(`${this.API_BASE}/api/products/${productId}`);
      if (res.ok) {
        const data = await res.json();
        return data.product;
      }
    } catch (e) {
      console.warn("Could not fetch detail from backend:", e);
    }
    // Fallback
    const local = this.products.find(p => p.id === productId);
    if (local) return local;
    if (this._localCatalog) return this._localCatalog.find(p => p.id === productId);
    return null;
  }

  async applyCouponCode(code) {
    const upper = (code || "").trim().toUpperCase();
    if (!upper) return { success: false, message: "Please enter a promo code" };

    try {
      const res = await fetch(`${this.API_BASE}/api/coupons/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: upper })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        this.saveCoupon({
          code: data.code,
          discountPercent: data.discountPercent,
          description: data.description
        });
        return { success: true, message: `Promo code applied! Enjoy ${data.discountPercent}% off.` };
      }
    } catch (e) {
      console.warn("Coupon API error, falling back:", e);
    }

    // Client fallback
    if (STORE_COUPONS[upper]) {
      const c = STORE_COUPONS[upper];
      this.saveCoupon({ code: upper, discountPercent: c.discountPercent, description: c.description });
      return { success: true, message: `Promo code applied! Enjoy ${c.discountPercent}% off.` };
    }

    return { success: false, message: "Invalid promo code. Try HANZLA25, SAVE20 or spin the wheel!" };
  }

  removeCoupon() {
    this.saveCoupon(null);
  }

  async createOrder(customerDetails) {
    if (this.cart.length === 0) return { success: false, message: "Cart is empty" };

    const totals = this.getCartTotals();
    const payload = {
      customerName: customerDetails.name,
      customerEmail: customerDetails.email,
      address: customerDetails.address,
      city: customerDetails.city,
      postalCode: customerDetails.postalCode,
      paymentMethod: customerDetails.paymentMethod,
      subtotal: totals.subtotal,
      discount: totals.discountAmount,
      shipping: totals.shipping,
      tax: totals.tax,
      total: totals.finalTotal,
      currency: this.currency,
      items: this.cart
    };

    try {
      const res = await fetch(`${this.API_BASE}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        this.clearCart();
        this.removeCoupon();
        // Return full order receipt object
        return {
          success: true,
          order: {
            id: data.orderId,
            date: new Date().toLocaleString(),
            ...payload
          }
        };
      } else {
        return { success: false, message: data.error || "Order failed" };
      }
    } catch (err) {
      console.warn("Backend order creation error, falling back to local:", err);
      // Offline fallback
      const orderId = `HNZ-${Math.floor(10000 + Math.random() * 90000)}`;
      const order = { id: orderId, date: new Date().toLocaleString(), ...payload };
      this.clearCart();
      this.removeCoupon();
      return { success: true, order: order };
    }
  }

  async findOrder(orderId) {
    try {
      const res = await fetch(`${this.API_BASE}/api/orders/${encodeURIComponent(orderId.trim())}`);
      if (res.ok) {
        const data = await res.json();
        return data.order;
      }
    } catch (e) {
      console.warn("Order lookup failed:", e);
    }
    return null;
  }

  async submitReview(productId, reviewData) {
    try {
      const res = await fetch(`${this.API_BASE}/api/products/${productId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reviewData)
      });
      if (res.ok) return true;
    } catch (e) {
      console.warn("Review submission error:", e);
    }
    return false;
  }

  async fetchAdminOrders() {
    try {
      const res = await fetch(`${this.API_BASE}/api/orders`);
      if (res.ok) {
        const data = await res.json();
        return data.orders || [];
      }
    } catch (e) {
      console.warn("Admin orders fetch failed:", e);
    }
    return [];
  }

  async updateOrderStatus(orderId, newStatus) {
    try {
      const res = await fetch(`${this.API_BASE}/api/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });
      return res.ok;
    } catch (e) {
      console.warn("Update status failed:", e);
      return false;
    }
  }

  async addProduct(productData) {
    try {
      const res = await fetch(`${this.API_BASE}/api/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(productData)
      });
      if (res.ok) {
        await this.fetchProducts();
        return true;
      }
    } catch (e) {
      console.warn("Add product failed:", e);
    }
    return false;
  }

  async deleteProduct(productId) {
    try {
      const res = await fetch(`${this.API_BASE}/api/products/${productId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        await this.fetchProducts();
        return true;
      }
    } catch (e) {
      console.warn("Delete product failed:", e);
    }
    return false;
  }

  async fetchStats() {
    try {
      const res = await fetch(`${this.API_BASE}/api/stats`);
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.warn("Stats fetch failed:", e);
    }
    return { totalRevenue: 0, totalOrders: 0, totalProducts: 1020, lowStock: 40 };
  }

  // ===========================================================================
  // Cart & Comparison Tools
  // ===========================================================================

  addToCart(productId, quantity = 1) {
    const product = this.products.find(p => p.id === productId);
    if (!product) return { success: false, message: "Product not found" };
    if (product.stock < 1) return { success: false, message: "Item is out of stock!" };

    const existing = this.cart.find(item => item.productId === productId);
    const currentQty = existing ? existing.quantity : 0;
    const newQty = currentQty + quantity;

    if (newQty > product.stock) {
      return { success: false, message: `Only ${product.stock} units available in stock.` };
    }

    if (existing) {
      existing.quantity = newQty;
    } else {
      this.cart.push({
        productId: product.id,
        name: product.name,
        price: product.price,
        image: product.image,
        category: product.category,
        quantity: quantity
      });
    }

    this.saveCart();
    return { success: true, message: `Added ${quantity}x "${product.name}" to cart!` };
  }

  updateCartQuantity(productId, quantity) {
    const item = this.cart.find(i => i.productId === productId);
    if (!item) return;

    if (quantity <= 0) {
      this.removeFromCart(productId);
      return;
    }

    item.quantity = quantity;
    this.saveCart();
    return { success: true };
  }

  removeFromCart(productId) {
    this.cart = this.cart.filter(item => item.productId !== productId);
    this.saveCart();
  }

  clearCart() {
    this.cart = [];
    this.saveCart();
  }

  getCartCount() {
    return this.cart.reduce((total, item) => total + item.quantity, 0);
  }

  getCartTotals() {
    const subtotal = this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    let discountAmount = 0;
    if (this.appliedCoupon) {
      discountAmount = (subtotal * this.appliedCoupon.discountPercent) / 100;
    }

    const discountedSubtotal = Math.max(0, subtotal - discountAmount);
    const shipping = (subtotal === 0 || discountedSubtotal >= this.FREE_SHIPPING_THRESHOLD) ? 0 : this.FLAT_SHIPPING_FEE;
    const remainingForFreeShipping = Math.max(0, this.FREE_SHIPPING_THRESHOLD - discountedSubtotal);
    const freeShippingProgress = Math.min(100, (discountedSubtotal / this.FREE_SHIPPING_THRESHOLD) * 100);
    const tax = discountedSubtotal * this.TAX_RATE;
    const finalTotal = discountedSubtotal + shipping + tax;

    return {
      subtotal,
      discountAmount,
      shipping,
      remainingForFreeShipping,
      freeShippingProgress,
      tax,
      finalTotal
    };
  }

  toggleWishlist(productId) {
    const index = this.wishlist.indexOf(productId);
    let added = false;
    if (index > -1) {
      this.wishlist.splice(index, 1);
      added = false;
    } else {
      this.wishlist.push(productId);
      added = true;
    }
    this.saveWishlist();
    return added;
  }

  isInWishlist(productId) {
    return this.wishlist.includes(productId);
  }

  toggleCompare(productId) {
    const idx = this.comparisonList.indexOf(productId);
    if (idx > -1) {
      this.comparisonList.splice(idx, 1);
      this.saveCompare();
      return { added: false, message: "Removed from Comparison" };
    } else {
      if (this.comparisonList.length >= 4) {
        return { added: false, message: "You can compare up to 4 items at once!" };
      }
      this.comparisonList.push(productId);
      this.saveCompare();
      return { added: true, message: "Added to Side-by-Side Comparison ⚖️" };
    }
  }

  isInCompare(productId) {
    return this.comparisonList.includes(productId);
  }

  clearCompare() {
    this.comparisonList = [];
    this.saveCompare();
  }

  setPage(page) {
    this.currentPage = page;
    this.fetchProducts();
  }

  setItemsPerPage(num) {
    this.itemsPerPage = parseInt(num) || 24;
    this.currentPage = 1;
    this.fetchProducts();
  }

  formatPrice(amountInUSD) {
    const curr = STORE_CURRENCIES[this.currency] || STORE_CURRENCIES["USD"];
    const converted = amountInUSD * curr.rate;

    if (this.currency === "PKR") {
      return `Rs ${Math.round(converted).toLocaleString("en-PK")}`;
    } else if (this.currency === "AED") {
      return `AED ${converted.toFixed(2)}`;
    }

    return new Intl.NumberFormat(curr.format, {
      style: "currency",
      currency: this.currency
    }).format(converted);
  }
}

// Global Store Instance
const store = new StoreManager();
