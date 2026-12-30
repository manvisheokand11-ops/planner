import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/db.js';
import { decryptCredential, encryptCredential } from '../src/config/firebase.js';
import { UserModel } from '../src/models/User.js';
import { ensureSeedData } from '../src/seed/seedDemo.js';

let mongod: MongoMemoryServer | null = null;
const app = createApp();

const TEST_ADMIN_EMAIL = 'manvi.test@planner.studio';
const TEST_ADMIN_USERNAME = 'manvi_admin';
const TEST_ADMIN_PASS = 'ManviPrivate9';

let adminToken = '';
let managerToken = '';
let creatorToken = '';
let visaClientToken = '';
let finemarkClientToken = '';

before(async () => {
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await connectDatabase(uri);
  await ensureSeedData();
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

describe('PLANNER MERN Stack Integration & Security Suite', () => {
  it('requires initial Super Admin setup when no admin exists, validates password match & strength, and blocks second Super Admin registration', async () => {
    const initialUsers = await UserModel.find({});
    assert.equal(initialUsers.length, 0);

    const statusBefore = await request(app).get('/api/auth/setup-status');
    assert.equal(statusBefore.status, 200);
    assert.equal(statusBefore.body.needsSetup, true);

    // Mismatched confirm password rejected
    const mismatchRes = await request(app)
      .post('/api/auth/setup-super-admin')
      .send({
        email: TEST_ADMIN_EMAIL,
        password: TEST_ADMIN_PASS,
        confirmPassword: 'DifferentPassword9',
        full_name: 'Manvi',
        username: TEST_ADMIN_USERNAME,
      });
    assert.equal(mismatchRes.status, 400);

    // Weak password rejected
    const weakRes = await request(app)
      .post('/api/auth/setup-super-admin')
      .send({
        email: TEST_ADMIN_EMAIL,
        password: 'weak',
        confirmPassword: 'weak',
        full_name: 'Manvi',
        username: TEST_ADMIN_USERNAME,
      });
    assert.equal(weakRes.status, 400);

    // Complete initial setup for Manvi
    const setupRes = await request(app)
      .post('/api/auth/setup-super-admin')
      .send({
        email: TEST_ADMIN_EMAIL,
        password: TEST_ADMIN_PASS,
        confirmPassword: TEST_ADMIN_PASS,
        full_name: 'Manvi',
        username: TEST_ADMIN_USERNAME,
      });
    assert.equal(setupRes.status, 201);
    assert.ok(setupRes.body.token);
    assert.equal(setupRes.body.user.full_name, 'Manvi');
    assert.equal(setupRes.body.user.username, TEST_ADMIN_USERNAME);
    assert.equal(setupRes.body.user.role, 'super_admin');
    assert.equal(setupRes.body.user.passwordHash, undefined);
    adminToken = setupRes.body.token;

    const statusAfter = await request(app).get('/api/auth/setup-status');
    assert.equal(statusAfter.status, 200);
    assert.equal(statusAfter.body.needsSetup, false);

    // Second Super Admin setup attempt is permanently blocked
    const secondSetup = await request(app)
      .post('/api/auth/setup-super-admin')
      .send({
        email: 'another.admin@outside.test',
        password: TEST_ADMIN_PASS,
        confirmPassword: TEST_ADMIN_PASS,
        full_name: 'Intruder',
        username: 'intruder_admin',
      });
    assert.equal(secondSetup.status, 403);

    // Public unrestricted signup is blocked
    const publicSignup = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'stranger@outside.test',
        full_name: 'Uninvited Stranger',
        password: 'StrangerPass9',
      });
    assert.equal(publicSignup.status, 403);

    // Can log in with both username (manvi_admin) and email
    const loginByUsername = await request(app)
      .post('/api/auth/login')
      .send({ identifier: TEST_ADMIN_USERNAME, password: TEST_ADMIN_PASS });
    assert.equal(loginByUsername.status, 200);
    assert.ok(loginByUsername.body.token);

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: TEST_ADMIN_EMAIL, password: 'WrongPassword' });
    assert.equal(badLogin.status, 401);

    // Even Super Admin cannot create a second super_admin via /api/users
    const secondAdminUser = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'second.admin@planner.test',
        full_name: 'Second Admin',
        role: 'super_admin',
        password: 'SecondAdmin9',
      });
    assert.equal(secondAdminUser.status, 403);
  });

  it('allows only Super Admin Manvi to create individual users, prevents duplicate emails, and supports invite activation', async () => {
    // 1. Create Company Manager
    const mgrRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'manager.real@planner.test',
        full_name: 'Priya Sharma',
        role: 'company_manager',
        assigned_company_ids: ['comp-visa-nation', 'comp-finemark'],
        password: 'ManagerUnique#2026',
      });
    assert.equal(mgrRes.status, 201);
    assert.equal(mgrRes.body.user.created_by_admin, true);

    // 2. Create Team Member (invited without password -> activates via /api/auth/register)
    const teamInviteRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'member.real@planner.test',
        full_name: 'Rohan Verma',
        role: 'team_member',
        assigned_company_ids: ['comp-visa-nation', 'comp-finemark'],
      });
    assert.equal(teamInviteRes.status, 201);
    assert.equal(teamInviteRes.body.user.status, 'invited');

    const activateRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'member.real@planner.test',
        full_name: 'Rohan Verma',
        password: 'MemberPersonal#2026',
      });
    assert.equal(activateRes.status, 200);
    assert.equal(activateRes.body.user.status, 'active');
    creatorToken = activateRes.body.token;

    // 3. Create Visa Nation Client & FineMark Client with distinct credentials
    const visaRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'visa.client@visanation.test',
        full_name: 'Visa Nation Client',
        role: 'client',
        assigned_company_ids: ['comp-visa-nation'],
        password: 'VisaClientPass#2026',
      });
    assert.equal(visaRes.status, 201);

    const fmRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'finemark.client@finemark.test',
        full_name: 'FineMark Client',
        role: 'client',
        assigned_company_ids: ['comp-finemark'],
        password: 'FineMarkClient#2026',
      });
    assert.equal(fmRes.status, 201);

    // Duplicate email rejected cleanly
    const dupRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'visa.client@visanation.test',
        full_name: 'Duplicate User',
        role: 'client',
        assigned_company_ids: ['comp-visa-nation'],
        password: 'AnotherPass#2026',
      });
    assert.equal(dupRes.status, 409);

    // Non-admins blocked from creating or modifying user accounts
    const mgrLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'manager.real@planner.test', password: 'ManagerUnique#2026' });
    assert.equal(mgrLogin.status, 200);
    managerToken = mgrLogin.body.token;

    const mgrAttempt = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        email: 'rogue2@planner.test',
        full_name: 'Unauthorized Create',
        role: 'team_member',
        password: 'RoguePass#2026',
      });
    assert.equal(mgrAttempt.status, 403);

    const visaLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'visa.client@visanation.test', password: 'VisaClientPass#2026' });
    assert.equal(visaLogin.status, 200);
    visaClientToken = visaLogin.body.token;

    const fmLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'finemark.client@finemark.test', password: 'FineMarkClient#2026' });
    assert.equal(fmLogin.status, 200);
    finemarkClientToken = fmLogin.body.token;

    const clientAttempt = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${visaClientToken}`)
      .send({
        email: 'rogue@planner.studio',
        full_name: 'Rogue User',
        role: 'super_admin',
        password: 'RoguePass#2026',
      });
    assert.equal(clientAttempt.status, 403);
  });

  it('enforces strict client-specific data isolation across bootstrap and REST routes', async () => {
    const visaBootstrap = await request(app)
      .get('/api/bootstrap')
      .set('Authorization', `Bearer ${visaClientToken}`);
    assert.equal(visaBootstrap.status, 200);
    assert.deepEqual(
      visaBootstrap.body.clients.map((c: { id: string }) => c.id),
      ['comp-visa-nation']
    );
    assert.ok(
      visaBootstrap.body.posts.every((p: { client_id: string }) => p.client_id === 'comp-visa-nation')
    );
    assert.ok(
      visaBootstrap.body.invoices.every(
        (i: { company_id: string }) => i.company_id === 'comp-visa-nation'
      )
    );
    assert.equal(visaBootstrap.body.tasks.length, 0);

    // FineMark client tries to read Visa Nation posts explicitly
    const crossRead = await request(app)
      .get('/api/posts?client_id=comp-visa-nation')
      .set('Authorization', `Bearer ${finemarkClientToken}`);
    assert.equal(crossRead.status, 403);

    // FineMark client tries to approve Visa Nation post
    const crossReview = await request(app)
      .post('/api/posts/post-vn-1/review')
      .set('Authorization', `Bearer ${finemarkClientToken}`)
      .send({ decision: 'approved', comment: 'Should be blocked' });
    assert.equal(crossReview.status, 403);

    // Client cannot create posts or tasks
    const clientCreatePost = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${visaClientToken}`)
      .send({
        client_id: 'comp-visa-nation',
        caption: 'Unauthorized client draft',
        platforms: ['instagram'],
      });
    assert.equal(clientCreatePost.status, 403);
  });

  it('supports end-to-end post creation, approval lock, client review, tasks, and billing payments', async () => {
    // 1. Create post as Team Member
    const createPost = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({
        client_id: 'comp-visa-nation',
        title: 'May Intake Checklist Carousel',
        caption: 'Verify passport validity and transcripts early.',
        hashtags: ['#VisaNation', '#StudyAbroad'],
        platforms: ['instagram', 'linkedin'],
        content_format: 'carousel',
        scheduled_at: '2026-12-28T10:00:00.000Z',
        requires_client_approval: true,
      });
    assert.equal(createPost.status, 201);
    const createdPostId = createPost.body.post.id as string;

    // 2. Attempt publishing before approval -> blocked
    const prematurePublish = await request(app)
      .patch(`/api/posts/${createdPostId}`)
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({ status: 'published' });
    assert.equal(prematurePublish.status, 400);

    // 3. Submit to client approval & review as Visa Nation Client
    const submitRes = await request(app)
      .post(`/api/posts/${createdPostId}/submit`)
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({ comment: 'Ready for client check' });
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.body.post.status, 'pending_approval');

    const approveRes = await request(app)
      .post(`/api/posts/${createdPostId}/review`)
      .set('Authorization', `Bearer ${visaClientToken}`)
      .send({ decision: 'approved', comment: 'Approved by Visa Nation Client' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.post.status, 'scheduled');
    assert.ok(approveRes.body.post.approval_history.length >= 2);

    // 4. Task creation & comment
    const createTask = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        client_id: 'comp-finemark',
        title: 'Export Brighton Vertical Reel',
        priority: 'high',
      });
    assert.equal(createTask.status, 201);
    const taskId = createTask.body.task.id as string;

    const addComment = await request(app)
      .post(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({ body: 'Exporting 1080x1920 MP4 now.' });
    assert.equal(addComment.status, 201);
    assert.equal(addComment.body.task.comments.length, 1);

    // 5. Invoice payment automatically transitions status to paid
    const paymentRes = await request(app)
      .post('/api/billing/inv-vn-1/payments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 2200, method: 'Bank Transfer', reference: 'TX-9910' });
    assert.equal(paymentRes.status, 201);
    assert.equal(paymentRes.body.invoice.status, 'paid');
  });

  it('supports password reset flow and honest Cloudinary/AI config responses', async () => {
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'member.real@planner.test' });
    assert.equal(forgotRes.status, 200);
    const resetToken = forgotRes.body.reset_token_preview as string;
    assert.ok(resetToken);

    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: resetToken, password: 'NewTeamPassword@2026' });
    assert.equal(resetRes.status, 200);

    const loginNew = await request(app)
      .post('/api/auth/login')
      .send({ email: 'member.real@planner.test', password: 'NewTeamPassword@2026' });
    assert.equal(loginNew.status, 200);

    // AI status endpoint
    const aiStatus = await request(app)
      .get('/api/ai-ideas/status')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(aiStatus.status, 200);
    assert.equal(typeof aiStatus.body.configured, 'boolean');

    // Cloudinary upload without Cloudinary creds returns explicit 503 (never fake URL)
    const uploadRes = await request(app)
      .post('/api/media/upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('client_id', 'comp-visa-nation')
      .attach('file', Buffer.from('fake image bytes'), {
        filename: 'test.png',
        contentType: 'image/png',
      });
    assert.equal(uploadRes.status, 503);
    assert.match(uploadRes.body.error, /Firebase Storage|Cloudinary/i);
  });

  it('encrypts Firebase credentials, enforces RBAC on integrations, and blocks fake Firebase logins', async () => {
    const sampleKey = '-----BEGIN PRIVATE KEY-----\nTESTKEY123\n-----END PRIVATE KEY-----';
    const encrypted = encryptCredential(sampleKey);
    assert.notEqual(encrypted, sampleKey);
    assert.equal(decryptCredential(encrypted), sampleKey);

    const statusRes = await request(app)
      .get('/api/integrations/firebase/status')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(statusRes.status, 200);
    assert.equal(typeof statusRes.body.configured, 'boolean');
    assert.equal(typeof statusRes.body.authReady, 'boolean');

    // Non-admin client cannot verify or connect Firebase
    const clientVerify = await request(app)
      .post('/api/integrations/firebase/verify')
      .set('Authorization', `Bearer ${visaClientToken}`)
      .send({});
    assert.equal(clientVerify.status, 403);

    // Admin verify with invalid credentials fails honestly (never simulates Connected)
    const adminVerify = await request(app)
      .post('/api/integrations/firebase/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        project_id: 'invalid-project',
        client_email: 'invalid@invalid.iam.gserviceaccount.com',
        private_key: 'invalid-key',
      });
    assert.equal(adminVerify.status, 400);

    // Firebase token exchange rejects when Firebase Admin SDK is not configured
    const fbLogin = await request(app)
      .post('/api/auth/firebase')
      .send({ idToken: 'fake-firebase-id-token-payload-test' });
    assert.notEqual(fbLogin.status, 200);
  });
});
