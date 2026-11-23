# HANZLA.DEV 2.0
> **Engineering Ideas. Building the Future.**

A world-class personal technology brand, portfolio, and Content Management System built with a zero-slop engineering design system, full persistence, enterprise security, and 100% free-tier deployment compatibility.

---

## 🌟 Key Architecture & Upgrades

### 1. Unified Production Backend Engine
- **Full-Stack Node.js + Express with Vite React**: Unified single engine running on port 3000 (`server.ts`).
- **Atomic Disk Persistence**: High-throughput atomic file writes (`data/portfolio_db.json`) ensuring zero database corruption.
- **Media Asset Manager**: Secure disk storage in `public/uploads/` with mime-type checking, extension sanitization, and **accidental deletion protection** (prevents deleting images active in profile or projects).
- **Security Hardening**:
  - Brute-force protection with IP rate limiting (locks out after 5 consecutive failed attempts for 15 minutes).
  - PBKDF2 / SHA-512 salted password hashing.
  - Security headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `X-XSS-Protection`, `Referrer-Policy`.
  - Insecure default credentials advisory banner in the admin interface.
  - Anti-spam honeypot on public contact inquiries.

### 2. Design System & Typography
- **Headings & Display**: **Sora** (`font-display`, `font-heading`) — clean, modern, and structural.
- **Body & UI**: **Inter** (`font-sans`) — subpixel-antialiased, neutral, and readable.
- **Code & Technical Telemetry**: **JetBrains Mono** (`font-mono`) — slashed zero ligatures, high-contrast monospace.
- **Visuals**: OLED black canvas (`#030712`), deep navy card surfaces (`#0a0f1d`), ambient cyan (`#06b6d4`) and purple (`#a855f7`) accents, glassmorphism, and cyber grid matrix.
- **Authenticity Policy**: Zero fabricated performance metrics, zero fake testimonials, and zero artificial claims.

### 3. Complete Public Sections
1. **Hero**: Headline, dynamic rotating specialization keywords, availability status, authentic telemetry monitor, and key metrics.
2. **About**: Engineering journey, core architectural values, and social links.
3. **Skills**: Categorized toolchain with proficiency sliders, icons, and descriptions.
4. **Projects**: Category filter, GitHub & live demo links, and an interactive **Case Study Modal** with high-resolution imagery and system metrics.
5. **Experience**: Career trajectory timeline with deliverables and tech stack tags.
6. **Education**: Degrees, CGPA/honors, and academic thesis descriptions.
7. **Certifications**: Industry accreditations with credential ID and verification URLs.
8. **Achievements**: Authentic hackathon victories, publications, and awards.
9. **Services**: Specialized capabilities, deliverables checklists, and starting rates.
10. **Testimonials**: Authentic peer recommendations (safely hidden if empty).
11. **Contact**: Working message submission with anti-spam honeypot and inbox integration.
12. **Footer**: Custom copyright, system status indicator, and quick links.

---

## 🚀 How to Run & Download

### A. Download Your Code
- **Option 1 (AI Studio Export)**: In the AI Studio interface, click **Export** or **Download as ZIP** in the top menu to download the entire repository onto your laptop.
- **Option 2 (Portfolio Backup Export)**: Log into the Admin CMS at `#admin` > go to **Backup & Restore** > click **Download JSON Backup**. This exports all your profile, projects, skills, and configuration in one portable JSON file.

### B. Local Development Setup
```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev

# 3. Access in browser
# Website: http://localhost:3000
# Admin CMS: http://localhost:3000#admin
```

#### Default Admin Credentials:
- **Username**: `admin`
- **Password**: `admin1234`
*(Change immediately in Admin Security before production deployment)*

### C. Running Automated Tests
```bash
node tests/test_portfolio.mjs
```
*Executes all 12 automated test suites: Public API, Admin Auth, Token Security, Profile CRUD, Project Duplicate, Skills CRUD, Media Uploads, Contact Form, Settings Customizer, Backup Export, Security Headers, and Media Deletion Safeguards.*

---

## 🌐 Free-Tier Production Deployment Options

You can deploy HANZLA.DEV for free using any of these modern providers:

### Option 1: Render.com (Web Service - Free Tier)
1. Push this project to your GitHub repository.
2. Sign in to [Render](https://render.com) and create a new **Web Service**.
3. Set:
   - **Environment**: `Node`
   - **Build Command**: `npm run build`
   - **Start Command**: `npm start`
4. In Environment Variables, set:
   - `NODE_ENV`: `production`
   - `PORT`: `3000`
5. Note: Render free tier spins down after 15 minutes of inactivity and wakes on request (~30s cold start).

### Option 2: Railway.app / Fly.io (Free / Low-Cost Tier)
- Continuous deployment directly from your GitHub repository.
- Persistent volume support for `/app/data` and `/app/public/uploads` so uploads and custom database changes survive redeployments.

### Option 3: VPS (DigitalOcean / Hetzner / Oracle Cloud Free Tier)
- Run with Node.js and PM2:
  ```bash
  npm run build
  pm2 start server.ts --name "hanzla-dev" --interpreter tsx
  ```
- Configure Nginx as a reverse proxy with Let's Encrypt SSL certificate for free HTTPS on your custom domain (`hanzla.dev`).

---

## 🔒 Security Best Practices
- Update admin credentials from `admin1234` in the Admin Dashboard immediately.
- Sensitive environment variables are kept in `.env` and never exposed to client-side bundles.
- Anti-spam honeypot prevents automated bot submissions without requiring paid CAPTCHA services.
- Media deletion safeguards prevent removing assets currently active across live projects or profile cards.
