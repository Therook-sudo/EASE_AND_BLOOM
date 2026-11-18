// Promote an existing account to SUPER_ADMIN so it can open /admin.
// Usage: npm run admin:promote -- founder@example.com
// Needs DATABASE_URL in your environment (the same one the API uses).
import { PrismaClient } from '@prisma/client';

const email = (process.argv[2] || process.env.ADMIN_EMAIL || '').trim().toLowerCase();

if (!email) {
  console.error('Usage: npm run admin:promote -- <email-of-existing-account>');
  process.exit(1);
}

const prisma = new PrismaClient();

try {
  const user = await prisma.user.update({
    where: { email },
    data: { role: 'SUPER_ADMIN' },
    select: { email: true, role: true },
  });
  console.log(`✅ ${user.email} is now ${user.role}. Sign in and open /admin.`);
} catch (err) {
  console.error(
    `Could not promote ${email}. Make sure the account already signed up once.\n`,
    err?.message || err,
  );
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
