/**
 * Hanzla Store - Checkout & Payment Simulation
 * Handles shipping form validation, interactive credit card simulation,
 * multi-currency totals calculation, and digital receipt generation.
 */
const Checkout = {
  activePaymentMethod: "credit_card",

  init() {
    this.bindEvents();
  },

  bindEvents() {
    // Proceed to Checkout button in Cart Drawer
    document.getElementById("btnProceedCheckout")?.addEventListener("click", () => {
      UI.closeCartDrawer();
      this.openCheckoutModal();
    });

    // Close Checkout Modal
    document.getElementById("checkoutModalCloseBtn")?.addEventListener("click", () => {
      document.getElementById("checkoutDialog")?.close();
    });

    // Payment Method Selection Tabs
    document.querySelectorAll(".payment-tab-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        document.querySelectorAll(".payment-tab-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        this.activePaymentMethod = btn.dataset.method;
        this.updatePaymentFields();
      });
    });

    // Interactive Card Input Live Updates
    const cardNumInput = document.getElementById("ccNumberInput");
    const cardNameInput = document.getElementById("ccNameInput");
    const cardExpInput = document.getElementById("ccExpInput");

    cardNumInput?.addEventListener("input", (e) => {
      let val = e.target.value.replace(/\D/g, "").substring(0, 16);
      val = val.replace(/(.{4})/g, "$1 ").trim();
      e.target.value = val;
      const preview = document.getElementById("cardPreviewNumber");
      if (preview) {
        preview.textContent = val || "•••• •••• •••• ••••";
      }
    });

    cardNameInput?.addEventListener("input", (e) => {
      const preview = document.getElementById("cardPreviewHolder");
      if (preview) {
        preview.textContent = (e.target.value || "HANZLA").toUpperCase();
      }
    });

    cardExpInput?.addEventListener("input", (e) => {
      let val = e.target.value.replace(/\D/g, "").substring(0, 4);
      if (val.length >= 2) {
        val = val.substring(0, 2) + "/" + val.substring(2);
      }
      e.target.value = val;
      const preview = document.getElementById("cardPreviewExp");
      if (preview) {
        preview.textContent = val || "MM/YY";
      }
    });

    // Checkout Form Submission
    document.getElementById("checkoutForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      this.processOrder();
    });

    // Print Receipt Button
    document.getElementById("printReceiptBtn")?.addEventListener("click", () => {
      window.print();
    });

    // Close Order Success Modal
    document.getElementById("orderSuccessCloseBtn")?.addEventListener("click", () => {
      document.getElementById("orderSuccessDialog")?.close();
    });
  },

  openCheckoutModal() {
    if (store.cart.length === 0) {
      showToast("Your cart is empty!", "warning");
      return;
    }

    const dialog = document.getElementById("checkoutDialog");
    if (!dialog) return;

    this.renderOrderSummary();
    dialog.showModal();
  },

  updatePaymentFields() {
    const ccFields = document.getElementById("creditCardFieldsContainer");
    const altFields = document.getElementById("altPaymentFieldsContainer");

    if (this.activePaymentMethod === "credit_card") {
      if (ccFields) ccFields.style.display = "block";
      if (altFields) altFields.style.display = "none";
    } else {
      if (ccFields) ccFields.style.display = "none";
      if (altFields) {
        altFields.style.display = "block";
        altFields.innerHTML = this.activePaymentMethod === "paypal" ? `
          <div style="background: var(--primary-light); padding: 1.5rem; border-radius: var(--radius-md); text-align: center;">
            <p style="font-weight: 700; margin-bottom: 0.5rem; color: var(--primary);">PayPal Express Checkout</p>
            <p style="font-size: 0.85rem; color: var(--text-secondary);">You will be securely redirected to PayPal to complete your payment.</p>
          </div>
        ` : `
          <div style="background: var(--warning-light); padding: 1.5rem; border-radius: var(--radius-md); text-align: center;">
            <p style="font-weight: 700; margin-bottom: 0.5rem; color: var(--warning);">Cash on Delivery (COD)</p>
            <p style="font-size: 0.85rem; color: var(--text-secondary);">Pay in cash when your order arrives at your address. Please have exact change ready.</p>
          </div>
        `;
      }
    }
  },

  renderOrderSummary() {
    const list = document.getElementById("checkoutItemsSummary");
    const totals = store.getCartTotals();
    if (!list) return;

    list.innerHTML = store.cart.map(item => `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; font-size: 0.9rem;">
        <div>
          <span style="font-weight: 600;">${item.name}</span>
          <span style="color: var(--text-muted); font-size: 0.8rem;"> × ${item.quantity}</span>
        </div>
        <div style="font-weight: 700;">${store.formatPrice(item.price * item.quantity)}</div>
      </div>
    `).join("");

    const subtotalEl = document.getElementById("checkoutSubtotal");
    const shippingEl = document.getElementById("checkoutShipping");
    const taxEl = document.getElementById("checkoutTax");
    const totalEl = document.getElementById("checkoutTotal");

    if (subtotalEl) subtotalEl.textContent = store.formatPrice(totals.subtotal);
    if (shippingEl) shippingEl.textContent = totals.shipping === 0 ? "FREE" : store.formatPrice(totals.shipping);
    if (taxEl) taxEl.textContent = store.formatPrice(totals.tax);
    if (totalEl) totalEl.textContent = store.formatPrice(totals.finalTotal);
  },

  async processOrder() {
    const name = document.getElementById("shipName")?.value.trim();
    const email = document.getElementById("shipEmail")?.value.trim();
    const address = document.getElementById("shipAddress")?.value.trim();
    const city = document.getElementById("shipCity")?.value.trim();
    const postalCode = document.getElementById("shipZip")?.value.trim();

    if (!name || !email || !address || !city || !postalCode) {
      showToast("Please fill in all required shipping fields", "warning");
      return;
    }

    const placeOrderBtn = document.getElementById("placeOrderBtn");
    if (placeOrderBtn) {
      placeOrderBtn.disabled = true;
      placeOrderBtn.textContent = "Processing with Database...";
    }

    const orderRes = await store.createOrder({
      name,
      email,
      address,
      city,
      postalCode,
      paymentMethod: this.activePaymentMethod.toUpperCase().replace("_", " ")
    });

    if (placeOrderBtn) {
      placeOrderBtn.disabled = false;
      placeOrderBtn.textContent = "Place Order & Pay";
    }

    if (orderRes.success) {
      document.getElementById("checkoutDialog")?.close();
      this.showOrderReceipt(orderRes.order);
    } else {
      showToast(orderRes.message || "Failed to process order", "danger");
    }
  },

  showOrderReceipt(order) {
    const dialog = document.getElementById("orderSuccessDialog");
    const receiptBox = document.getElementById("receiptContent");
    if (!dialog || !receiptBox) return;

    receiptBox.innerHTML = `
      <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 0.75rem; margin-bottom: 1rem;">
        <div>
          <h4 style="font-weight: 800; font-size: 1.1rem;">Hanzla Store — Order #${order.id}</h4>
          <span style="font-size: 0.8rem; color: var(--text-muted);">${order.date}</span>
        </div>
        <div style="text-align: right;">
          <span style="background: var(--success-light); color: var(--success); font-size: 0.75rem; font-weight: 800; padding: 0.25rem 0.7rem; border-radius: var(--radius-full);">
            ${order.status}
          </span>
        </div>
      </div>

      <div style="font-size: 0.88rem; margin-bottom: 1rem;">
        <strong>Customer:</strong> ${order.customerName} (${order.customerEmail})<br />
        <strong>Shipping Address:</strong> ${order.address}, ${order.city} ${order.postalCode}<br />
        <strong>Payment Method:</strong> ${order.paymentMethod}
      </div>

      <div style="border-top: 1px dashed var(--border); padding-top: 0.75rem; margin-bottom: 0.75rem;">
        ${order.items.map(i => `
          <div style="display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 0.4rem;">
            <span>${i.quantity}x ${i.name}</span>
            <span>${store.formatPrice(i.price * i.quantity)}</span>
          </div>
        `).join("")}
      </div>

      <div style="border-top: 1px solid var(--border); padding-top: 0.75rem; font-size: 0.9rem;">
        <div style="display: flex; justify-content: space-between;">
          <span>Subtotal:</span>
          <span>${store.formatPrice(order.subtotal)}</span>
        </div>
        ${order.discount > 0 ? `
          <div style="display: flex; justify-content: space-between; color: var(--success);">
            <span>Discount:</span>
            <span>-${store.formatPrice(order.discount)}</span>
          </div>
        ` : ""}
        <div style="display: flex; justify-content: space-between;">
          <span>Shipping:</span>
          <span>${order.shipping === 0 ? "FREE" : store.formatPrice(order.shipping)}</span>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <span>Estimated Tax:</span>
          <span>${store.formatPrice(order.tax)}</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 1.15rem; font-weight: 800; color: var(--primary); margin-top: 0.5rem; border-top: 1px solid var(--border); padding-top: 0.5rem;">
          <span>Total Paid:</span>
          <span>${store.formatPrice(order.total)}</span>
        </div>
      </div>
    `;

    dialog.showModal();
    showToast("🎉 Order placed successfully at Hanzla Store!", "success");
  }
};

document.addEventListener("DOMContentLoaded", () => Checkout.init());
