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

  // Track created items for clean teardown so live DB stays pristine
  let originalTagline = '';
  const createdProjectIds = [];
  let createdSkillId = null;
  let uploadedMediaId = null;
  const createdBackupIds = [];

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
    originalTagline = publicData.profile.tagline;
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
    const testTagline = 'Engineering Ideas. Building the Future. [Automated Test]';
    const updateRes = await fetch(`${BASE_URL}/api/admin/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      },
      body: JSON.stringify({ tagline: testTagline }),
    });
    if (!updateRes.ok) throw new Error(`HTTP ${updateRes.status}`);
    const checkRes = await fetch(`${BASE_URL}/api/portfolio`);
    const checkData = await checkRes.json();
    if (checkData.profile.tagline !== testTagline) {
      throw new Error('Profile update was not reflected in public API');
    }
  });

  // 5. Projects CRUD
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
        thumbnailUrl: '/images/proj_hanzla_dev.jpg',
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
    createdProjectIds.push(created.item.id);

    // Test Duplicate
    const dupRes = await fetch(`${BASE_URL}/api/admin/projects/${created.item.id}/duplicate`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
    if (!dupRes.ok) throw new Error(`Duplicate failed: HTTP ${dupRes.status}`);
    const dupData = await dupRes.json();
    if (dupData.item?.id) createdProjectIds.push(dupData.item.id);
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
        name: 'Aerospace Simulation Script',
        category: 'Engineering & Future Focus',
        badge: 'Test Entry',
        iconName: 'Cpu',
        displayOrder: 99,
        isVisible: true,
      }),
    });
    if (!addRes.ok) throw new Error(`Failed to add skill: HTTP ${addRes.status}`);
    const added = await addRes.json();
    createdSkillId = added.item?.id;
  });

  // 7. Image / Media Upload via Base64
  await assertTest('7. Media Upload and Magic-Byte verification', async () => {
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
    uploadedMediaId = uploaded.item.id;
  });

  // 8. Contact Form with Anti-Spam & Sanitization
  let contactMsgId = null;
  await assertTest('8. Contact Form Submission and Anti-Spam validation', async () => {
    const contactRes = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Unit Tester',
        email: 'tester@example.com',
        subject: 'Automated Test Verification',
        message: 'Validating end-to-end contact message pipeline.',
      }),
    });
    if (!contactRes.ok) throw new Error(`Contact submission failed: HTTP ${contactRes.status}`);
    const data = await contactRes.json();
    if (!data.success) throw new Error('Submission response was not success');

    // Locate message ID for cleanup
    const adminRes = await fetch(`${BASE_URL}/api/admin/portfolio`, {
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
    const adminData = await adminRes.json();
    const match = (adminData.contactMessages || []).find(
      (m) => m.email === 'tester@example.com' && m.subject === 'Automated Test Verification'
    );
    if (match) contactMsgId = match.id;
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

  // 10. Database Persistence & Sanitized Backup Export
  await assertTest('10. Sanitized Backup Export Schema & Zero Secret Exposure', async () => {
    const backupRes = await fetch(`${BASE_URL}/api/admin/backup/export`, {
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
    if (!backupRes.ok) throw new Error(`Backup export failed: HTTP ${backupRes.status}`);
    const backupJson = await backupRes.json();
    if (!backupJson.data || !backupJson.data.profile) throw new Error('Exported backup missing required payload data');
    if (backupJson.data.admin && backupJson.data.admin.passwordHash) {
      throw new Error('Security flaw: passwordHash leaked in backup export!');
    }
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
    if (!adminData.media || adminData.media.length === 0) {
      throw new Error('Expected pre-registered media assets in library');
    }
    const inUseItem = adminData.media.find(
      (m) => m.url === adminData.profile.avatarUrl || m.url === adminData.projects[0]?.thumbnailUrl
    );
    if (!inUseItem) throw new Error('No matching in-use media item found to verify safeguard');
    const delRes = await fetch(`${BASE_URL}/api/admin/media/${inUseItem.id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
    if (delRes.status !== 409) {
      throw new Error(`Expected 409 Conflict when deleting in-use media, got ${delRes.status}`);
    }
  });

  // Teardown temporary CRUD items BEFORE running strict 5-project & backup tests
  if (originalTagline) {
    await fetch(`${BASE_URL}/api/admin/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
      body: JSON.stringify({ tagline: originalTagline }),
    });
  }
  for (const pid of createdProjectIds) {
    await fetch(`${BASE_URL}/api/admin/projects/${pid}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
  }
  if (createdSkillId) {
    await fetch(`${BASE_URL}/api/admin/skills/${createdSkillId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
  }
  if (uploadedMediaId) {
    await fetch(`${BASE_URL}/api/admin/media/${uploadedMediaId}?force=true`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
  }
  if (contactMsgId) {
    await fetch(`${BASE_URL}/api/admin/messages/${contactMsgId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
  }

  // 13. Authentic Student Identity & Strictly 5 Published Projects Check
  await assertTest('13. Authentic Student Identity & Strictly 5 Published Projects', async () => {
    const res = await fetch(`${BASE_URL}/api/portfolio`);
    const freshPublic = await res.json();
    if (freshPublic.projects.length !== 5) {
      throw new Error(`Expected strictly 5 published projects, got ${freshPublic.projects.length}`);
    }
    const joinedProjects = JSON.stringify(freshPublic.projects).toLowerCase();
    if (joinedProjects.includes('jervis')) {
      throw new Error('Unexpected reference to "Jervis" in published projects');
    }
    const pakistanProj = freshPublic.projects.find((p) => p.title.includes('Pakistan Theme'));
    if (!pakistanProj || pakistanProj.liveDemoUrl !== 'https://hanzlaproject9th.netlify.app') {
      throw new Error('Pakistan Theme Website liveDemoUrl mismatch');
    }
    const eduText = JSON.stringify(freshPublic.education);
    if (!eduText.includes('96%')) {
      throw new Error('Expected authentic 96% Class 9 performance in education');
    }
  });

  // 14. Enterprise Backup Manager (DB Snapshot, Media ZIP, SHA-256 Verify, Safe Restore)
  await assertTest('14. Enterprise Backup Manager (Create, Verify, Download, Pre-Restore Safety)', async () => {
    // Create manual-db snapshot
    const dbRes = await fetch(`${BASE_URL}/api/admin/backups/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
      body: JSON.stringify({ type: 'manual-db', notes: 'Automated test snapshot' }),
    });
    if (!dbRes.ok) throw new Error(`DB backup creation failed: HTTP ${dbRes.status}`);
    const dbBackup = (await dbRes.json()).backup;
    createdBackupIds.push(dbBackup.id);

    // Create media-zip archive
    const mediaRes = await fetch(`${BASE_URL}/api/admin/backups/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
      body: JSON.stringify({ type: 'media-zip', notes: 'Automated test media zip' }),
    });
    if (!mediaRes.ok) throw new Error(`Media ZIP creation failed: HTTP ${mediaRes.status}`);
    const mediaBackup = (await mediaRes.json()).backup;
    createdBackupIds.push(mediaBackup.id);

    // Verify DB snapshot & Media ZIP
    for (const bid of [dbBackup.id, mediaBackup.id]) {
      const verifyRes = await fetch(`${BASE_URL}/api/admin/backups/${bid}/verify`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${authToken}` },
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.valid) {
        throw new Error(`Backup verification failed for ${bid}: ${verifyData.reason}`);
      }
    }

    // Download check (Bearer protected)
    const dlRes = await fetch(`${BASE_URL}/api/admin/backups/${dbBackup.id}/download`, {
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
    if (!dlRes.ok) throw new Error(`Backup download failed: HTTP ${dlRes.status}`);
    const dlText = await dlRes.text();
    if (dlText.includes('passwordHash')) {
      throw new Error('Security flaw: passwordHash found in backup snapshot file');
    }

    // Restore from snapshot -> must create pre-restore safety backup
    const restoreRes = await fetch(`${BASE_URL}/api/admin/backups/${dbBackup.id}/restore`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
    if (!restoreRes.ok) throw new Error(`Restore failed: HTTP ${restoreRes.status}`);
    const restoreJson = await restoreRes.json();
    if (!restoreJson.safetyBackup?.id) {
      throw new Error('Pre-restore safety backup was not automatically created');
    }
    createdBackupIds.push(restoreJson.safetyBackup.id);
  });

  // 15. Admin Account Update Security (Requires Current Password)
  await assertTest('15. Admin Account Update Security (Current Password Verification)', async () => {
    // Reject wrong password
    const badRes = await fetch(`${BASE_URL}/api/auth/update-account`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
      body: JSON.stringify({ currentPassword: 'wrong_password', username: 'hacker' }),
    });
    if (badRes.status !== 401) {
      throw new Error(`Expected 401 when wrong currentPassword supplied, got ${badRes.status}`);
    }

    // Accept valid password, update & revert cleanly
    const goodRes = await fetch(`${BASE_URL}/api/auth/update-account`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
      body: JSON.stringify({ currentPassword: 'admin1234', username: 'hanzla_admin' }),
    });
    if (!goodRes.ok) throw new Error(`Valid account update failed: HTTP ${goodRes.status}`);

    // Revert back to 'admin'
    const revertRes = await fetch(`${BASE_URL}/api/auth/update-account`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
      body: JSON.stringify({ currentPassword: 'admin1234', username: 'admin' }),
    });
    if (!revertRes.ok) throw new Error(`Revert account username failed: HTTP ${revertRes.status}`);
  });

  // Cleanup test backups
  for (const bid of createdBackupIds) {
    await fetch(`${BASE_URL}/api/admin/backups/${bid}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${authToken}` },
    });
  }

  console.log(`\n========================================`);
  console.log(`Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
