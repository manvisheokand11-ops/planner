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

let adminToken = '';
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
  it('stores bcrypt password hashes in MongoDB and strips passwordHash from API responses', async () => {
    const rawUser = await UserModel.findOne({ email: 'admin@planner.studio' }).select('+passwordHash');
    assert.ok(rawUser);
    assert.ok(rawUser.passwordHash.startsWith('$2'));
    assert.notEqual(rawUser.passwordHash, 'Admin@123!');

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@planner.studio', password: 'WrongPassword' });
    assert.equal(badLogin.status, 401);

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@planner.studio', password: 'Admin@123!' });
    assert.equal(adminLogin.status, 200);
    assert.ok(adminLogin.body.token);
    assert.equal(adminLogin.body.user.passwordHash, undefined);
    adminToken = adminLogin.body.token;

    const creatorLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'creator@planner.studio', password: 'Team@123!' });
    assert.equal(creatorLogin.status, 200);
    creatorToken = creatorLogin.body.token;

    const visaLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'client.visa@planner.studio', password: 'Client@123!' });
    assert.equal(visaLogin.status, 200);
    visaClientToken = visaLogin.body.token;

    const fmLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'client.finemark@planner.studio', password: 'Client@123!' });
    assert.equal(fmLogin.status, 200);
    finemarkClientToken = fmLogin.body.token;
  });

  it('enforces Admin-created user accounts and blocks non-admins from creating users', async () => {
    const clientAttempt = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${visaClientToken}`)
      .send({
        email: 'rogue@planner.studio',
        full_name: 'Rogue User',
        role: 'super_admin',
      });
    assert.equal(clientAttempt.status, 403);

    const createdRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'new.client@visanation.test',
        full_name: 'Meera Nair',
        role: 'client',
        assigned_company_ids: ['comp-visa-nation'],
        password: 'CustomPass@2026',
      });
    assert.equal(createdRes.status, 201);
    assert.equal(createdRes.body.user.role, 'client');
    assert.equal(createdRes.body.user.passwordHash, undefined);

    const newClientLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'new.client@visanation.test', password: 'CustomPass@2026' });
    assert.equal(newClientLogin.status, 200);
    assert.ok(newClientLogin.body.token);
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
      .send({ decision: 'approved', comment: 'Approved by Aarav' });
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
      .send({ email: 'creator@planner.studio' });
    assert.equal(forgotRes.status, 200);
    const resetToken = forgotRes.body.reset_token_preview as string;
    assert.ok(resetToken);

    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: resetToken, password: 'NewTeamPassword@2026' });
    assert.equal(resetRes.status, 200);

    const loginNew = await request(app)
      .post('/api/auth/login')
      .send({ email: 'creator@planner.studio', password: 'NewTeamPassword@2026' });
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
