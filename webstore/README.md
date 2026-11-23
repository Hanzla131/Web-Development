# Hanzla Store | Luxury Watches & Next-Gen Tech

A production-ready, full-stack e-commerce web application featuring an enterprise Python (Flask) backend, high-performance SQLite database with sub-millisecond query indices, over **1,020+ items** (including Swiss Luxury & Smart Watches), and an interactive Obsidian Dark cyber-luxury frontend.

---

## ⚡ Key Highlights

### 1. 🐍 Enterprise Python Flask & SQLite Backend (`app.py`)
- **1,020+ Products Catalog**: Seeded in SQLite across 6 high-demand departments:
  - **Luxury Watches**: Tourbillon, Chronograph, Diver 300M, Moonphase, Skeleton Automatic.
  - **Smart Watches**: Ultra Titanium GPS, AMOLED Fitness Band, Solar Outdoor.
  - **Laptops & Computers**: OLED Creator laptops, workstation max towers.
  - **Hi-Res Audio**: Audiophile open-back, studio ANC headphones, wireless DACs.
  - **Esports & Gaming**: 8K optical mice, Hall-effect mechanical keyboards, 240Hz monitors.
  - **Workstation Accessories**: MagSafe 3-in-1 hubs, GaN 140W fast chargers.
- **RESTful Endpoints**:
  - `GET /api/products`: Server-side search (`search`), department filtering (`category`), price range (`min_price`, `max_price`), availability (`in_stock`), sorting (`sort`), and pagination (`page`, `limit`).
  - `GET /api/products/<id>`: Full product details with specs, photo gallery, and customer reviews.
  - `POST /api/products/<id>/reviews`: Real customer review submission with instant database rating recalculation.
  - `POST /api/orders`: Atomic transaction with stock verification and live stock decrement.
  - `GET /api/orders/<id>`: Real-time order fulfillment tracker.
  - `POST /api/coupons/validate`: Verifies discount codes (`HANZLA25`, `VIP50`, `SAVE20`, etc.).
  - `GET /api/stats`: Live revenue, total orders, active inventory, and low stock metrics.
  - `POST /api/products` & `DELETE /api/products/<id>`: Admin product inventory controls.
- **Database Optimization**: SQLite indexing on `category`, `price`, `stock`, and `rating` ensuring sub-millisecond lookups across 1,000+ items.

---

### 2. 🎨 Obsidian Dark Theme & Interactive Frontend
- **Design System**: Default obsidian dark mode (`#07090e`) with luxury purple/cyan gradients, gold badges, and glassmorphic cards.
- **Multi-Currency Live Converter**: Instant real-time currency conversion for:
  - **USD ($)**
  - **PKR (Rs)**
  - **EUR (€)**
  - **GBP (£)**
  - **AED (AED)**
- **High-Performance Pagination**: Windowed page buttons (`← Previous`, `1, 2, 3... 43`, `Next →`) with adjustable page size (24, 48, 96 per page).
- **🎰 Spin-to-Win Lucky Discount Wheel**: Gamified interactive roulette wheel where shoppers can spin to win discount codes (up to 50% off!) that automatically apply to their cart.
- **⚖️ Side-by-Side Product Comparison**: Compare up to 4 products simultaneously with a detailed comparison matrix (specifications, price, stock, highlights).
- **📦 Live Order Tracking Modal**: Real-time status lookup (`Processing` → `Packed` → `In Transit` → `Out for Delivery` → `Delivered`).
- **Interactive Credit Card Preview**: Live visual card preview updating card number, cardholder name, and expiry date as the user types.

---

## 🏃 How to Run

### Method 1: One-Click Windows Launcher (Recommended)
Double-click [`run_store.bat`](file:///c:/Web%20Development/webstore/run_store.bat) in the project root:
- Automatically starts the Flask backend server on `http://127.0.0.1:5000`
- Launches the store in your default browser.

### Method 2: Command Line
```powershell
cd "c:\Web Development\webstore"
python app.py
```
Then visit **http://127.0.0.1:5000** in your browser.

### Method 3: Standalone Frontend
You can also open [`index.html`](file:///c:/Web%20Development/webstore/index.html) directly in any web browser. When the backend server is active, it automatically communicates with the live database; if offline, it gracefully falls back to local storage.

---

## 📁 Project Architecture
```
webstore/
├── index.html          # Hanzla Storefront & Interactive Modals
├── app.py              # Flask Backend REST API & SQLite Management
├── store.db            # SQLite Relational Database (1,020+ items, orders, reviews, coupons)
├── run_store.bat       # One-click Windows launcher
├── README.md           # Full project documentation
├── css/
│   └── style.css       # Obsidian Dark cyber-luxury design system
└── js/
    ├── products-data.js# Catalog generation metadata, image banks & coupons
    ├── store.js        # Central state management & Backend API client
    ├── ui.js           # DOM rendering, live search, pagination, modals & wheel
    ├── checkout.js     # Checkout validation, live card preview & receipt
    └── admin.js        # Admin dashboard, live database orders & metrics
```
