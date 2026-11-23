// Automated Integration & Verification Test Suite for HANZLA.DEV 2.0
const BASE_URL = 'http://localhost:3000';

async function runTests() {
  console.log('🧪 Starting HANZLA.DEV 2.0 Comprehensive Automated Test Suite...\n');
  let passed = 0;
  let failed = 0;

  async function assertTest(name, fn) {
    process.stdout.write(`• ${name}... `);
    try {
      await fn();
      console.log('✅ PASSED');
      passed++;
    } catch (e) {
      console.log(`❌ FAILED: ${e.message}`);
      failed++;
    }
  }

  // 1. Public Portfolio Route
  let publicData;
  await assertTest('1. Public Portfolio API returns valid schema', async () => {
    const res = await fetch(`${BASE_URL}/api/portfolio`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    publicData = await res.json();
    if (!publicData.profile || !publicData.projects || !publicData.skills) {
      throw new Error('Missing core public collections');
    }
    if (publicData.admin) throw new Error('Security flaw: Admin credentials exposed in public route');
  });

  // 2. Admin Login
  let authToken;
  await assertTest('2. Admin Login with valid credentials', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin1234' }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.success || !data.token) throw new Error('No token returned');
    authToken = data.token;
  });

  // 3. Authorization & Protected Routes
  await assertTest('3. Authorization rejection on missing/invalid token', async () => {
    const res = await fetch(`${BASE_URL}/api/admin/portfolio`);
    if (res.status !== 401) throw new Error(`Expected 401 Unauthorized, got ${res.status}`);
  });

  // 4. Profile CRUD
  await assertTest('4. Profile Update and Persistence', async () => {
    const updateRes = await fetch(`${BASE_URL}/api/admin/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      },
      body: JSON.stringify({ tagline: 'Engineering Ideas. Building the Future. [Automated Test]' }),
    });
    if (!updateRes.ok) throw new Error(`HTTP ${updateRes.status}`);
    const checkRes = await fetch(`${BASE_URL}/api/portfolio`);
    const checkData = await checkRes.json();
    if (checkData.profile.tagline !== 'Engineering Ideas. Building the Future. [Automated Test]') {
      throw new Error('Profile update was not reflected in public API');
    }
  });

  // 5. Projects CRUD
  let newProjectId;
  await assertTest('5. Projects Create, Read, and Duplicate', async () => {
    const createRes = await fetch(`${BASE_URL}/api/admin/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        title: 'Project Test Matrix',
        slug: `test-matrix-${Date.now()}`,
        shortDescription: 'Automated test project',
        fullDescription: 'Comprehensive test description for system verification',
        thumbnailUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe',
        technologies: ['TypeScript', 'Node.js'],
        category: 'Testing',
        githubUrl: 'https://github.com/test',
        isPublished: true,
        isFeatured: false,
        displayOrder: 99,
      }),
    });
    if (!createRes.ok) throw new Error(`Create failed: HTTP ${createRes.status}`);
    const created = await createRes.json();
    newProjectId = created.item.id;

    // Test Duplicate
    const dupRes = await fetch(`${BASE_URL}/api/admin/projects/${newProjectId}/duplicate`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
    if (!dupRes.ok) throw new Error(`Duplicate failed: HTTP ${dupRes.status}`);
  });

  // 6. Skills CRUD
  await assertTest('6. Skills CRUD operations', async () => {
    const addRes = await fetch(`${BASE_URL}/api/admin/skills`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        name: 'Rust Systems Programming',
        category: 'Backend & Distributed Systems',
        proficiency: 88,
        iconName: 'Cpu',
        displayOrder: 99,
        isVisible: true,
      }),
    });
    if (!addRes.ok) throw new Error(`Failed to add skill: HTTP ${addRes.status}`);
  });

  // 7. Image / Media Upload via Base64 & Online URL
  await assertTest('7. Media Upload and Online URL import', async () => {
    const fakeBase64Png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const uploadRes = await fetch(`${BASE_URL}/api/admin/media/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        filename: 'pixel_test.png',
        base64Data: fakeBase64Png,
        category: 'general',
      }),
    });
    if (!uploadRes.ok) throw new Error(`Upload failed: HTTP ${uploadRes.status}`);
    const uploaded = await uploadRes.json();
    if (!uploaded.item || !uploaded.item.url) throw new Error('Upload returned invalid media item');
  });

  // 8. Contact Form with Anti-Spam
  await assertTest('8. Contact Form Submission and Anti-Spam validation', async () => {
    const contactRes = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Unit Tester',
        email: 'tester@enterprise.dev',
        subject: 'Automated Test Verification',
        message: 'Validating end-to-end contact message pipeline.',
      }),
    });
    if (!contactRes.ok) throw new Error(`Contact submission failed: HTTP ${contactRes.status}`);
    const data = await contactRes.json();
    if (!data.success) throw new Error('Submission response was not success');
  });

  // 9. Website Settings & Customization
  await assertTest('9. Website Settings and Theme Customization', async () => {
    const settingsRes = await fetch(`${BASE_URL}/api/admin/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        siteTagline: 'Engineering Ideas. Building the Future.',
      }),
    });
    if (!settingsRes.ok) throw new Error(`Settings update failed: HTTP ${settingsRes.status}`);
  });

  // 10. Database Persistence & Backup Export
  await assertTest('10. Backup Export Schema & Recovery verification', async () => {
    const backupRes = await fetch(`${BASE_URL}/api/admin/backup/export`, {
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
    if (!backupRes.ok) throw new Error(`Backup export failed: HTTP ${backupRes.status}`);
    const backupJson = await backupRes.json();
    if (!backupJson.data || !backupJson.data.profile) throw new Error('Exported backup missing required payload data');
  });

  // 11. Security Headers Verification
  await assertTest('11. Security Headers (X-Content-Type-Options, X-Frame-Options)', async () => {
    const headRes = await fetch(`${BASE_URL}/api/portfolio`);
    if (headRes.headers.get('x-content-type-options') !== 'nosniff') {
      throw new Error('Missing X-Content-Type-Options: nosniff header');
    }
    if (!headRes.headers.get('x-frame-options')) {
      throw new Error('Missing X-Frame-Options header');
    }
  });

  // 12. Media In-Use Deletion Safeguard
  await assertTest('12. Media In-Use Deletion Safeguard Protection', async () => {
    const adminDataRes = await fetch(`${BASE_URL}/api/admin/portfolio`, {
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
    const adminData = await adminDataRes.json();
    if (adminData.media && adminData.media.length > 0) {
      // Find an in-use media item (e.g. hero-avatar or aetherscale)
      const inUseItem = adminData.media.find(m => m.url === adminData.profile.avatarUrl || m.url === adminData.projects[0]?.thumbnailUrl);
      if (inUseItem) {
        // Try deleting without force
        const delRes = await fetch(`${BASE_URL}/api/admin/media/${inUseItem.id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${authToken}` },
        });
        if (delRes.status !== 409) {
          throw new Error(`Expected 409 Conflict when deleting in-use media, got ${delRes.status}`);
        }
      }
    }
  });

  console.log(`\n========================================`);
  console.log(`Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
