import bcrypt from 'bcryptjs';
import {
  ActivityLogModel,
  AnalyticsPointModel,
  AnnouncementModel,
  CampaignModel,
  HashtagCollectionModel,
  InvoiceModel,
  MediaAssetModel,
  MediaFolderModel,
  MonthlyReportModel,
  NotificationModel,
  PublishingJobModel,
  SavedCaptionModel,
  SavedContentIdeaModel,
  SocialAccountModel,
  SupportRequestModel,
  TaskModel,
} from '../models/Operations.js';
import { CompanyCommunicationModel, CompanyModel } from '../models/Company.js';
import { PostModel, PostTemplateModel } from '../models/Post.js';
import { UserModel } from '../models/User.js';
import { WorkspaceModel } from '../models/Workspace.js';

const now = new Date();
const dayOffset = (days: number, hour = 10, min = 0) => {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
};

function makeEditorialSvg(title: string, subtitle: string, bg: string, accent: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
    <rect width="800" height="600" fill="${bg}"/>
    <rect x="44" y="44" width="712" height="512" rx="18" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="1.5"/>
    <circle cx="400" cy="240" r="76" fill="${accent}" fill-opacity="0.14"/>
    <text x="400" y="370" text-anchor="middle" font-family="Georgia, serif" font-size="28" fill="#171717">${title}</text>
    <text x="400" y="408" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" letter-spacing="3" fill="#525252">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export async function ensureSeedData(): Promise<void> {
  const existingWorkspace = await WorkspaceModel.findById('ws-atelier-main');
  if (existingWorkspace) return;

  const passwordHashAdmin = await bcrypt.hash('Admin@123!', 10);
  const passwordHashTeam = await bcrypt.hash('Team@123!', 10);
  const passwordHashClient = await bcrypt.hash('Client@123!', 10);

  const adminId = 'usr-super-admin';
  const opsLeadId = 'usr-ops-lead';
  const creatorId = 'usr-creator-1';
  const visaClientId = 'usr-client-visa';
  const finemarkClientId = 'usr-client-finemark';

  await WorkspaceModel.create({
    _id: 'ws-atelier-main',
    name: 'PLANNER Agency Studio',
    slug: 'planner-agency-studio',
    owner_id: adminId,
    plan: 'Multi-Company Pro',
    enable_billing: true,
  });

  await UserModel.insertMany([
    {
      _id: adminId,
      workspace_id: 'ws-atelier-main',
      email: 'admin@planner.studio',
      passwordHash: passwordHashAdmin,
      full_name: 'Agency Director',
      role: 'super_admin',
      assigned_company_ids: [],
      status: 'active',
      job_title: 'Super Admin',
      timezone: 'Australia/Melbourne',
      last_active_at: dayOffset(0, 9, 0),
    },
    {
      _id: opsLeadId,
      workspace_id: 'ws-atelier-main',
      email: 'ops@planner.studio',
      passwordHash: passwordHashTeam,
      full_name: 'Hannah Reid',
      role: 'company_manager',
      assigned_company_ids: ['comp-visa-nation', 'comp-finemark'],
      status: 'active',
      job_title: 'Operations Lead',
      timezone: 'Australia/Melbourne',
      last_active_at: dayOffset(0, 8, 30),
    },
    {
      _id: creatorId,
      workspace_id: 'ws-atelier-main',
      email: 'creator@planner.studio',
      passwordHash: passwordHashTeam,
      full_name: 'Samir Patel',
      role: 'team_member',
      assigned_company_ids: ['comp-visa-nation', 'comp-finemark'],
      status: 'active',
      job_title: 'Creative Specialist',
      timezone: 'Australia/Melbourne',
      last_active_at: dayOffset(-1, 16, 15),
    },
    {
      _id: visaClientId,
      workspace_id: 'ws-atelier-main',
      email: 'client.visa@planner.studio',
      passwordHash: passwordHashClient,
      full_name: 'Aarav Mehta (Visa Nation)',
      role: 'client',
      assigned_company_ids: ['comp-visa-nation'],
      status: 'active',
      job_title: 'Client Reviewer',
      timezone: 'Australia/Melbourne',
      last_active_at: dayOffset(-1, 14, 0),
    },
    {
      _id: finemarkClientId,
      workspace_id: 'ws-atelier-main',
      email: 'client.finemark@planner.studio',
      passwordHash: passwordHashClient,
      full_name: 'Daniel Brooks (FineMark)',
      role: 'client',
      assigned_company_ids: ['comp-finemark'],
      status: 'active',
      job_title: 'Client Reviewer',
      timezone: 'Australia/Melbourne',
      last_active_at: dayOffset(-1, 11, 20),
    },
  ]);

  await CompanyModel.insertMany([
    {
      _id: 'comp-visa-nation',
      workspace_id: 'ws-atelier-main',
      name: 'Visa Nation Overseas',
      industry: 'Visa Consultancy and Immigration Services',
      location: 'Global & Overseas Education / Migration',
      description:
        'A visa consultancy and overseas services centre providing guidance on student, visitor, and skilled migration visa documentation.',
      services: [
        'Student & Education Visa Guidance',
        'Skilled & Work Visa Documentation Support',
        'Visitor & Tourist Visa Assistance',
        'Country-Specific Application Checklists',
      ],
      content_focus: [
        'Visa application awareness',
        'Application documentation checklists',
        'Frequently asked questions',
        'Educational informational reels',
      ],
      target_audience:
        'People interested in overseas travel, education, work opportunities and visa consultancy services.',
      brand_colors: ['#171717', '#525252', '#F5F5F5'],
      brand_fonts: ['Inter', 'DM Sans'],
      brand_guidelines:
        'Use clean layouts, clear visa checklists, and verified regulatory disclaimers on every educational asset.',
      client_notes:
        'All regulatory numbers must be verified before client sign-off. Never promise guaranteed approvals.',
      is_billable_client: true,
      contact_name: 'Aarav Mehta',
      contact_email: 'client.visa@planner.studio',
      contact_phone: '+61 3 9012 4400',
      website: 'https://visanationoverseas.example.com',
      brand_voice: 'Professional, trustworthy, transparent, informative and compliance-conscious.',
      manager_id: opsLeadId,
      status: 'active',
      onboarding_checklist: [
        {
          id: 'chk-vn-1',
          label: 'Brand Guidelines & Logo Kit Uploaded',
          completed: true,
          completed_at: dayOffset(-30),
          completed_by: 'Hannah Reid',
        },
        {
          id: 'chk-vn-2',
          label: 'Compliance & Disclaimer Rules Verified',
          completed: true,
          completed_at: dayOffset(-25),
          completed_by: 'Agency Director',
        },
        {
          id: 'chk-vn-3',
          label: 'Instagram & LinkedIn OAuth Connected',
          completed: false,
        },
      ],
    },
    {
      _id: 'comp-finemark',
      workspace_id: 'ws-atelier-main',
      name: 'FineMark Maintenance',
      industry: 'Painting and Decorating',
      location: 'Melbourne, Australia',
      description:
        'A painting and decorating company based in Melbourne delivering interior, exterior, residential, and commercial finishes.',
      services: [
        'Interior Residential Painting',
        'Exterior Weatherboard & Render Painting',
        'Commercial & Strata Painting',
        'Wall Preparation & Surface Restoration',
      ],
      content_focus: [
        'Before-and-after project showcases',
        'Colour inspiration for Melbourne homes',
        'Surface preparation tips',
      ],
      target_audience:
        'Homeowners, property owners, landlords, and businesses in Melbourne.',
      brand_colors: ['#171717', '#737373', '#FAFAFA'],
      brand_fonts: ['Inter', 'DM Sans'],
      brand_guidelines:
        'Feature crisp before-and-after transformation frames and Australian English copy.',
      client_notes: 'Client prefers Tuesday and Thursday mornings for approval batches.',
      is_billable_client: true,
      contact_name: 'Daniel Brooks',
      contact_email: 'client.finemark@planner.studio',
      contact_phone: '+61 3 9844 7710',
      website: 'https://finemarkmaintenance.example.com.au',
      brand_voice: 'Approachable, reliable, detail-focused and natural Australian English.',
      manager_id: opsLeadId,
      status: 'active',
      onboarding_checklist: [
        {
          id: 'chk-fm-1',
          label: 'Melbourne Project Photo Folder Synced',
          completed: true,
          completed_at: dayOffset(-18),
          completed_by: 'Samir Patel',
        },
        {
          id: 'chk-fm-2',
          label: 'Monthly Retainer Schedule Confirmed',
          completed: true,
          completed_at: dayOffset(-14),
          completed_by: 'Hannah Reid',
        },
      ],
    },
  ]);

  await CompanyCommunicationModel.insertMany([
    {
      _id: 'comm-vn-1',
      workspace_id: 'ws-atelier-main',
      company_id: 'comp-visa-nation',
      author_id: opsLeadId,
      author_name: 'Hannah Reid',
      author_role: 'company_manager',
      visibility: 'client',
      message: 'Shared the May intake student visa checklist carousel for final compliance review.',
    },
    {
      _id: 'comm-fm-1',
      workspace_id: 'ws-atelier-main',
      company_id: 'comp-finemark',
      author_id: finemarkClientId,
      author_name: 'Daniel Brooks (FineMark)',
      author_role: 'client',
      visibility: 'client',
      message: 'Please prioritize the South Yarra weatherboard before-and-after reel this Friday.',
    },
  ]);

  await SocialAccountModel.insertMany([
    {
      _id: 'acc-vn-ig',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      platform: 'instagram',
      account_name: 'Visa Nation Overseas',
      handle: '@visanationoverseas',
      followers_count: 14200,
      connection_status: 'demo',
      oauth_configured: false,
      messaging_supported: false,
      last_synced_at: dayOffset(0, 8, 0),
    },
    {
      _id: 'acc-fm-ig',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      platform: 'instagram',
      account_name: 'FineMark Maintenance Melbourne',
      handle: '@finemarkmelbourne',
      followers_count: 6450,
      connection_status: 'demo',
      oauth_configured: false,
      messaging_supported: false,
      last_synced_at: dayOffset(0, 8, 0),
    },
  ]);

  await MediaFolderModel.insertMany([
    {
      _id: 'fld-vn-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      name: 'Student Visa Carousels',
    },
    {
      _id: 'fld-fm-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      name: 'Melbourne Transformations',
    },
  ]);

  const vnMediaUrl = makeEditorialSvg(
    'Student Visa Checklist',
    'VISA NATION OVERSEAS',
    '#F5F5F5',
    '#171717'
  );
  const fmMediaUrl = makeEditorialSvg(
    'Brighton Exterior Finish',
    'FINEMARK MAINTENANCE MELBOURNE',
    '#FAFAFA',
    '#525252'
  );

  await MediaAssetModel.insertMany([
    {
      _id: 'med-vn-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      folder_id: 'fld-vn-1',
      name: 'student-visa-document-guide.svg',
      file_url: vnMediaUrl,
      media_type: 'image',
      mime_type: 'image/svg+xml',
      file_size: 48200,
      tags: ['visa', 'checklist', 'student'],
    },
    {
      _id: 'med-fm-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      folder_id: 'fld-fm-1',
      name: 'brighton-weatherboard-showcase.svg',
      file_url: fmMediaUrl,
      media_type: 'image',
      mime_type: 'image/svg+xml',
      file_size: 51400,
      tags: ['exterior', 'melbourne', 'painting'],
    },
  ]);

  await SavedCaptionModel.insertMany([
    {
      _id: 'cap-vn-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      title: 'Documentation Readiness Reminder',
      content:
        'Preparing your overseas application early reduces delays. Review our verified checklist before your appointment.',
      platform: 'instagram',
      category: 'Educational',
    },
    {
      _id: 'cap-fm-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      title: 'Pre-Winter Exterior Paint Check',
      content:
        'Melbourne weather tests every exterior surface. Inspect timber fascia and hairline render cracks before rain sets in.',
      platform: 'facebook',
      category: 'Maintenance Tip',
    },
  ]);

  await HashtagCollectionModel.insertMany([
    {
      _id: 'hash-vn-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      name: 'Student Migration Core',
      hashtags: ['#VisaNationOverseas', '#StudyAbroadInfo', '#VisaChecklist'],
    },
    {
      _id: 'hash-fm-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      name: 'Melbourne Painters',
      hashtags: ['#FineMarkMaintenance', '#MelbournePainters', '#InteriorFinishes'],
    },
  ]);

  await CampaignModel.insertMany([
    {
      _id: 'cmp-vn-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      name: '2026 Intake Documentation Awareness',
      objective: 'Educate prospective students on early document verification.',
      description: 'Weekly carousel and reel series covering official checklists.',
      platforms: ['instagram', 'linkedin'],
      assigned_member_ids: [opsLeadId, creatorId],
      budget: 2400,
      currency: 'AUD',
      start_date: dayOffset(-10).slice(0, 10),
      end_date: dayOffset(25).slice(0, 10),
      target_audience: 'International students and families',
      status: 'active',
    },
    {
      _id: 'cmp-fm-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      name: 'Autumn Exterior Refresh Melbourne',
      objective: 'Showcase completed heritage weatherboard repaints.',
      description: 'Before-and-after reels + colour palette tips across Bayside suburbs.',
      platforms: ['instagram', 'facebook'],
      assigned_member_ids: [creatorId],
      budget: 1800,
      currency: 'AUD',
      start_date: dayOffset(-7).slice(0, 10),
      end_date: dayOffset(30).slice(0, 10),
      target_audience: 'Melbourne homeowners and property managers',
      status: 'active',
    },
  ]);

  await PostTemplateModel.insertMany([
    {
      _id: 'tpl-vn-checklist',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      name: 'Visa Document Checklist',
      platforms: ['instagram', 'linkedin'],
      content_format: 'carousel',
      caption:
        'Before booking your visa lodgement consult, verify:\n1. Valid passport\n2. Certified academic transcripts\n3. Financial capacity records\n\nGeneral guidance only — verify eligibility with official requirements.',
      hashtags: ['#VisaChecklist', '#VisaNationOverseas'],
      first_comment: 'Book an informational consult via the link in bio.',
      media_urls: [],
    },
    {
      _id: 'tpl-fm-transform',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      name: 'Melbourne Paint Showcase',
      platforms: ['instagram', 'facebook'],
      content_format: 'carousel',
      caption:
        'Before & After: Exterior preparation, undercoat sealing, and weather-shield topcoats completed on schedule in Melbourne.',
      hashtags: ['#MelbournePainters', '#FineMarkMaintenance'],
      first_comment: 'DM for a no-obligation property walkthrough.',
      media_urls: [],
    },
  ]);

  await PostModel.insertMany([
    {
      _id: 'post-vn-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      campaign_id: 'cmp-vn-1',
      title: 'Student Visa Document Checklist',
      caption:
        'Five documents every overseas student applicant should prepare well ahead of university intake deadlines. Informational checklist only.',
      first_comment: 'Questions? Drop them below for our consultancy team.',
      hashtags: ['#VisaNationOverseas', '#StudyAbroad', '#VisaChecklist'],
      platforms: ['instagram', 'linkedin'],
      content_format: 'carousel',
      media_urls: [vnMediaUrl],
      media_type: 'carousel',
      status: 'pending_approval',
      scheduled_at: dayOffset(2, 10, 0),
      timezone: 'Australia/Melbourne',
      author_id: creatorId,
      assigned_to: creatorId,
      internal_notes: 'Compliance verified against DFAT checklist.',
      requires_client_approval: true,
      submitted_by_name: 'Samir Patel',
      submitted_at: dayOffset(-1, 16, 0),
      approval_history: [
        {
          id: 'ah-vn-1',
          action: 'sent_to_client',
          actor_name: 'Hannah Reid',
          actor_role: 'company_manager',
          comment: 'Ready for client compliance review.',
          version: 1,
          created_at: dayOffset(-1, 16, 0),
        },
      ],
      revisions: [
        {
          id: 'rev-vn-1',
          workspace_id: 'ws-atelier-main',
          post_id: 'post-vn-1',
          version: 1,
          title: 'Student Visa Document Checklist',
          caption:
            'Five documents every overseas student applicant should prepare well ahead of university intake deadlines.',
          hashtags: ['#VisaNationOverseas', '#StudyAbroad', '#VisaChecklist'],
          media_urls: [vnMediaUrl],
          content_format: 'carousel',
          author_name: 'Samir Patel',
          author_role: 'team_member',
          comment: 'Initial draft uploaded.',
          created_at: dayOffset(-1, 16, 0),
        },
      ],
    },
    {
      _id: 'post-vn-2',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      campaign_id: 'cmp-vn-1',
      title: 'Work Visa Processing Myths Debunked',
      caption:
        'Understanding the difference between verified official timelines and common misconceptions helps applicants plan calmly.',
      hashtags: ['#MigrationAwareness', '#VisaNationOverseas'],
      platforms: ['linkedin'],
      content_format: 'feed_post',
      media_urls: [],
      media_type: 'text',
      status: 'scheduled',
      scheduled_at: dayOffset(5, 11, 30),
      timezone: 'Australia/Melbourne',
      author_id: opsLeadId,
      requires_client_approval: true,
      reviewed_by_name: 'Aarav Mehta (Visa Nation)',
      reviewed_at: dayOffset(-1, 9, 0),
      approval_history: [
        {
          id: 'ah-vn-2',
          action: 'approved',
          actor_name: 'Aarav Mehta (Visa Nation)',
          actor_role: 'client',
          comment: 'Approved as written.',
          version: 1,
          created_at: dayOffset(-1, 9, 0),
        },
      ],
    },
    {
      _id: 'post-fm-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      campaign_id: 'cmp-fm-1',
      title: 'Brighton Heritage Weatherboard Transformation',
      caption:
        'Full sand-back preparation, oil-based primer, and two satin exterior coats on this Brighton weatherboard home.',
      first_comment: 'Looking to refresh your Melbourne exterior? Message our team.',
      hashtags: ['#FineMarkMaintenance', '#MelbournePainters', '#BrightonVIC'],
      platforms: ['instagram', 'facebook'],
      content_format: 'reel',
      media_urls: [fmMediaUrl],
      media_type: 'reel',
      status: 'pending_approval',
      scheduled_at: dayOffset(3, 9, 30),
      timezone: 'Australia/Melbourne',
      author_id: creatorId,
      requires_client_approval: true,
      submitted_by_name: 'Samir Patel',
      submitted_at: dayOffset(-1, 11, 0),
      approval_history: [
        {
          id: 'ah-fm-1',
          action: 'sent_to_client',
          actor_name: 'Hannah Reid',
          actor_role: 'company_manager',
          comment: 'Sent for Friday slot sign-off.',
          version: 1,
          created_at: dayOffset(-1, 11, 0),
        },
      ],
    },
    {
      _id: 'post-fm-2',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      campaign_id: 'cmp-fm-1',
      title: 'Why Wall Preparation Matters Most',
      caption:
        'Great interior paint finishes start with dust-free sanding, gap filling, and stain blocking prior to rolling.',
      hashtags: ['#PaintingTips', '#FineMarkMaintenance'],
      platforms: ['instagram'],
      content_format: 'feed_post',
      media_urls: [fmMediaUrl],
      media_type: 'image',
      status: 'published',
      published_at: dayOffset(-3, 10, 0),
      scheduled_at: dayOffset(-3, 10, 0),
      timezone: 'Australia/Melbourne',
      author_id: creatorId,
      requires_client_approval: true,
      metrics: {
        reach: 1840,
        impressions: 2450,
        likes: 112,
        comments: 14,
        shares: 9,
        saves: 26,
        video_views: 0,
        profile_visits: 38,
        link_clicks: 17,
      },
    },
  ]);

  await PublishingJobModel.create({
    _id: 'job-vn-2',
    workspace_id: 'ws-atelier-main',
    client_id: 'comp-visa-nation',
    post_id: 'post-vn-2',
    platforms: ['linkedin'],
    scheduled_for: dayOffset(5, 11, 30),
    timezone: 'Australia/Melbourne',
    status: 'queued',
    idempotency_key: 'post-vn-2-seed',
    attempts: 0,
  });

  await TaskModel.insertMany([
    {
      _id: 'tsk-vn-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      title: 'Finalize Skilled Migration FAQ Slides',
      description: 'Update slide 3 with general documentation note and submit for client approval.',
      assigned_to: creatorId,
      assigned_by: opsLeadId,
      due_date: dayOffset(2).slice(0, 10),
      priority: 'high',
      status: 'in_progress',
      comments: [
        {
          id: 'tc-1',
          task_id: 'tsk-vn-1',
          author_id: opsLeadId,
          author_name: 'Hannah Reid',
          body: 'Keep the tone informational without quoting unverified processing durations.',
          created_at: dayOffset(-1, 10, 0),
        },
      ],
      attachments: [],
      activity: [
        {
          id: 'ta-1',
          task_id: 'tsk-vn-1',
          actor_name: 'Hannah Reid',
          action: 'Assigned task to Samir Patel',
          created_at: dayOffset(-2, 9, 0),
        },
      ],
    },
    {
      _id: 'tsk-fm-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      title: 'Export South Yarra Exterior Before/After Clips',
      description: 'Trim vertical reel cuts for Instagram & Facebook.',
      assigned_to: creatorId,
      assigned_by: opsLeadId,
      due_date: dayOffset(4).slice(0, 10),
      priority: 'medium',
      status: 'todo',
      comments: [],
      attachments: [],
      activity: [],
    },
  ]);

  await AnalyticsPointModel.insertMany([
    {
      _id: 'an-vn-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      date: dayOffset(-2).slice(0, 10),
      label: dayOffset(-2).slice(5, 10),
      followers: 14120,
      reach: 3200,
      impressions: 4850,
      engagement_rate: 4.1,
      likes: 148,
      comments: 21,
      shares: 18,
      saves: 42,
      video_views: 920,
      profile_visits: 64,
      link_clicks: 31,
      platform: 'instagram',
      source: 'manual',
    },
    {
      _id: 'an-fm-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      date: dayOffset(-2).slice(0, 10),
      label: dayOffset(-2).slice(5, 10),
      followers: 6450,
      reach: 1840,
      impressions: 2450,
      engagement_rate: 4.8,
      likes: 112,
      comments: 14,
      shares: 9,
      saves: 26,
      video_views: 540,
      profile_visits: 38,
      link_clicks: 17,
      platform: 'instagram',
      source: 'manual',
    },
  ]);

  await MonthlyReportModel.create({
    _id: 'rep-vn-1',
    workspace_id: 'ws-atelier-main',
    company_id: 'comp-visa-nation',
    title: 'Monthly Performance Report — Visa Nation Overseas',
    period_start: dayOffset(-30).slice(0, 10),
    period_end: dayOffset(0).slice(0, 10),
    summary_json: {
      total_posts: 2,
      published_posts: 0,
      scheduled_posts: 1,
      pending_approval: 1,
      total_reach: 3200,
      total_impressions: 4850,
      completed_tasks: 0,
      open_tasks: 1,
    },
    visible_to_client: true,
    generated_by_name: 'Agency Director',
  });

  await InvoiceModel.insertMany([
    {
      _id: 'inv-vn-1',
      workspace_id: 'ws-atelier-main',
      company_id: 'comp-visa-nation',
      invoice_number: 'INV-2026-0101',
      amount: 2200,
      currency: 'AUD',
      issue_date: dayOffset(-15).slice(0, 10),
      due_date: dayOffset(15).slice(0, 10),
      status: 'pending',
      notes: 'Monthly Social Media Retainer — Visa Nation Overseas',
      payments: [],
    },
    {
      _id: 'inv-fm-1',
      workspace_id: 'ws-atelier-main',
      company_id: 'comp-finemark',
      invoice_number: 'INV-2026-0102',
      amount: 1850,
      currency: 'AUD',
      issue_date: dayOffset(-20).slice(0, 10),
      due_date: dayOffset(-2).slice(0, 10),
      status: 'paid',
      notes: 'Monthly Content & Reels Retainer — FineMark Maintenance',
      paid_at: dayOffset(-5),
      payments: [
        {
          id: 'pay-fm-1',
          workspace_id: 'ws-atelier-main',
          invoice_id: 'inv-fm-1',
          amount: 1850,
          currency: 'AUD',
          method: 'Bank Transfer',
          reference: 'FM-TX-9012',
          notes: 'Paid in full',
          paid_at: dayOffset(-5),
        },
      ],
    },
  ]);

  await NotificationModel.insertMany([
    {
      _id: 'not-vn-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      post_id: 'post-vn-1',
      route: 'client_portal',
      title: 'Approval needed: Student Visa Document Checklist',
      description: 'Submitted by Samir Patel for Visa Nation Overseas review.',
      type: 'warning',
      read: false,
    },
    {
      _id: 'not-fm-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      post_id: 'post-fm-1',
      route: 'client_portal',
      title: 'Approval needed: Brighton Heritage Weatherboard Transformation',
      description: 'Submitted for FineMark Maintenance review.',
      type: 'warning',
      read: false,
    },
  ]);

  await ActivityLogModel.insertMany([
    {
      _id: 'act-1',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-visa-nation',
      actor_name: 'Samir Patel',
      action: 'Submitted post for client approval',
      entity_type: 'post',
      entity_label: 'Student Visa Document Checklist',
    },
    {
      _id: 'act-2',
      workspace_id: 'ws-atelier-main',
      client_id: 'comp-finemark',
      actor_name: 'Hannah Reid',
      action: 'Updated campaign schedule',
      entity_type: 'campaign',
      entity_label: 'Autumn Exterior Refresh Melbourne',
    },
  ]);

  await SupportRequestModel.create({
    _id: 'sup-1',
    workspace_id: 'ws-atelier-main',
    company_id: 'comp-finemark',
    submitted_by_id: finemarkClientId,
    submitted_by_name: 'Daniel Brooks (FineMark)',
    subject: 'Upload high-res Brighton photos folder',
    description: 'Can we create a separate folder for our Brighton exterior job photos?',
    priority: 'medium',
    status: 'open',
  });

  await AnnouncementModel.create({
    _id: 'ann-1',
    workspace_id: 'ws-atelier-main',
    company_id: null,
    title: 'MERN Database Sync Active',
    message:
      'All posts, client approvals, media assets, tasks, and invoices now persist in MongoDB with strict role-based workspace isolation.',
    priority: 'medium',
    created_by_name: 'Agency Director',
  });

  await SavedContentIdeaModel.create({
    _id: 'idea-vn-1',
    workspace_id: 'ws-atelier-main',
    company_id: 'comp-visa-nation',
    title: '5 Financial Proof Myths for Student Visas',
    content: 'Clarify general financial documentation practices without promising visa outcomes.',
    category: 'Educational Carousel',
    platform: 'instagram',
  });
}
