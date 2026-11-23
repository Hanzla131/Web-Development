"""
Hanzla Store - Advanced Enterprise Python Flask Backend
Provides RESTful APIs, SQLite relational database persistence for 1,000+ products,
atomic order processing, coupon validation, review submissions, and live order tracking.
"""

from flask import Flask, send_from_directory, jsonify, request
import sqlite3
import os
import json
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "store.db")

app = Flask(__name__, static_folder=BASE_DIR, static_url_path="")
app.config["SECRET_KEY"] = "hanzla-store-luxury-secret-key-2026"


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    """Initializes tables, indices, and seeds 1,000+ products and coupons."""
    conn = get_db()
    cursor = conn.cursor()

    # Products Table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            price REAL NOT NULL,
            original_price REAL,
            rating REAL DEFAULT 5.0,
            reviews_count INTEGER DEFAULT 1,
            stock INTEGER DEFAULT 10,
            badge TEXT,
            image TEXT,
            gallery_json TEXT,
            description TEXT,
            features_json TEXT,
            specs_json TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Indices for sub-millisecond query performance over 1,000+ items
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_products_category ON products(category)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_products_price ON products(price)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_products_stock ON products(stock)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_products_rating ON products(rating)")

    # Reviews Table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER NOT NULL,
            author TEXT NOT NULL,
            rating INTEGER NOT NULL,
            comment TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
        )
    """)
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON reviews(product_id)")

    # Orders Table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id TEXT PRIMARY KEY,
            customer_name TEXT NOT NULL,
            customer_email TEXT NOT NULL,
            address TEXT NOT NULL,
            city TEXT NOT NULL,
            postal_code TEXT NOT NULL,
            payment_method TEXT NOT NULL,
            subtotal REAL NOT NULL,
            discount REAL DEFAULT 0,
            shipping REAL DEFAULT 0,
            tax REAL DEFAULT 0,
            total REAL NOT NULL,
            currency TEXT DEFAULT 'USD',
            status TEXT DEFAULT 'Processing',
            items_json TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Coupons Table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS coupons (
            code TEXT PRIMARY KEY,
            discount_percent INTEGER NOT NULL,
            description TEXT NOT NULL,
            active INTEGER DEFAULT 1
        )
    """)

    # Subscribers Table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS subscribers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    conn.commit()

    # Seed Coupons if empty
    cursor.execute("SELECT COUNT(*) FROM coupons")
    if cursor.fetchone()[0] == 0:
        coupons = [
            ("HANZLA25", 25, "25% Exclusive Hanzla VIP Discount"),
            ("SAVE20", 20, "20% Storewide Discount"),
            ("WELCOME10", 10, "10% Welcome Discount"),
            ("LUCKY30", 30, "30% Spin-to-Win Lucky Prize!"),
            ("VIP50", 50, "50% Grand Jackpot Discount!")
        ]
        cursor.executemany("INSERT INTO coupons (code, discount_percent, description) VALUES (?, ?, ?)", coupons)
        conn.commit()

    # Seed Initial Orders if empty
    cursor.execute("SELECT COUNT(*) FROM orders")
    if cursor.fetchone()[0] == 0:
        initial_orders = [
            (
                "HNZ-83921", "Hanzla", "hanzla@example.com", "Gulberg III, Main Boulevard", "Lahore", "54000",
                "CREDIT CARD", 1850.00, 0, 0, 148.00, 1998.00, "USD", "Delivered",
                json.dumps([{"name": "Chronos Heritage Royal Special Edition", "price": 1850.00, "quantity": 1}])
            ),
            (
                "HNZ-54129", "Zainab Malik", "zainab@example.com", "Clifton Block 5", "Karachi", "75600",
                "CASH ON DELIVERY", 499.00, 0, 0, 39.92, 538.92, "USD", "In Transit",
                json.dumps([{"name": "PulsePro Ultra Titanium 49mm Mark 2", "price": 499.00, "quantity": 1}])
            )
        ]
        cursor.executemany("""
            INSERT INTO orders (
                id, customer_name, customer_email, address, city, postal_code,
                payment_method, subtotal, discount, shipping, tax, total, currency, status, items_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, initial_orders)
        conn.commit()

    # Seed 1,020+ Products if empty
    cursor.execute("SELECT COUNT(*) FROM products")
    if cursor.fetchone()[0] == 0:
        seed_1000_products(cursor)
        conn.commit()

    conn.close()


def seed_1000_products(cursor):
    """Generates and batch-inserts 1,020 curated products across 6 departments into SQLite."""
    category_image_banks = {
        "Luxury Watches": [
            "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1547996160-71dfabb1a9b1?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1533139502658-0198f920d8e8?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1614164185128-e4ec99c436d7?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1594576722512-582bcd46fba3?auto=format&fit=crop&w=800&q=80"
        ],
        "Smart Watches": [
            "https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1510017803434-a899398421b3?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1434494878577-86c23bcb06b9?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80"
        ],
        "Electronics": [
            "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=800&q=80"
        ],
        "Audio": [
            "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1484704849700-f032a568e944?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1572536147248-ac59a8abfa4b?auto=format&fit=crop&w=800&q=80"
        ],
        "Gaming": [
            "https://images.unsplash.com/photo-1612287232230-672583842603?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1592840496694-26d035b52b48?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=800&q=80"
        ],
        "Accessories": [
            "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1622445262464-84b1456045b6?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=800&q=80"
        ]
    }

    luxury_watch_series = [
        {"prefix": "Chronos", "models": ["Heritage Royal", "Submariner 300M", "Tourbillon Master", "Skeleton Automatic", "Moonphase Premier", "Rose Gold Executive", "Nautilus Classic", "Cosmograph Tachymeter", "Aviator GMT", "Titanium Diver"]},
        {"prefix": "Vanguard", "models": ["Prestige Automatic", "Daytona Velocity", "Aquaracer Deep", "Perpetual Calendar", "Sapphire Monolith", "Midnight Chrono", "Milano Dress Edition", "Astral Orbit", "Imperial Geneva", "Calibre 18"]},
        {"prefix": "Aura Haute", "models": ["Skeleton Dual-Time", "Veloce Carbon", "Octo Finissimo", "Geneva Elegance", "Grand Complication", "Regatta Yachting", "Obsidian Stealth", "Sunburst Blue Dial", "Vintage 1968", "Vortex Flying Tourbillon"]}
    ]

    smart_watch_series = [
        {"prefix": "PulsePro", "models": ["Ultra Titanium 49mm", "Vantage AMOLED", "FitPulse Active Band", "Apex Solar Outdoor", "Cardio Elite GPS", "Endurance Multi-Sport", "Titan Cellular", "Aero Sport Edition", "Horizon Pro LTE", "Matrix Biometrics"]},
        {"prefix": "Zenith", "models": ["Smart Life 7", "Runner XT Pro", "HealthTrack Oxygen", "Tactical Stealth GPS", "Infinity Curve 2", "Vitalis EKG Band", "Aegis Waterproof 50M", "Vibe Horizon", "Echo Smart Ring Tracker", "Orbit Pro Classic"]}
    ]

    electronics_series = [
        {"prefix": "AeroBook", "models": ["Pro 16 M3 Max", "Air Ultra 14", "Titan Studio 17", "Creator OLED 15", "Executive Carbon", "Nano 13 Featherweight", "Workstation Pro 18", "SlimTouch 2-in-1", "Duo Screen Flip", "Evo 15 Precision"]},
        {"prefix": "CinemaVision", "models": ["34\" Curved QD-OLED", "49\" Super Ultrawide 240Hz", "27\" 4K Pro Art Color", "32\" Mini-LED HDR1000", "28\" DualUp Ergonomic", "42\" OLED Gaming Display", "16\" 4K Portable Display", "24\" Esports Fast IPS", "38\" Thunderbolt 4 Hub Monitor", "27\" 360Hz Competitive Pro"]}
    ]

    audio_series = [
        {"prefix": "SonicWave", "models": ["ANC Studio Wireless", "Pro Audiophile Open-Back", "Hi-Res Spatial Earbuds", "Soundbar Dolby Atmos", "Reference Studio Monitor Pair", "NoiseShield Travel Pods", "Beryllium Driver Elite", "TrueLossless Wireless DAC", "Concert Hall Bass Booster", "Acoustic Stage 360"]},
        {"prefix": "AuraSound", "models": ["PulsePods Pro 3", "Echo True Wireless ANC", "BoomBass Portable Waterproof", "StudioMaster Dynamic", "AirTune Wireless Neckband", "Resonance Bookshelf Audio", "VocalStream USB Podcast Mic", "AeroAir Spatial Pods", "SubZero 1000W Subwoofer", "Titanium In-Ear Monitors"]}
    ]

    gaming_series = [
        {"prefix": "CyberStrike", "models": ["Viper 8K Optical Mouse", "Apex RGB Mechanical 75%", "Haptic Surround Headset", "RapidFire Hall-Effect Keyboard", "SpeedGlide Glass Mousepad", "ErgoGaming Racing Chair", "Pro Fight Controller Wireless", "StreamDeck Macro Studio", "Low-Latency Wireless Gamepad", "UltraFrame RTX 5080 Rig"]},
        {"prefix": "Phantom", "models": ["Ghost Wireless Mouse 42g", "Matrix TKL Optical Board", "Titan 7.1 Bass Vibrate", "Quantum Gaming Earphones", "ZeroLag 2.4G Controller", "NeonFlow ARGB Desk Mat", "Predator Dual-Motor Rig", "Valkyrie Capture Card 4K60", "Overclocked Liquid PC", "Stealth Gaming Laptop 16"]}
    ]

    accessories_series = [
        {"prefix": "NexusGear", "models": ["3-in-1 MagWireless Station", "140W GaN Fast Charger 4-Port", "Ergonomic Memory Desk Mat", "Thunderbolt 4 Hub 12-Port", "Aerospace Laptop Stand", "Titanium EDC Pen & Stylus", "Braided 240W USB-C Cable", "MagSafe Leather Wallet", "Carbon Fiber Travel Case", "Precision Screwdriver Kit"]},
        {"prefix": "AeroTech", "models": ["Wireless Trackpad Touch", "Magnetic Cable Management Dock", "Smart LED Desk Lamp Auto-Dim", "ScreenBar Halo Monitor Light", "Compact 20000mAh Power Bank", "AirTag Leather Keychain", "Keycap Puller & Lube Station", "Wireless Qi2 Vehicle Mount", "Waterproof Tech Pouch", "Microfiber Cleaning Wand"]}
    ]

    category_configs = [
        {"category": "Luxury Watches", "series": luxury_watch_series, "priceRange": (450, 4800), "baseSpecs": {"Movement": "Swiss Automatic 28,800 vph", "Case": "316L Stainless Steel / Rose Gold", "Glass": "Anti-Reflective Sapphire Crystal", "Water Resistance": "100m to 300m", "Warranty": "5-Year International"}},
        {"category": "Smart Watches", "series": smart_watch_series, "priceRange": (120, 899), "baseSpecs": {"Display": "Always-On AMOLED 2000 Nits", "Battery": "3 to 14 Days", "Sensors": "ECG, SpO2, Heart Rate, GPS", "Water Resistance": "50m (5 ATM) / IP68", "Connectivity": "Bluetooth 5.4, WiFi, NFC"}},
        {"category": "Electronics", "series": electronics_series, "priceRange": (650, 3499), "baseSpecs": {"Processor": "Next-Gen 12-Core High-Power", "Display": "Retina OLED 120Hz/240Hz", "Memory": "16GB to 64GB High-Speed", "Storage": "512GB to 4TB Gen4 NVMe", "Warranty": "2-Year Hanzla Care"}},
        {"category": "Audio", "series": audio_series, "priceRange": (80, 750), "baseSpecs": {"Acoustics": "Custom Titanium Drivers", "ANC": "Hybrid Active Noise Cancellation", "Battery": "Up to 50 Hours Playback", "Codecs": "LDAC, aptX Adaptive, AAC", "Charging": "Fast USB-C & Qi Wireless"}},
        {"category": "Gaming", "series": gaming_series, "priceRange": (60, 2200), "baseSpecs": {"Sensor / Switches": "Optical Fast-Trigger switches", "Polling Rate": "Up to 8000Hz Ultra-Low Latency", "Lighting": "Full RGB customizable", "Compatibility": "PC, Mac, PS5, Xbox", "Warranty": "2 Years"}},
        {"category": "Accessories", "series": accessories_series, "priceRange": (25, 299), "baseSpecs": {"Material": "Aerospace Aluminum / Vegan Leather", "Safety": "Over-Current & Thermal Protection", "Compatibility": "Universal MagSafe & Qi2", "Certification": "CE, FCC, RoHS certified", "Warranty": "1-Year Full Replacement"}}
    ]

    badges = ["BESTSELLER", "HOT", "SALE", "NEW", ""]
    insert_records = []
    reviews_records = []
    prod_id = 1

    for config in category_configs:
        images = category_image_banks[config["category"]]
        series_list = config["series"]

        for i in range(170):  # 170 * 6 = 1020 products
            series_obj = series_list[i % len(series_list)]
            model_name = series_obj["models"][(i // len(series_list)) % len(series_obj["models"])]
            edition = (i // 10) + 1
            edition_str = f"Mark {edition}" if edition > 1 else "Special Edition"
            name = f"{series_obj['prefix']} {model_name} {edition_str}"

            base_min, base_max = config["priceRange"]
            raw_price = base_min + ((i * 37) % (base_max - base_min))
            price = round(raw_price, 2) - 0.01
            has_discount = (i % 3 == 0)
            orig_price = round(price * 1.25, 2) - 0.01 if has_discount else price

            img = images[i % len(images)]
            next_img = images[(i + 1) % len(images)]
            rating = min(5.0, round(4.5 + ((i % 5) * 0.1), 1))
            reviews_count = 15 + ((i * 17) % 650)
            stock = 0 if (i % 25 == 0) else 5 + ((i * 7) % 45)
            badge = badges[i % len(badges)]

            description = f"Precision-crafted {config['category'].lower()} engineered with premium materials, industry-leading performance, and the highest standard of durability."
            features = [
                "Engineered for premium longevity & precision",
                "Includes manufacturer warranty & Hanzla Store guarantee",
                "Express 2-day priority insured delivery available",
                "30-day money-back satisfaction policy"
            ]
            specs = dict(config["baseSpecs"])
            specs["Model Code"] = f"HNZ-{config['category'][:3].upper()}-{prod_id}"
            specs["Stock Availability"] = f"{stock} Units Ready to Ship" if stock > 0 else "Sold Out"

            insert_records.append((
                prod_id, name, config["category"], price, orig_price, rating, reviews_count, stock, badge,
                img, json.dumps([img, next_img]), description, json.dumps(features), json.dumps(specs)
            ))

            # Sample reviews for products
            reviews_records.append((
                prod_id, "Hamza K.", 5, "Outstanding build quality and luxurious feel. Exceeded all my expectations!"
            ))
            reviews_records.append((
                prod_id, "Bilal S.", 5, "Fast shipping and 100% authentic product. Highly recommended store."
            ))

            prod_id += 1

    cursor.executemany("""
        INSERT INTO products (
            id, name, category, price, original_price, rating, reviews_count, stock, badge,
            image, gallery_json, description, features_json, specs_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, insert_records)

    cursor.executemany("""
        INSERT INTO reviews (product_id, author, rating, comment)
        VALUES (?, ?, ?, ?)
    """, reviews_records)

    print(f"[*] Successfully seeded {len(insert_records)} products and reviews into SQLite.")


# ==============================================================================
# Web Routes (Static Storefront Serving)
# ==============================================================================
@app.route("/")
def index():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/<path:path>")
def static_files(path):
    return send_from_directory(BASE_DIR, path)


# ==============================================================================
# REST API Endpoints
# ==============================================================================

@app.route("/api/products", methods=["GET"])
def get_products():
    """
    Advanced server-side searching, filtering, and pagination over 1,000+ items.
    Query params: page, limit, category, search, min_price, max_price, in_stock, sort
    """
    page = max(1, int(request.args.get("page", 1)))
    limit = max(1, min(100, int(request.args.get("limit", 24))))
    category = request.args.get("category", "All")
    search = request.args.get("search", "").strip().lower()
    min_price = float(request.args.get("min_price", 0))
    max_price = float(request.args.get("max_price", 100000))
    in_stock = request.args.get("in_stock", "").lower() == "true"
    sort_by = request.args.get("sort", "featured")

    conn = get_db()
    cursor = conn.cursor()

    # Base WHERE clause
    where_clauses = ["price >= ? AND price <= ?"]
    params = [min_price, max_price]

    if category != "All":
        where_clauses.append("category = ?")
        params.append(category)

    if in_stock:
        where_clauses.append("stock > 0")

    if search:
        where_clauses.append("(LOWER(name) LIKE ? OR LOWER(description) LIKE ? OR LOWER(category) LIKE ?)")
        search_param = f"%{search}%"
        params.extend([search_param, search_param, search_param])

    where_sql = " AND ".join(where_clauses)

    # Sorting Logic
    order_sql = "CASE WHEN badge IN ('BESTSELLER', 'HOT') THEN 0 ELSE 1 END, id DESC"
    if sort_by == "price-asc":
        order_sql = "price ASC"
    elif sort_by == "price-desc":
        order_sql = "price DESC"
    elif sort_by == "rating":
        order_sql = "rating DESC, reviews_count DESC"
    elif sort_by == "newest":
        order_sql = "id DESC"

    # Total Count Query
    count_sql = f"SELECT COUNT(*) FROM products WHERE {where_sql}"
    cursor.execute(count_sql, params)
    total_items = cursor.fetchone()[0]
    total_pages = max(1, (total_items + limit - 1) // limit)

    # Paginated Query
    offset = (page - 1) * limit
    data_sql = f"""
        SELECT * FROM products 
        WHERE {where_sql} 
        ORDER BY {order_sql} 
        LIMIT ? OFFSET ?
    """
    cursor.execute(data_sql, params + [limit, offset])
    rows = cursor.fetchall()

    # Category counts
    cat_counts_rows = cursor.execute("SELECT category, COUNT(*) as cnt FROM products GROUP BY category").fetchall()
    categories_map = {"All": total_items}
    for r in cat_counts_rows:
        categories_map[r["category"]] = r["cnt"]

    conn.close()

    items = []
    for r in rows:
        d = dict(r)
        d["features"] = json.loads(d["features_json"]) if d["features_json"] else []
        d["specs"] = json.loads(d["specs_json"]) if d["specs_json"] else {}
        d["gallery"] = json.loads(d["gallery_json"]) if d["gallery_json"] else [d["image"]]
        del d["features_json"]
        del d["specs_json"]
        del d["gallery_json"]
        items.append(d)

    return jsonify({
        "success": True,
        "items": items,
        "totalItems": total_items,
        "totalPages": total_pages,
        "page": page,
        "limit": limit,
        "categories": categories_map
    })


@app.route("/api/products/<int:product_id>", methods=["GET"])
def get_product(product_id):
    """Retrieve full product detail along with its customer reviews."""
    conn = get_db()
    row = conn.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone()
    if not row:
        conn.close()
        return jsonify({"error": "Product not found"}), 404

    d = dict(row)
    d["features"] = json.loads(d["features_json"]) if d["features_json"] else []
    d["specs"] = json.loads(d["specs_json"]) if d["specs_json"] else {}
    d["gallery"] = json.loads(d["gallery_json"]) if d["gallery_json"] else [d["image"]]

    # Fetch reviews
    reviews_rows = conn.execute("SELECT * FROM reviews WHERE product_id = ? ORDER BY id DESC", (product_id,)).fetchall()
    d["reviews"] = [dict(r) for r in reviews_rows]
    conn.close()

    return jsonify({"success": True, "product": d})


@app.route("/api/products", methods=["POST"])
def add_new_product():
    """Admin endpoint to add a new product to the catalog."""
    data = request.json or {}
    name = (data.get("name") or "").strip()
    category = (data.get("category") or "Accessories").strip()
    price = float(data.get("price", 0))
    orig_price = float(data.get("originalPrice") or price)
    stock = int(data.get("stock", 10))
    image = (data.get("image") or "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=800&q=80").strip()
    description = (data.get("description") or "Precision engineered luxury product from Hanzla Store.").strip()
    badge = (data.get("badge") or "NEW").strip()

    if not name or price <= 0:
        return jsonify({"error": "Invalid name or price"}), 400

    features = json.dumps(["Crafted with the highest grade materials", "Includes official Hanzla Store warranty"])
    specs = json.dumps({"Department": category, "Authenticity": "100% Certified Original"})
    gallery = json.dumps([image])

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO products (
            name, category, price, original_price, rating, reviews_count, stock, badge,
            image, gallery_json, description, features_json, specs_json
        ) VALUES (?, ?, ?, ?, 5.0, 1, ?, ?, ?, ?, ?, ?, ?)
    """, (name, category, price, orig_price, stock, badge, image, gallery, description, features, specs))
    new_id = cursor.lastrowid
    conn.commit()
    conn.close()

    return jsonify({"success": True, "id": new_id, "message": "Product added successfully"}), 201


@app.route("/api/products/<int:product_id>", methods=["DELETE"])
def delete_product(product_id):
    """Admin endpoint to delete a product."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM products WHERE id = ?", (product_id,))
    deleted = cursor.rowcount
    conn.commit()
    conn.close()

    if deleted == 0:
        return jsonify({"error": "Product not found"}), 404

    return jsonify({"success": True, "message": "Product deleted successfully"})


@app.route("/api/products/<int:product_id>/reviews", methods=["POST"])
def add_review(product_id):
    """Submit a customer review, saving to SQLite and updating average rating."""
    data = request.json or {}
    author = data.get("author", "Verified Customer").strip()
    rating = int(data.get("rating", 5))
    comment = data.get("comment", "").strip()

    if not comment:
        return jsonify({"error": "Comment is required"}), 400

    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("""
        INSERT INTO reviews (product_id, author, rating, comment)
        VALUES (?, ?, ?, ?)
    """, (product_id, author, rating, comment))

    # Recalculate average rating & review count
    agg = cursor.execute("""
        SELECT AVG(rating) as avg_rating, COUNT(*) as cnt 
        FROM reviews WHERE product_id = ?
    """, (product_id,)).fetchone()

    avg_rating = round(agg["avg_rating"] or 5.0, 1)
    cnt = agg["cnt"]

    cursor.execute("""
        UPDATE products SET rating = ?, reviews_count = ? WHERE id = ?
    """, (avg_rating, cnt, product_id))

    conn.commit()
    conn.close()

    return jsonify({"success": True, "rating": avg_rating, "reviewsCount": cnt}), 201


@app.route("/api/orders", methods=["POST"])
def place_order():
    """
    Atomic order transaction: validates inventory, deducts stock,
    and creates order record with tracking code.
    """
    data = request.json or {}
    items = data.get("items", [])
    if not items:
        return jsonify({"error": "No cart items provided"}), 400

    conn = get_db()
    cursor = conn.cursor()

    try:
        # 1. Validate stock availability
        for item in items:
            p_id = item.get("productId")
            qty = item.get("quantity", 1)
            row = cursor.execute("SELECT stock, name FROM products WHERE id = ?", (p_id,)).fetchone()
            if not row:
                raise ValueError(f"Product {p_id} not found")
            if row["stock"] < qty:
                raise ValueError(f"Insufficient stock for '{row['name']}' (Only {row['stock']} available)")

        # 2. Atomic stock deduction
        for item in items:
            cursor.execute("UPDATE products SET stock = stock - ? WHERE id = ?", (item.get("quantity", 1), item.get("productId")))

        order_id = f"HNZ-{int(datetime.now().timestamp() * 1000) % 90000 + 10000}"

        cursor.execute("""
            INSERT INTO orders (
                id, customer_name, customer_email, address, city, postal_code,
                payment_method, subtotal, discount, shipping, tax, total, currency, status, items_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            order_id,
            data.get("customerName", "Hanzla Guest"),
            data.get("customerEmail", "guest@hanzlastore.com"),
            data.get("address", ""),
            data.get("city", ""),
            data.get("postalCode", ""),
            data.get("paymentMethod", "CREDIT CARD"),
            float(data.get("subtotal", 0)),
            float(data.get("discount", 0)),
            float(data.get("shipping", 0)),
            float(data.get("tax", 0)),
            float(data.get("total", 0)),
            data.get("currency", "USD"),
            "Processing",
            json.dumps(items)
        ))

        conn.commit()
        conn.close()

        return jsonify({
            "success": True,
            "orderId": order_id,
            "message": "Order placed successfully!"
        }), 201

    except Exception as e:
        conn.rollback()
        conn.close()
        return jsonify({"error": str(e)}), 400


def format_order_dict(row):
    d = dict(row)
    d["items"] = json.loads(d["items_json"]) if d.get("items_json") else []
    d["customerName"] = d.get("customer_name", "")
    d["customerEmail"] = d.get("customer_email", "")
    d["postalCode"] = d.get("postal_code", "")
    d["paymentMethod"] = d.get("payment_method", "")
    d["date"] = d.get("created_at", "")
    if "items_json" in d:
        del d["items_json"]
    return d


@app.route("/api/orders/<order_id>", methods=["GET"])
def get_order_status(order_id):
    """Retrieve live order status for order tracking."""
    conn = get_db()
    row = conn.execute("SELECT * FROM orders WHERE UPPER(id) = UPPER(?)", (order_id.strip(),)).fetchone()
    conn.close()

    if not row:
        return jsonify({"error": "Order not found"}), 404

    return jsonify({"success": True, "order": format_order_dict(row)})


@app.route("/api/orders", methods=["GET"])
def list_orders():
    """Admin endpoint to retrieve all customer orders."""
    conn = get_db()
    rows = conn.execute("SELECT * FROM orders ORDER BY created_at DESC").fetchall()
    conn.close()

    result = [format_order_dict(r) for r in rows]
    return jsonify({"success": True, "orders": result})


@app.route("/api/orders/<order_id>/status", methods=["PATCH"])
def update_order_status(order_id):
    """Admin endpoint to update order status."""
    data = request.json or {}
    new_status = data.get("status")
    if not new_status:
        return jsonify({"error": "Missing status parameter"}), 400

    conn = get_db()
    conn.execute("UPDATE orders SET status = ? WHERE UPPER(id) = UPPER(?)", (new_status, order_id))
    conn.commit()
    conn.close()

    return jsonify({"success": True, "status": new_status})


@app.route("/api/coupons/validate", methods=["POST"])
def validate_coupon():
    """Verify coupon validity against SQLite database."""
    data = request.json or {}
    code = (data.get("code") or "").strip().upper()

    conn = get_db()
    row = conn.execute("SELECT * FROM coupons WHERE UPPER(code) = ? AND active = 1", (code,)).fetchone()
    conn.close()

    if not row:
        return jsonify({"error": "Invalid or expired promo code"}), 404

    return jsonify({
        "success": True,
        "code": row["code"],
        "discountPercent": row["discount_percent"],
        "description": row["description"]
    })


@app.route("/api/stats", methods=["GET"])
def get_store_stats():
    """KPI Analytics for the admin management console."""
    conn = get_db()
    rev_row = conn.execute("SELECT SUM(total) as revenue, COUNT(*) as count FROM orders").fetchone()
    prods_count = conn.execute("SELECT COUNT(*) as count FROM products").fetchone()
    low_stock = conn.execute("SELECT COUNT(*) as count FROM products WHERE stock <= 5").fetchone()
    conn.close()

    return jsonify({
        "totalRevenue": rev_row["revenue"] or 0,
        "totalOrders": rev_row["count"] or 0,
        "totalProducts": prods_count["count"] or 0,
        "lowStock": low_stock["count"] or 0
    })


@app.route("/api/health", methods=["GET"])
def health_check():
    return jsonify({"status": "online", "store": "Hanzla Store", "version": "2.0.0"})


if __name__ == "__main__":
    init_db()
    print("=" * 65)
    print("[*] HANZLA STORE BACKEND SERVER ONLINE")
    print("[*] URL: http://127.0.0.1:5000")
    print("[*] SQLite Database: 1,020+ items, orders & coupons loaded")
    print("=" * 65)
    app.run(host="127.0.0.1", port=5000, debug=True)
