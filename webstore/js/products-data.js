/**
 * Hanzla Store - 1,000+ Product Catalog & Curated Coupons
 * Generates 1,000+ premium products across Watches, Tech, Audio, Gaming & Accessories
 */

// Image banks for each category with high-res royalty-free photography
const CATEGORY_IMAGE_BANKS = {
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
};

// Procedural catalog generator to create 1,000+ realistic products
function generate1000Products() {
  const products = [];
  let id = 1;

  // Curated watch brands & models
  const luxuryWatchSeries = [
    { prefix: "Chronos", models: ["Heritage Royal", "Submariner 300M", "Tourbillon Master", "Skeleton Automatic", "Moonphase Premier", "Rose Gold Executive", "Nautilus Classic", "Cosmograph Tachymeter", "Aviator GMT", "Titanium Diver"] },
    { prefix: "Vanguard", models: ["Prestige Automatic", "Daytona Velocity", "Aquaracer Deep", "Perpetual Calendar", "Sapphire Monolith", "Midnight Chrono", "Milano Dress Edition", "Astral Orbit", "Imperial Geneva", "Calibre 18"] },
    { prefix: "Aura Haute", models: ["Skeleton Dual-Time", "Veloce Carbon", "Octo Finissimo", "Geneva Elegance", "Grand Complication", "Regatta Yachting", "Obsidian Stealth", "Sunburst Blue Dial", "Vintage 1968", "Vortex Flying Tourbillon"] }
  ];

  const smartWatchSeries = [
    { prefix: "PulsePro", models: ["Ultra Titanium 49mm", "Vantage AMOLED", "FitPulse Active Band", "Apex Solar Outdoor", "Cardio Elite GPS", "Endurance Multi-Sport", "Titan Cellular", "Aero Sport Edition", "Horizon Pro LTE", "Matrix Biometrics"] },
    { prefix: "Zenith", models: ["Smart Life 7", "Runner XT Pro", "HealthTrack Oxygen", "Tactical Stealth GPS", "Infinity Curve 2", "Vitalis EKG Band", "Aegis Waterproof 50M", "Vibe Horizon", "Echo Smart Ring Tracker", "Orbit Pro Classic"] }
  ];

  const electronicsSeries = [
    { prefix: "AeroBook", models: ["Pro 16 M3 Max", "Air Ultra 14", "Titan Studio 17", "Creator OLED 15", "Executive Carbon", "Nano 13 Featherweight", "Workstation Pro 18", "SlimTouch 2-in-1", "Duo Screen Flip", "Evo 15 Precision"] },
    { prefix: "CinemaVision", models: ["34\" Curved QD-OLED", "49\" Super Ultrawide 240Hz", "27\" 4K Pro Art Color", "32\" Mini-LED HDR1000", "28\" DualUp Ergonomic", "42\" OLED Gaming Display", "16\" 4K Portable Display", "24\" Esports Fast IPS", "38\" Thunderbolt 4 Hub Monitor", "27\" 360Hz Competitive Pro"] }
  ];

  const audioSeries = [
    { prefix: "SonicWave", models: ["ANC Studio Wireless", "Pro Audiophile Open-Back", "Hi-Res Spatial Earbuds", "Soundbar Dolby Atmos", "Reference Studio Monitor Pair", "NoiseShield Travel Pods", "Beryllium Driver Elite", "TrueLossless Wireless DAC", "Concert Hall Bass Booster", "Acoustic Stage 360"] },
    { prefix: "AuraSound", models: ["PulsePods Pro 3", "Echo True Wireless ANC", "BoomBass Portable Waterproof", "StudioMaster Dynamic", "AirTune Wireless Neckband", "Resonance Bookshelf Audio", "VocalStream USB Podcast Mic", "AeroAir Spatial Pods", "SubZero 1000W Subwoofer", "Titanium In-Ear Monitors"] }
  ];

  const gamingSeries = [
    { prefix: "CyberStrike", models: ["Viper 8K Optical Mouse", "Apex RGB Mechanical 75%", "Haptic Surround Headset", "RapidFire Hall-Effect Keyboard", "SpeedGlide Glass Mousepad", "ErgoGaming Racing Chair", "Pro Fight Controller Wireless", "StreamDeck Macro Studio", "Low-Latency Wireless Gamepad", "UltraFrame RTX 5080 Rig"] },
    { prefix: "Phantom", models: ["Ghost Wireless Mouse 42g", "Matrix TKL Optical Board", "Titan 7.1 Bass Vibrate", "Quantum Gaming Earphones", "ZeroLag 2.4G Controller", "NeonFlow ARGB Desk Mat", "Predator Dual-Motor Rig", "Valkyrie Capture Card 4K60", "Overclocked Liquid PC", "Stealth Gaming Laptop 16"] }
  ];

  const accessoriesSeries = [
    { prefix: "NexusGear", models: ["3-in-1 MagWireless Station", "140W GaN Fast Charger 4-Port", "Ergonomic Memory Desk Mat", "Thunderbolt 4 Hub 12-Port", "Aerospace Laptop Stand", "Titanium EDC Pen & Stylus", "Braided 240W USB-C Cable", "MagSafe Leather Wallet", "Carbon Fiber Travel Case", "Precision Screwdriver Kit"] },
    { prefix: "AeroTech", models: ["Wireless Trackpad Touch", "Magnetic Cable Management Dock", "Smart LED Desk Lamp Auto-Dim", "ScreenBar Halo Monitor Light", "Compact 20000mAh Power Bank", "AirTag Leather Keychain", "Keycap Puller & Lube Station", "Wireless Qi2 Vehicle Mount", "Waterproof Tech Pouch", "Microfiber Cleaning Wand"] }
  ];

  const categoryConfigs = [
    { category: "Luxury Watches", series: luxuryWatchSeries, priceRange: [450, 4800], baseSpecs: { "Movement": "Swiss Automatic 28,800 vph", "Case": "316L Stainless Steel / Rose Gold", "Glass": "Anti-Reflective Sapphire Crystal", "Water Resistance": "100m to 300m", "Warranty": "5-Year International" } },
    { category: "Smart Watches", series: smartWatchSeries, priceRange: [120, 899], baseSpecs: { "Display": "Always-On AMOLED 2000 Nits", "Battery": "3 to 14 Days", "Sensors": "ECG, SpO2, Heart Rate, GPS", "Water Resistance": "50m (5 ATM) / IP68", "Connectivity": "Bluetooth 5.4, WiFi, NFC" } },
    { category: "Electronics", series: electronicsSeries, priceRange: [650, 3499], baseSpecs: { "Processor": "Next-Gen 12-Core High-Power", "Display": "Retina OLED 120Hz/240Hz", "Memory": "16GB to 64GB High-Speed", "Storage": "512GB to 4TB Gen4 NVMe", "Warranty": "2-Year Hanzla Care" } },
    { category: "Audio", series: audioSeries, priceRange: [80, 750], baseSpecs: { "Acoustics": "Custom Titanium Drivers", "ANC": "Hybrid Active Noise Cancellation", "Battery": "Up to 50 Hours Playback", "Codecs": "LDAC, aptX Adaptive, AAC", "Charging": "Fast USB-C & Qi Wireless" } },
    { category: "Gaming", series: gamingSeries, priceRange: [60, 2200], baseSpecs: { "Sensor / Switches": "Optical Fast-Trigger switches", "Polling Rate": "Up to 8000Hz Ultra-Low Latency", "Lighting": "Full RGB customizable", "Compatibility": "PC, Mac, PS5, Xbox", "Warranty": "2 Years" } },
    { category: "Accessories", series: accessoriesSeries, priceRange: [25, 299], baseSpecs: { "Material": "Aerospace Aluminum / Vegan Leather", "Safety": "Over-Current & Thermal Protection", "Compatibility": "Universal MagSafe & Qi2", "Certification": "CE, FCC, RoHS certified", "Warranty": "1-Year Full Replacement" } }
  ];

  const badges = ["BESTSELLER", "HOT", "SALE", "NEW", ""];

  // Generate 1,020 items (170 items per category)
  categoryConfigs.forEach(config => {
    const images = CATEGORY_IMAGE_BANKS[config.category];
    const seriesList = config.series;

    for (let i = 0; i < 170; i++) {
      const seriesObj = seriesList[i % seriesList.length];
      const modelName = seriesObj.models[Math.floor(i / seriesList.length) % seriesObj.models.length];
      const editionNumber = Math.floor(i / 10) + 1;
      const productName = `${seriesObj.prefix} ${modelName} ${editionNumber > 1 ? `Mark ${editionNumber}` : "Special Edition"}`;

      // Calculate price within range
      const baseMin = config.priceRange[0];
      const baseMax = config.priceRange[1];
      const rawPrice = baseMin + ((i * 37) % (baseMax - baseMin));
      const price = Math.round(rawPrice) - 0.01;
      const hasDiscount = i % 3 === 0;
      const originalPrice = hasDiscount ? Math.round(price * 1.25) - 0.01 : price;

      const img = images[i % images.length];
      const nextImg = images[(i + 1) % images.length];
      const rating = parseFloat((4.5 + ((i % 5) * 0.1)).toFixed(1));
      const reviewsCount = 15 + ((i * 17) % 650);
      const stock = (i % 25 === 0) ? 0 : 5 + ((i * 7) % 45);
      const badge = badges[i % badges.length];

      products.push({
        id: id++,
        name: productName,
        category: config.category,
        price: price,
        originalPrice: originalPrice,
        rating: rating > 5.0 ? 5.0 : rating,
        reviewsCount: reviewsCount,
        stock: stock,
        badge: badge,
        image: img,
        gallery: [img, nextImg],
        description: `Precision-crafted ${config.category.toLowerCase()} engineered with premium materials, industry-leading performance, and the highest standard of durability.`,
        features: [
          `Engineered for premium longevity & precision`,
          `Includes manufacturer warranty & Hanzla Store guarantee`,
          `Express 2-day priority insured delivery available`,
          `30-day money-back satisfaction policy`
        ],
        specs: {
          ...config.baseSpecs,
          "Model Code": `HNZ-${config.category.substring(0,3).toUpperCase()}-${id}`,
          "Stock Availability": stock > 0 ? `${stock} Units Ready to Ship` : "Sold Out"
        },
        reviews: [
          { author: "Hamza K.", rating: 5, date: "2026-09-18", comment: "Outstanding build quality and luxurious feel. Exceeded all my expectations!" },
          { author: "Bilal S.", rating: 5, date: "2026-09-14", comment: "Fast shipping and 100% authentic product. Highly recommended store." }
        ]
      });
    }
  });

  return products;
}

const INITIAL_PRODUCTS = generate1000Products();

// Available store discount coupons
const STORE_COUPONS = {
  "HANZLA25": { discountPercent: 25, description: "25% Exclusive Hanzla VIP Discount" },
  "SAVE20": { discountPercent: 20, description: "20% Storewide Discount" },
  "WELCOME10": { discountPercent: 10, description: "10% Welcome Discount" },
  "LUCKY30": { discountPercent: 30, description: "30% Spin-to-Win Lucky Prize!" },
  "VIP50": { discountPercent: 50, description: "50% Grand Jackpot Discount!" }
};

// Multi-Currency exchange definitions (USD base)
const STORE_CURRENCIES = {
  "USD": { symbol: "$", rate: 1.0, format: "en-US", name: "US Dollar" },
  "PKR": { symbol: "₨ ", rate: 280.0, format: "en-PK", name: "Pakistani Rupee" },
  "EUR": { symbol: "€", rate: 0.92, format: "de-DE", name: "Euro" },
  "GBP": { symbol: "£", rate: 0.79, format: "en-GB", name: "British Pound" },
  "AED": { symbol: "AED ", rate: 3.67, format: "ar-AE", name: "UAE Dirham" }
};
