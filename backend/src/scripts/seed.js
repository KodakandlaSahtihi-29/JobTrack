import { connectDB, disconnectDB } from '../config/db.js';
import { env, hasMongoUri } from '../config/env.js';
import { Application } from '../models/Application.js';

const daysAgo = (days) => {
  const date = new Date();
  date.setUTCHours(12, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - days);
  return date;
};

const SAMPLE_APPLICATIONS = [
  {
    company: 'Stripe',
    role: 'Software Engineer Intern',
    status: 'Interview',
    applicationDate: daysAgo(12),
    jobUrl: 'https://stripe.com/jobs',
    notes: 'Completed online assessment with 2/2 test cases passing. Technical screen scheduled next week covering API design and data structures.',
  },
  {
    company: 'Linear',
    role: 'Frontend Engineering Intern',
    status: 'Offer',
    applicationDate: daysAgo(24),
    jobUrl: 'https://linear.app/careers',
    notes: 'Final culture and systems chat went great. Offer received with summer start date; reviewing details before Friday deadline.',
  },
  {
    company: 'Datadog',
    role: 'Backend Developer Intern',
    status: 'Applied',
    applicationDate: daysAgo(4),
    jobUrl: 'https://careers.datadoghq.com',
    notes: 'Submitted tailored resume highlighting Node.js, MongoDB, and telemetry dashboard coursework.',
  },
  {
    company: 'Vercel',
    role: 'Full Stack Developer Intern',
    status: 'Interview',
    applicationDate: daysAgo(16),
    jobUrl: 'https://vercel.com/careers',
    notes: 'Hiring manager call completed. Preparing a short walkthrough of JobTrack architecture for the panel interview.',
  },
  {
    company: 'Figma',
    role: 'Web Platform Intern',
    status: 'Rejected',
    applicationDate: daysAgo(31),
    jobUrl: 'https://www.figma.com/careers',
    notes: 'Received polite rejection after initial resume review. Re-apply for the fall cohort after shipping more performance projects.',
  },
  {
    company: 'Atlassian',
    role: 'Associate Software Engineer',
    status: 'Applied',
    applicationDate: daysAgo(6),
    jobUrl: 'https://www.atlassian.com/company/careers',
    notes: 'Applied through university portal with referral from senior alumnus.',
  },
  {
    company: 'Notion',
    role: 'Product Engineering Intern',
    status: 'Rejected',
    applicationDate: daysAgo(28),
    jobUrl: 'https://www.notion.so/careers',
    notes: 'Completed coding challenge; role filled before final round scheduling.',
  },
  {
    company: 'Cloudflare',
    role: 'Systems Engineer Intern',
    status: 'Applied',
    applicationDate: daysAgo(2),
    jobUrl: 'https://www.cloudflare.com/careers',
    notes: 'Interesting edge runtime team. Follow up if no response after two weeks.',
  },
  {
    company: 'Postman',
    role: 'API Platform Intern',
    status: 'Offer',
    applicationDate: daysAgo(21),
    jobUrl: 'https://www.postman.com/company/careers',
    notes: 'Great engineering mentorship culture. Offer packet sent via email.',
  },
  {
    company: 'GitHub',
    role: 'Developer Experience Intern',
    status: 'Interview',
    applicationDate: daysAgo(9),
    jobUrl: 'https://github.com/about/careers',
    notes: 'Recruiter screen passed; pairing interview focused on REST API debugging and testing.',
  },
];

const runSeed = async () => {
  const shouldReset = process.argv.includes('--reset');

  if (!hasMongoUri()) {
    console.error('[Seed] Missing MONGODB_URI (or MONGO_URI) in backend/.env.');
    process.exit(1);
  }

  try {
    await connectDB(env.mongoUri);
    console.log('[Seed] Connected to MongoDB.');

    const existingCount = await Application.countDocuments();

    if (shouldReset) {
      await Application.deleteMany({});
      console.log(`[Seed] Cleared ${existingCount} existing application(s) (--reset).`);
    } else if (existingCount > 0) {
      console.log(
        `[Seed] Database already has ${existingCount} application(s). Skipping seed to avoid duplicates.`
      );
      console.log('[Seed] Pass "-- --reset" to replace existing records with sample data.');
      return;
    }

    const inserted = await Application.insertMany(SAMPLE_APPLICATIONS);
    console.log(`[Seed] Inserted ${inserted.length} sample applications successfully.`);
  } catch (error) {
    console.error('[Seed] Failed to seed database:', error.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
    console.log('[Seed] MongoDB connection closed.');
  }
};

runSeed();
