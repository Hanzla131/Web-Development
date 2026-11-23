/**
 * Hanzla Store - UI & Interactive Experience Layer
 * Fully integrated with Python Flask REST APIs & SQLite database.
 * Handles live server-side search, 1,020+ pagination, quick view with DB reviews,
 * real-time order tracking, and spin-the-wheel jackpot.
 */

// Toast Notifications Helper
function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;

  const iconMap = {
    success: "✓",
    warning: "⚠️",
    danger: "✕",
    info: "ℹ"
  };

  toast.innerHTML = `
    <span style="font-weight: 800; font-size: 1.1rem;">${iconMap[type] || "•"}</span>
    <span style="font-size: 0.9rem; font-weight: 500;">${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(100%)";
    setTimeout(() => toast.remove(), 250);
  }, 3200);
}

const UI = {
  activeViewMode: "grid",
  wheelSpinning: false,
  searchDebounceTimer: null,

  async init() {
    this.initTheme();
    this.initCurrency();
    this.bindEvents();

    // Initial products load from Flask Backend
    await store.fetchProducts();
    this.renderCategories();
    this.renderProducts();
    this.updateCartUI();
    this.updateWishlistBadge();
    this.updateCompareBadge();

    // Re-render when store updates
    store.subscribe(() => {
      this.renderCategories();
      this.renderProducts();
      this.updateCartUI();
      this.updateWishlistBadge();
      this.updateCompareBadge();
    });
  },

  // --- Theme Controller ---
  initTheme() {
    const savedTheme = localStorage.getItem("hanzla_store_theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
    const themeToggleBtn = document.getElementById("themeToggleBtn");
    if (themeToggleBtn) {
      themeToggleBtn.innerHTML = savedTheme === "dark" ? "☀️" : "🌙";
    }
  },

  toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("hanzla_store_theme", next);
    const themeToggleBtn = document.getElementById("themeToggleBtn");
    if (themeToggleBtn) {
      themeToggleBtn.innerHTML = next === "dark" ? "☀️" : "🌙";
    }
    showToast(`Switched to ${next} mode`, "info");
  },

  // --- Multi-Currency Selector ---
  initCurrency() {
    const selector = document.getElementById("currencySelector");
    if (selector) {
      selector.value = store.currency;
      selector.addEventListener("change", (e) => {
        store.setCurrency(e.target.value);
        showToast(`Currency set to ${e.target.value}`, "info");
      });
    }
  },

  // --- Event Bindings ---
  bindEvents() {
    // Theme toggle
    document.getElementById("themeToggleBtn")?.addEventListener("click", () => this.toggleTheme());

    // Cart Drawer Open/Close
    document.getElementById("cartToggleBtn")?.addEventListener("click", () => this.openCartDrawer());
    document.getElementById("cartCloseBtn")?.addEventListener("click", () => this.closeCartDrawer());
    document.getElementById("cartDrawerOverlay")?.addEventListener("click", (e) => {
      if (e.target === document.getElementById("cartDrawerOverlay")) {
        this.closeCartDrawer();
        this.closeWishlistDrawer();
      }
    });

    // Wishlist Drawer Open/Close
    document.getElementById("wishlistToggleBtn")?.addEventListener("click", () => this.openWishlistDrawer());
    document.getElementById("wishlistCloseBtn")?.addEventListener("click", () => this.closeWishlistDrawer());

    // Compare Modal Open/Close
    document.getElementById("compareToggleBtn")?.addEventListener("click", () => this.openCompareModal());
    document.getElementById("compareModalCloseBtn")?.addEventListener("click", () => {
      document.getElementById("compareDialog")?.close();
    });

    // Order Tracking Modal Open/Close
    document.getElementById("trackOrderNavBtn")?.addEventListener("click", () => this.openTrackerModal());
    document.getElementById("trackerModalCloseBtn")?.addEventListener("click", () => {
      document.getElementById("trackerDialog")?.close();
    });

    document.getElementById("orderLookupForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("trackOrderIdInput")?.value;
      this.lookupOrder(id);
    });

    // Spin-to-Win Modal Open/Close
    document.getElementById("floatingSpinBtn")?.addEventListener("click", () => this.openSpinModal());
    document.getElementById("spinModalCloseBtn")?.addEventListener("click", () => {
      document.getElementById("spinWheelDialog")?.close();
    });
    document.getElementById("spinActionBtn")?.addEventListener("click", () => this.spinWheel());

    // Search Input with Debounce & Keyboard Shortcut '/'
    const searchInput = document.getElementById("searchInput");
    const searchClear = document.getElementById("searchClear");

    searchInput?.addEventListener("input", (e) => {
      clearTimeout(this.searchDebounceTimer);
      const val = e.target.value.trim();
      if (searchClear) searchClear.classList.toggle("active", val.length > 0);

      this.searchDebounceTimer = setTimeout(() => {
        store.filters.searchQuery = val;
        store.currentPage = 1;
        store.fetchProducts();
      }, 300);
    });

    searchClear?.addEventListener("click", () => {
      if (searchInput) {
        searchInput.value = "";
        searchInput.focus();
      }
      searchClear.classList.remove("active");
      store.filters.searchQuery = "";
      store.currentPage = 1;
      store.fetchProducts();
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "/" && document.activeElement !== searchInput) {
        e.preventDefault();
        searchInput?.focus();
      } else if (e.key === "Escape") {
        this.closeCartDrawer();
        this.closeWishlistDrawer();
        document.querySelectorAll("dialog[open]").forEach(d => d.close());
      }
    });

    // Price Filter Slider with Debounce
    const priceRangeInput = document.getElementById("priceRangeInput");
    const currentPriceDisplay = document.getElementById("currentPriceDisplay");
    priceRangeInput?.addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      if (currentPriceDisplay) currentPriceDisplay.textContent = store.formatPrice(val);
      clearTimeout(this.searchDebounceTimer);
      this.searchDebounceTimer = setTimeout(() => {
        store.filters.maxPrice = val;
        store.currentPage = 1;
        store.fetchProducts();
      }, 250);
    });

    // In-Stock Only
    document.getElementById("inStockOnlyCheckbox")?.addEventListener("change", (e) => {
      store.filters.inStockOnly = e.target.checked;
      store.currentPage = 1;
      store.fetchProducts();
    });

    // Reset Filters Button
    document.getElementById("resetFiltersBtn")?.addEventListener("click", () => {
      store.filters = {
        category: "All",
        searchQuery: "",
        maxPrice: 5000,
        inStockOnly: false,
        sortBy: "featured"
      };
      store.currentPage = 1;
      if (searchInput) searchInput.value = "";
      if (searchClear) searchClear.classList.remove("active");
      if (priceRangeInput) priceRangeInput.value = 5000;
      if (currentPriceDisplay) currentPriceDisplay.textContent = store.formatPrice(5000);
      const inStock = document.getElementById("inStockOnlyCheckbox");
      if (inStock) inStock.checked = false;
      const sortSelect = document.getElementById("sortSelect");
      if (sortSelect) sortSelect.value = "featured";

      store.fetchProducts();
      showToast("Filters reset", "info");
    });

    // Sort Dropdown
    document.getElementById("sortSelect")?.addEventListener("change", (e) => {
      store.filters.sortBy = e.target.value;
      store.currentPage = 1;
      store.fetchProducts();
    });

    // Items Per Page Select
    document.getElementById("itemsPerPageSelect")?.addEventListener("change", (e) => {
      store.setItemsPerPage(e.target.value);
    });

    // View Mode Switcher
    document.getElementById("viewGridBtn")?.addEventListener("click", () => this.setViewMode("grid"));
    document.getElementById("viewListBtn")?.addEventListener("click", () => this.setViewMode("list"));

    // Coupon Code Apply Button
    document.getElementById("applyPromoBtn")?.addEventListener("click", async () => {
      const input = document.getElementById("promoCodeInput");
      if (!input) return;
      const res = await store.applyCouponCode(input.value);
      showToast(res.message, res.success ? "success" : "warning");
      if (res.success) input.value = "";
    });

    // Quick View Modal Close
    document.getElementById("qvModalCloseBtn")?.addEventListener("click", () => {
      document.getElementById("quickViewDialog")?.close();
    });
  },

  setViewMode(mode) {
    this.activeViewMode = mode;
    const gridEl = document.getElementById("productsGrid");
    const gridBtn = document.getElementById("viewGridBtn");
    const listBtn = document.getElementById("viewListBtn");

    if (mode === "list") {
      gridEl?.classList.add("list-view");
      gridBtn?.classList.remove("active");
      listBtn?.classList.add("active");
    } else {
      gridEl?.classList.remove("list-view");
      gridBtn?.classList.add("active");
      listBtn?.classList.remove("active");
    }
  },

  // --- Category Filter Pills ---
  renderCategories() {
    const container = document.getElementById("categoryList");
    if (!container) return;

    const counts = store.categoriesCount || {};
    const defaultCategories = ["All", "Luxury Watches", "Smart Watches", "Electronics", "Audio", "Gaming", "Accessories"];

    container.innerHTML = defaultCategories.map(catName => {
      const count = counts[catName] !== undefined ? counts[catName] : (catName === "All" ? store.totalItems : 170);
      return `
        <button class="category-item ${store.filters.category === catName ? 'active' : ''}" 
                onclick="UI.selectCategory('${catName}')">
          <span>${catName}</span>
          <span class="category-count">${count}</span>
        </button>
      `;
    }).join("");
  },

  selectCategory(category) {
    store.filters.category = category;
    store.currentPage = 1;
    store.fetchProducts();
    const target = document.getElementById("storeCatalog");
    if (target) target.scrollIntoView({ behavior: "smooth" });
  },

  // --- Product Grid & Pagination Rendering ---
  renderProducts() {
    const container = document.getElementById("productsGrid");
    const countSummary = document.getElementById("productCountSummary");
    const paginationContainer = document.getElementById("paginationContainer");
    if (!container) return;

    if (store.isLoading) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 4rem 1rem;">
          <div style="display: inline-block; width: 40px; height: 40px; border: 4px solid var(--border); border-top-color: var(--primary); border-radius: 50%; animation: spinLoader 0.8s linear infinite;"></div>
          <p style="color: var(--text-secondary); margin-top: 1rem; font-weight: 600;">Fetching live catalog from Hanzla Store database...</p>
        </div>
      `;
      return;
    }

    const { totalItems, totalPages, products } = store;

    if (countSummary) {
      const startItem = totalItems > 0 ? (store.currentPage - 1) * store.itemsPerPage + 1 : 0;
      const endItem = Math.min(totalItems, store.currentPage * store.itemsPerPage);
      countSummary.innerHTML = `Showing <strong>${startItem}–${endItem}</strong> of <strong>${totalItems}</strong> items (Live Database: <strong>1,020+ items</strong>)`;
    }

    if (products.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🔍</div>
          <h3>No products match your criteria</h3>
          <p>Try clearing filters or searching with a different keyword.</p>
          <button class="btn-primary" onclick="document.getElementById('resetFiltersBtn').click()">
            Reset All Filters
          </button>
        </div>
      `;
      if (paginationContainer) paginationContainer.innerHTML = "";
      return;
    }

    container.innerHTML = products.map(product => {
      const isWishlisted = store.isInWishlist(product.id);
      const isCompared = store.isInCompare(product.id);
      const isOutOfStock = product.stock <= 0;

      return `
        <div class="product-card" data-product-id="${product.id}">
          <div class="product-image-container" onclick="UI.openQuickView(${product.id})">
            <img src="${product.image}" alt="${product.name}" class="product-card-img" loading="lazy" />
            ${product.badge ? `<span class="product-badge badge-${product.badge}">${product.badge}</span>` : ""}
            
            <div class="card-action-icons">
              <button class="btn-wishlist ${isWishlisted ? 'active' : ''}" 
                      title="${isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}"
                      onclick="event.stopPropagation(); UI.toggleWishlist(${product.id})">
                ${isWishlisted ? '♥' : '♡'}
              </button>
              <button class="btn-compare-card ${isCompared ? 'active' : ''}" 
                      title="${isCompared ? 'Remove from Compare' : 'Add to Compare'}"
                      onclick="event.stopPropagation(); UI.toggleCompare(${product.id})">
                ⚖️
              </button>
            </div>

            <button class="btn-quick-view" onclick="event.stopPropagation(); UI.openQuickView(${product.id})">
              👁 Quick View
            </button>
          </div>

          <div class="product-info">
            <div class="product-category-tag">${product.category}</div>
            <h3 class="product-title" onclick="UI.openQuickView(${product.id})">${product.name}</h3>
            
            <div class="product-rating">
              <span class="stars">${"★".repeat(Math.round(product.rating))}${"☆".repeat(5 - Math.round(product.rating))}</span>
              <span class="rating-count">(${product.reviews_count || product.reviewsCount || 10})</span>
            </div>

            <p class="product-description-short">${product.description}</p>

            <div class="product-bottom-row">
              <div class="price-wrapper">
                <span class="current-price">${store.formatPrice(product.price)}</span>
                ${product.original_price > product.price || product.originalPrice > product.price ? `
                  <span class="original-price">${store.formatPrice(product.original_price || product.originalPrice)}</span>
                ` : ""}
              </div>

              <button class="btn-add-cart" 
                      ${isOutOfStock ? "disabled" : ""}
                      onclick="UI.addToCart(${product.id})">
                ${isOutOfStock ? "Sold Out" : "🛒 Add"}
              </button>
            </div>
          </div>
        </div>
      `;
    }).join("");

    this.renderPagination(totalPages);
  },

  renderPagination(totalPages) {
    const container = document.getElementById("paginationContainer");
    if (!container) return;

    if (totalPages <= 1) {
      container.innerHTML = "";
      return;
    }

    const current = store.currentPage;
    let pagesHtml = `
      <button class="page-btn" ${current === 1 ? 'disabled' : ''} onclick="UI.goToPage(${current - 1})">
        ← Previous
      </button>
    `;

    const maxVisible = 7;
    let startPage = Math.max(1, current - 3);
    let endPage = Math.min(totalPages, startPage + maxVisible - 1);

    if (endPage - startPage < maxVisible - 1) {
      startPage = Math.max(1, endPage - maxVisible + 1);
    }

    if (startPage > 1) {
      pagesHtml += `<button class="page-btn" onclick="UI.goToPage(1)">1</button>`;
      if (startPage > 2) pagesHtml += `<span class="page-ellipsis">...</span>`;
    }

    for (let p = startPage; p <= endPage; p++) {
      pagesHtml += `
        <button class="page-btn ${p === current ? 'active' : ''}" onclick="UI.goToPage(${p})">
          ${p}
        </button>
      `;
    }

    if (endPage < totalPages) {
      if (endPage < totalPages - 1) pagesHtml += `<span class="page-ellipsis">...</span>`;
      pagesHtml += `<button class="page-btn" onclick="UI.goToPage(${totalPages})">${totalPages}</button>`;
    }

    pagesHtml += `
      <button class="page-btn" ${current === totalPages ? 'disabled' : ''} onclick="UI.goToPage(${current + 1})">
        Next →
      </button>
    `;

    container.innerHTML = pagesHtml;
  },

  goToPage(pageNum) {
    store.setPage(pageNum);
    const catalog = document.getElementById("storeCatalog");
    if (catalog) catalog.scrollIntoView({ behavior: "smooth" });
  },

  // --- Cart Drawer UI ---
  openCartDrawer() {
    document.getElementById("cartDrawerOverlay")?.classList.add("open");
    document.getElementById("cartDrawer")?.classList.add("open");
  },

  closeCartDrawer() {
    document.getElementById("cartDrawerOverlay")?.classList.remove("open");
    document.getElementById("cartDrawer")?.classList.remove("open");
  },

  addToCart(productId, qty = 1) {
    const res = store.addToCart(productId, qty);
    showToast(res.message, res.success ? "success" : "warning");
    
    const badge = document.getElementById("cartCountBadge");
    if (badge) {
      badge.classList.remove("bounce");
      void badge.offsetWidth;
      badge.classList.add("bounce");
    }

    if (res.success) {
      this.openCartDrawer();
    }
  },

  updateCartUI() {
    const countBadge = document.getElementById("cartCountBadge");
    const cartItemsList = document.getElementById("cartItemsList");
    const emptyState = document.getElementById("cartEmptyState");
    const drawerFooter = document.getElementById("cartDrawerFooter");
    const freeShippingBox = document.getElementById("freeShippingBox");

    const totalCount = store.getCartCount();
    if (countBadge) {
      countBadge.textContent = totalCount;
      countBadge.style.display = totalCount > 0 ? "flex" : "none";
    }

    if (totalCount === 0) {
      if (cartItemsList) cartItemsList.innerHTML = "";
      if (emptyState) emptyState.style.display = "block";
      if (drawerFooter) drawerFooter.style.display = "none";
      if (freeShippingBox) freeShippingBox.style.display = "none";
      return;
    }

    if (emptyState) emptyState.style.display = "none";
    if (drawerFooter) drawerFooter.style.display = "block";
    if (freeShippingBox) freeShippingBox.style.display = "block";

    // Free Shipping Progress
    const totals = store.getCartTotals();
    const freeShippingText = document.getElementById("freeShippingText");
    const freeShippingFill = document.getElementById("freeShippingFill");

    if (freeShippingText && freeShippingFill) {
      if (totals.remainingForFreeShipping <= 0) {
        freeShippingText.innerHTML = `<span>🎉 You unlocked <strong>FREE Insured Shipping!</strong></span>`;
        freeShippingFill.style.width = "100%";
      } else {
        freeShippingText.innerHTML = `
          <span>Add <strong>${store.formatPrice(totals.remainingForFreeShipping)}</strong> more for FREE Shipping</span>
          <span>${Math.round(totals.freeShippingProgress)}%</span>
        `;
        freeShippingFill.style.width = `${totals.freeShippingProgress}%`;
      }
    }

    // Cart Items
    if (cartItemsList) {
      cartItemsList.innerHTML = store.cart.map(item => `
        <div class="cart-item">
          <img src="${item.image}" alt="${item.name}" class="cart-item-thumb" />
          <div class="cart-item-details">
            <h4>${item.name}</h4>
            <div class="cart-item-price">${store.formatPrice(item.price)}</div>
            <div class="qty-stepper">
              <button class="qty-btn" onclick="UI.updateCartQty(${item.productId}, ${item.quantity - 1})">−</button>
              <span class="qty-value">${item.quantity}</span>
              <button class="qty-btn" onclick="UI.updateCartQty(${item.productId}, ${item.quantity + 1})">+</button>
            </div>
          </div>
          <button class="cart-item-remove" title="Remove item" onclick="UI.removeFromCart(${item.productId})">
            🗑
          </button>
        </div>
      `).join("");
    }

    // Coupon Area
    const activeCouponArea = document.getElementById("activeCouponArea");
    if (activeCouponArea) {
      if (store.appliedCoupon) {
        activeCouponArea.innerHTML = `
          <div class="active-coupon-badge">
            <span>🏷 Code: <strong>${store.appliedCoupon.code}</strong> (-${store.appliedCoupon.discountPercent}%)</span>
            <button class="remove-coupon-btn" onclick="UI.removeCoupon()">Remove</button>
          </div>
        `;
      } else {
        activeCouponArea.innerHTML = "";
      }
    }

    // Price Breakdown
    const subtotalEl = document.getElementById("cartSubtotal");
    const discountEl = document.getElementById("cartDiscount");
    const discountRow = document.getElementById("cartDiscountRow");
    const shippingEl = document.getElementById("cartShipping");
    const taxEl = document.getElementById("cartTax");
    const totalEl = document.getElementById("cartTotal");

    if (subtotalEl) subtotalEl.textContent = store.formatPrice(totals.subtotal);
    if (discountRow) {
      discountRow.style.display = totals.discountAmount > 0 ? "flex" : "none";
      if (discountEl) discountEl.textContent = `-${store.formatPrice(totals.discountAmount)}`;
    }
    if (shippingEl) shippingEl.textContent = totals.shipping === 0 ? "FREE" : store.formatPrice(totals.shipping);
    if (taxEl) taxEl.textContent = store.formatPrice(totals.tax);
    if (totalEl) totalEl.textContent = store.formatPrice(totals.finalTotal);
  },

  updateCartQty(productId, qty) {
    const res = store.updateCartQuantity(productId, qty);
    if (res && !res.success) showToast(res.message, "warning");
  },

  removeFromCart(productId) {
    store.removeFromCart(productId);
    showToast("Item removed from cart", "info");
  },

  removeCoupon() {
    store.removeCoupon();
    showToast("Coupon removed", "info");
  },

  // --- Wishlist Operations ---
  openWishlistDrawer() {
    this.renderWishlistItems();
    document.getElementById("wishlistDrawerOverlay")?.classList.add("open");
    document.getElementById("wishlistDrawer")?.classList.add("open");
  },

  closeWishlistDrawer() {
    document.getElementById("wishlistDrawerOverlay")?.classList.remove("open");
    document.getElementById("wishlistDrawer")?.classList.remove("open");
  },

  toggleWishlist(productId) {
    const added = store.toggleWishlist(productId);
    showToast(
      added ? "Added to Wishlist ❤️" : "Removed from Wishlist", 
      added ? "success" : "info"
    );
  },

  updateWishlistBadge() {
    const badge = document.getElementById("wishlistCountBadge");
    if (badge) {
      badge.textContent = store.wishlist.length;
      badge.style.display = store.wishlist.length > 0 ? "flex" : "none";
    }
  },

  renderWishlistItems() {
    const container = document.getElementById("wishlistItemsList");
    const emptyState = document.getElementById("wishlistEmptyState");
    if (!container) return;

    const wishlistProducts = store.products.filter(p => store.isInWishlist(p.id));

    if (wishlistProducts.length === 0) {
      container.innerHTML = "";
      if (emptyState) emptyState.style.display = "block";
      return;
    }

    if (emptyState) emptyState.style.display = "none";
    container.innerHTML = wishlistProducts.map(p => `
      <div class="cart-item">
        <img src="${p.image}" alt="${p.name}" class="cart-item-thumb" />
        <div class="cart-item-details">
          <h4>${p.name}</h4>
          <div class="cart-item-price">${store.formatPrice(p.price)}</div>
          <button class="btn-primary" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; margin-top: 0.3rem;"
                  onclick="UI.addToCart(${p.id}); UI.toggleWishlist(${p.id});">
            Move to Cart
          </button>
        </div>
        <button class="cart-item-remove" onclick="UI.toggleWishlist(${p.id}); UI.renderWishlistItems();">
          ✕
        </button>
      </div>
    `).join("");
  },

  // --- Comparison Tool ---
  toggleCompare(productId) {
    const res = store.toggleCompare(productId);
    showToast(res.message, res.added ? "success" : "info");
    this.updateCompareBadge();
  },

  updateCompareBadge() {
    const badge = document.getElementById("compareCountBadge");
    if (badge) {
      badge.textContent = store.comparisonList.length;
      badge.style.display = store.comparisonList.length > 0 ? "flex" : "none";
    }
  },

  openCompareModal() {
    const dialog = document.getElementById("compareDialog");
    const container = document.getElementById("compareContent");
    if (!dialog || !container) return;

    if (store.comparisonList.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="border: none;">
          <div class="empty-state-icon">⚖️</div>
          <h3>No items to compare yet</h3>
          <p>Click the ⚖️ icon on any product cards to compare specifications side-by-side.</p>
        </div>
      `;
      dialog.showModal();
      return;
    }

    const items = store.products.filter(p => store.isInCompare(p.id));

    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
        <h3 style="font-size: 1.3rem; font-weight: 800;">⚖️ Side-by-Side Product Comparison (${items.length}/4)</h3>
        <button class="btn-secondary" style="font-size: 0.8rem; padding: 0.4rem 0.8rem;" onclick="store.clearCompare(); UI.openCompareModal();">
          Clear All
        </button>
      </div>

      <div style="overflow-x: auto;">
        <table class="compare-matrix-table">
          <thead>
            <tr>
              <th>Feature</th>
              ${items.map(p => `
                <th style="min-width: 200px;">
                  <img src="${p.image}" style="width: 100px; height: 100px; border-radius: var(--radius-md); object-fit: cover; margin: 0 auto 0.5rem;" />
                  <div style="font-weight: 700;">${p.name}</div>
                  <div style="color: var(--primary); font-size: 1.1rem; font-weight: 800; margin: 0.3rem 0;">${store.formatPrice(p.price)}</div>
                  <button class="btn-primary" style="padding: 0.3rem 0.75rem; font-size: 0.75rem;" onclick="UI.addToCart(${p.id})">
                    Add to Cart
                  </button>
                </th>
              `).join("")}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Category</td>
              ${items.map(p => `<td><span class="product-category-tag">${p.category}</span></td>`).join("")}
            </tr>
            <tr>
              <td>Rating</td>
              ${items.map(p => `<td>★ ${p.rating}</td>`).join("")}
            </tr>
            <tr>
              <td>Stock Status</td>
              ${items.map(p => `<td>${p.stock > 0 ? `In Stock (${p.stock})` : 'Out of Stock'}</td>`).join("")}
            </tr>
            <tr>
              <td>Highlights</td>
              ${items.map(p => `
                <td style="text-align: left; font-size: 0.8rem;">
                  <ul style="padding-left: 1rem; line-height: 1.4;">
                    ${(p.features || []).map(f => `<li>${f}</li>`).join("")}
                  </ul>
                </td>
              `).join("")}
            </tr>
            <tr>
              <td>Action</td>
              ${items.map(p => `
                <td>
                  <button class="btn-secondary" style="font-size: 0.75rem; padding: 0.3rem 0.6rem; color: var(--danger);" 
                          onclick="store.toggleCompare(${p.id}); UI.openCompareModal();">
                    Remove
                  </button>
                </td>
              `).join("")}
            </tr>
          </tbody>
        </table>
      </div>
    `;

    dialog.showModal();
  },

  // --- Live Order Tracking (Queries SQLite Database) ---
  openTrackerModal() {
    document.getElementById("trackerDialog")?.showModal();
  },

  async lookupOrder(orderId) {
    const resultBox = document.getElementById("trackerResultBox");
    if (!resultBox) return;

    resultBox.innerHTML = `
      <div style="padding: 2rem; text-align: center; color: var(--text-secondary);">
        🔍 Querying live database for order #${orderId}...
      </div>
    `;

    const order = await store.findOrder(orderId);

    if (!order) {
      resultBox.innerHTML = `
        <div style="background: var(--danger-light); color: var(--danger); padding: 1.5rem; border-radius: var(--radius-md); margin-top: 1.5rem;">
          <strong>Order Not Found:</strong> Could not find order "${orderId}" in the database. Please verify your order number (e.g. <strong>HNZ-83921</strong>).
        </div>
      `;
      return;
    }

    const steps = ["Processing", "Packed", "In Transit", "Out for Delivery", "Delivered"];
    let activeIndex = steps.indexOf(order.status);
    if (activeIndex === -1) activeIndex = 0;

    const progressPercent = (activeIndex / (steps.length - 1)) * 100;

    resultBox.innerHTML = `
      <div style="background: var(--bg-secondary); border-radius: var(--radius-lg); padding: 1.5rem; margin-top: 1.5rem; text-align: left; border: 1px solid var(--border);">
        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 0.75rem; margin-bottom: 1.5rem;">
          <div>
            <h4 style="font-size: 1.1rem; font-weight: 800;">Order #${order.id}</h4>
            <span style="font-size: 0.8rem; color: var(--text-muted);">${order.date || order.created_at || 'Recently Placed'}</span>
          </div>
          <div>
            <span style="background: var(--primary-light); color: var(--primary); font-size: 0.85rem; font-weight: 800; padding: 0.3rem 0.8rem; border-radius: var(--radius-full);">
              ${(order.status || 'Processing').toUpperCase()}
            </span>
          </div>
        </div>

        <div class="tracker-timeline">
          <div class="timeline-progress-bar" style="width: ${progressPercent}%;"></div>
          ${steps.map((step, idx) => `
            <div class="timeline-step ${idx < activeIndex ? 'completed' : ''} ${idx === activeIndex ? 'active' : ''}">
              <div class="timeline-dot">${idx < activeIndex ? '✓' : idx + 1}</div>
              <div class="timeline-label">${step}</div>
            </div>
          `).join("")}
        </div>

        <div style="font-size: 0.88rem; line-height: 1.6; margin-top: 1.5rem; background: var(--bg-surface); padding: 1rem; border-radius: var(--radius-md);">
          <strong>Deliver to:</strong> ${order.customerName || order.customer_name} — ${order.address}, ${order.city}<br />
          <strong>Items in Package:</strong> ${(order.items || []).map(i => `${i.quantity}x ${i.name}`).join(", ")}<br />
          <strong>Total Value:</strong> <span style="font-weight: 800; color: var(--primary);">${store.formatPrice(order.total)}</span>
        </div>
      </div>
    `;
  },

  // --- Spin-to-Win Discount Wheel ---
  openSpinModal() {
    document.getElementById("spinWheelDialog")?.showModal();
    this.drawWheel();
  },

  drawWheel() {
    const canvas = document.getElementById("spinWheelCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const prizes = [
      { text: "25% OFF", color: "#8b5cf6", code: "HANZLA25" },
      { text: "10% OFF", color: "#06b6d4", code: "WELCOME10" },
      { text: "50% JACKPOT", color: "#f59e0b", code: "VIP50" },
      { text: "20% OFF", color: "#10b981", code: "SAVE20" },
      { text: "30% LUCKY", color: "#ec4899", code: "LUCKY30" },
      { text: "FREE SHIP", color: "#3b82f6", code: "SAVE20" }
    ];

    const numSlices = prizes.length;
    const arc = (2 * Math.PI) / numSlices;
    const center = canvas.width / 2;
    const radius = center - 10;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    prizes.forEach((prize, i) => {
      const angle = i * arc;
      ctx.beginPath();
      ctx.fillStyle = prize.color;
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, angle, angle + arc);
      ctx.lineTo(center, center);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(center, center);
      ctx.rotate(angle + arc / 2);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(prize.text, radius - 20, 5);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(center, center, 24, 0, 2 * Math.PI);
    ctx.fillStyle = "#07090e";
    ctx.fill();
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 4;
    ctx.stroke();
  },

  spinWheel() {
    if (this.wheelSpinning) return;
    this.wheelSpinning = true;

    const canvas = document.getElementById("spinWheelCanvas");
    const resultBox = document.getElementById("spinResultBox");
    const spinBtn = document.getElementById("spinActionBtn");
    if (!canvas) return;

    if (spinBtn) spinBtn.disabled = true;

    const prizes = [
      { text: "25% OFF", code: "HANZLA25" },
      { text: "10% OFF", code: "WELCOME10" },
      { text: "50% JACKPOT", code: "VIP50" },
      { text: "20% OFF", code: "SAVE20" },
      { text: "30% LUCKY", code: "LUCKY30" },
      { text: "FREE SHIP", code: "SAVE20" }
    ];

    const chosenIndex = Math.floor(Math.random() * prizes.length);
    const rotations = 6;
    const sliceAngle = 360 / prizes.length;
    const targetDeg = rotations * 360 + (360 - (chosenIndex * sliceAngle + sliceAngle / 2));

    canvas.style.transition = "transform 4s cubic-bezier(0.15, 0.9, 0.2, 1)";
    canvas.style.transform = `rotate(${targetDeg}deg)`;

    setTimeout(async () => {
      this.wheelSpinning = false;
      const wonPrize = prizes[chosenIndex];
      await store.applyCouponCode(wonPrize.code);

      if (resultBox) {
        resultBox.innerHTML = `
          <div style="background: var(--success-light); color: var(--success); padding: 1.25rem; border-radius: var(--radius-md); margin-top: 1rem;">
            <h4 style="font-size: 1.2rem; font-weight: 800; margin-bottom: 0.25rem;">🎉 Congratulations! You Won: ${wonPrize.text}!</h4>
            <p style="font-size: 0.9rem;">Code <strong>${wonPrize.code}</strong> has been applied to your cart.</p>
          </div>
        `;
      }
      showToast(`🎉 Won coupon: ${wonPrize.code}!`, "success");
      if (spinBtn) {
        spinBtn.disabled = false;
        spinBtn.textContent = "Spin Again!";
      }
    }, 4200);
  },

  // --- Quick View Modal with Live Database Reviews ---
  async openQuickView(productId) {
    const dialog = document.getElementById("quickViewDialog");
    const container = document.getElementById("quickViewContent");
    if (!dialog || !container) return;

    container.innerHTML = `
      <div style="padding: 4rem; text-align: center;">
        <div style="display: inline-block; width: 36px; height: 36px; border: 3px solid var(--border); border-top-color: var(--primary); border-radius: 50%; animation: spinLoader 0.8s linear infinite;"></div>
        <p style="margin-top: 1rem; color: var(--text-secondary);">Loading product specs and customer reviews...</p>
      </div>
    `;
    dialog.showModal();

    const product = await store.fetchProductDetail(productId);
    if (!product) return;

    let stockClass = "in-stock";
    let stockText = `In Stock (${product.stock} units)`;
    if (product.stock === 0) {
      stockClass = "out-of-stock";
      stockText = "Out of Stock";
    } else if (product.stock <= 5) {
      stockClass = "low-stock";
      stockText = `Low Stock - Only ${product.stock} left!`;
    }

    const gallery = product.gallery && product.gallery.length ? product.gallery : [product.image];

    container.innerHTML = `
      <div class="quick-view-grid">
        <div class="qv-gallery-col">
          <div class="qv-gallery-main">
            <img id="qvMainImage" src="${product.image}" alt="${product.name}" />
          </div>
          <div class="qv-thumbnails">
            ${gallery.map((img, i) => `
              <img src="${img}" class="qv-thumb ${i === 0 ? 'active' : ''}" 
                   onclick="UI.setQuickViewImage('${img}', this)" />
            `).join("")}
          </div>
        </div>

        <div class="qv-details">
          <div class="product-category-tag">${product.category}</div>
          <h2 style="font-size: 1.6rem; font-weight: 800; margin-bottom: 0.5rem;">${product.name}</h2>
          
          <div class="product-rating" style="margin-bottom: 1rem;">
            <span class="stars">${"★".repeat(Math.round(product.rating))}${"☆".repeat(5 - Math.round(product.rating))}</span>
            <span class="rating-count">(${product.reviews_count || product.reviewsCount || 10} verified reviews)</span>
          </div>

          <div class="price-wrapper" style="margin-bottom: 1.25rem;">
            <span class="current-price" style="font-size: 1.8rem;">${store.formatPrice(product.price)}</span>
            ${product.original_price > product.price || product.originalPrice > product.price ? `
              <span class="original-price" style="font-size: 1.1rem;">${store.formatPrice(product.original_price || product.originalPrice)}</span>
            ` : ""}
          </div>

          <span class="qv-stock-badge ${stockClass}">${stockText}</span>

          <p style="color: var(--text-secondary); margin-bottom: 1rem; font-size: 0.95rem;">${product.description}</p>

          <ul class="qv-features-list">
            ${(product.features || []).map(f => `<li>${f}</li>`).join("")}
          </ul>

          <h4 style="font-size: 0.85rem; margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 0.05em;">Technical Specifications</h4>
          <table class="qv-specs-table">
            <tbody>
              ${Object.entries(product.specs || {}).map(([k, v]) => `
                <tr>
                  <td>${k}</td>
                  <td>${v}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>

          <div style="display: flex; gap: 1rem; margin-top: auto; align-items: center; margin-bottom: 1.5rem;">
            <div class="qty-stepper">
              <button class="qty-btn" onclick="UI.adjustQvQty(-1)">−</button>
              <span id="qvQtyDisplay" class="qty-value">1</span>
              <button class="qty-btn" onclick="UI.adjustQvQty(1, ${product.stock})">+</button>
            </div>
            <button class="btn-primary" style="flex: 1; padding: 0.8rem;" 
                    ${product.stock <= 0 ? "disabled" : ""}
                    onclick="UI.addQvToCart(${product.id})">
              ${product.stock <= 0 ? "Sold Out" : "🛒 Add to Cart"}
            </button>
          </div>

          <!-- Customer Reviews & Submission Form -->
          <div class="qv-reviews-box">
            <h4 style="font-size: 1rem; font-weight: 800; margin-bottom: 0.75rem;">Customer Reviews in Database (${(product.reviews || []).length})</h4>
            <div id="qvReviewsList">
              ${(product.reviews || []).map(r => `
                <div class="review-item">
                  <div style="display: flex; justify-content: space-between; margin-bottom: 0.25rem;">
                    <strong>${r.author}</strong>
                    <span style="color: #fbbf24;">${"★".repeat(r.rating)}</span>
                  </div>
                  <p style="color: var(--text-secondary);">${r.comment}</p>
                </div>
              `).join("")}
            </div>

            <!-- Submit Review Form -->
            <form id="addReviewForm" onsubmit="event.preventDefault(); UI.submitReview(${product.id});" style="margin-top: 1rem; background: var(--bg-surface-elevated); padding: 1rem; border-radius: var(--radius-md); border: 1px solid var(--border);">
              <h5 style="font-size: 0.85rem; font-weight: 700; margin-bottom: 0.5rem;">Write a Review (Saves to Database)</h5>
              <div class="form-row-2">
                <input type="text" id="reviewAuthor" class="form-control" placeholder="Your Name" required />
                <select id="reviewRating" class="form-control">
                  <option value="5">★★★★★ (5 Stars)</option>
                  <option value="4">★★★★☆ (4 Stars)</option>
                  <option value="3">★★★☆☆ (3 Stars)</option>
                </select>
              </div>
              <textarea id="reviewComment" class="form-control" placeholder="Share your experience with this product..." rows="2" style="margin-top: 0.5rem;" required></textarea>
              <button type="submit" class="btn-primary" style="margin-top: 0.5rem; padding: 0.4rem 1rem; font-size: 0.8rem;">Submit Review</button>
            </form>
          </div>

        </div>
      </div>
    `;
  },

  async submitReview(productId) {
    const author = document.getElementById("reviewAuthor")?.value.trim();
    const rating = document.getElementById("reviewRating")?.value;
    const comment = document.getElementById("reviewComment")?.value.trim();

    if (!author || !comment) return;

    const ok = await store.submitReview(productId, { author, rating, comment });
    if (ok) {
      showToast("Review saved to database! Thank you ⭐", "success");
      this.openQuickView(productId);
    } else {
      showToast("Review submitted locally", "info");
    }
  },

  setQuickViewImage(src, thumbEl) {
    const main = document.getElementById("qvMainImage");
    if (main) main.src = src;
    document.querySelectorAll(".qv-thumb").forEach(t => t.classList.remove("active"));
    thumbEl.classList.add("active");
  },

  adjustQvQty(delta, maxStock = 99) {
    const display = document.getElementById("qvQtyDisplay");
    if (!display) return;
    let current = parseInt(display.textContent) || 1;
    let next = current + delta;
    if (next < 1) next = 1;
    if (next > maxStock) {
      showToast(`Max stock is ${maxStock}`, "warning");
      next = maxStock;
    }
    display.textContent = next;
  },

  addQvToCart(productId) {
    const display = document.getElementById("qvQtyDisplay");
    const qty = display ? parseInt(display.textContent) || 1 : 1;
    this.addToCart(productId, qty);
    document.getElementById("quickViewDialog")?.close();
  }
};

document.addEventListener("DOMContentLoaded", () => UI.init());
