import { PrismaClient, Role, NoteClassification, NoteStatus, NoteRatingValue } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { TREND_SEEDS } from '../src/trends/trend-seed';

const prisma = new PrismaClient();

async function main() {
  console.log(' [Ease & Bloom] Seeding sanctuary database...');

  // Never a fixed password: set SEED_PASSWORD, or a random one is generated and printed once
  const seedPassword = process.env.SEED_PASSWORD || require('crypto').randomBytes(12).toString('base64url');
  if (!process.env.SEED_PASSWORD) console.log(`Seed accounts password (save it now, it is not stored): ${seedPassword}`);
  const defaultPassword = await bcrypt.hash(seedPassword, 10);

  // 1. Upsert Founder Admin
  const founder = await prisma.user.upsert({
    where: { email: 'ndidi@easeandbloom.org' },
    update: {},
    create: {
      email: 'ndidi@easeandbloom.org',
      passwordHash: defaultPassword,
      role: Role.SUPER_ADMIN,
      quizVerified: true,
      quizCompletedAt: new Date(),
      profile: {
        create: {
          displayName: 'Ndidi Ezeliora',
          username: 'ndidiezeliora',
          bio: 'Founder of Ease & Bloom. Holding space for mindful women.',
          avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&h=150&fit=crop&crop=face',
        },
      },
    },
  });

  // 2. Upsert Amina (Certified Herbalist)
  const amina = await prisma.user.upsert({
    where: { email: 'amina@easeandbloom.org' },
    update: {},
    create: {
      email: 'amina@easeandbloom.org',
      passwordHash: defaultPassword,
      role: Role.MEMBER,
      quizVerified: true,
      quizCompletedAt: new Date(),
      profile: {
        create: {
          displayName: 'Amina',
          username: 'aminawellness',
          bio: 'Certified Herbalist & holistic nutritionist.',
          avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&h=150&fit=crop&crop=face',
        },
      },
    },
  });

  // 3. Upsert Sarah Johnson
  const sarah = await prisma.user.upsert({
    where: { email: 'sarah@easeandbloom.org' },
    update: {},
    create: {
      email: 'sarah@easeandbloom.org',
      passwordHash: defaultPassword,
      role: Role.MEMBER,
      quizVerified: true,
      quizCompletedAt: new Date(),
      profile: {
        create: {
          displayName: 'Sarah Johnson',
          username: 'sarah_j',
          bio: 'PCOS advocate and wellness seeker.',
          avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face',
        },
      },
    },
  });

  // 4. Upsert Tags
  const tagList = [
    { name: 'MentalHealth', slug: 'mentalhealth' },
    { name: 'PCOS-Fertility', slug: 'pcos-fertility' },
    { name: 'SelfCare', slug: 'selfcare' },
    { name: 'Motherhood', slug: 'motherhood' },
    { name: 'AskTheCommunity', slug: 'askthecommunity' },
    { name: 'GriefAndLoss', slug: 'griefandloss' },
  ];

  const createdTags: Record<string, string> = {};
  for (const t of tagList) {
    const tagRecord = await prisma.tag.upsert({
      where: { slug: t.slug },
      update: {},
      create: { name: t.name, slug: t.slug },
    });
    createdTags[t.slug] = tagRecord.id;
  }

  // 5. Seed Post: Amina's Tea & Magnesium Claim (Phase 5 Community Notes showcase)
  const aminaPost = await prisma.post.create({
    data: {
      authorId: amina.id,
      content:
        "Gentle herbal teas for endo flares? Looking for comforting blends that don't upset sensitive digestion. Chamomile with ginger has been okay, but open to your rituals! 🍵\n\nAlso someone in our chat claimed taking high-dose magnesium completely cures PCOS ovarian cysts in 3 weeks and balances hormones permanently. Is this true?",
      mediaUrls: [
        'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=800&auto=format&fit=crop&q=80',
      ],
      isAnonymous: false,
      likesCount: 45,
      hugsCount: 62,
      commentsCount: 32,
      bookmarksCount: 19,
      tags: {
        create: [
          { tagId: createdTags['askthecommunity'] },
          { tagId: createdTags['pcos-fertility'] },
          { tagId: createdTags['selfcare'] },
        ],
      },
    },
  });

  // 6. Community Note on Amina's post
  await prisma.communityNote.create({
    data: {
      postId: aminaPost.id,
      authorId: founder.id,
      summary:
        'Magnesium gently supports restorative sleep, muscle tension, and cellular insulin sensitivity, but comprehensive clinical evidence confirms it does not cure PCOS or dissolve ovarian cysts. Established medical guidelines emphasize multifaceted endocrine care, balanced nutrition, and lifestyle medicine. Always chat with your endocrinologist or primary care physician before introducing high-dose supplementation (>350mg elemental daily).',
      sourceUrl:
        'https://www.mayoclinic.org/diseases-conditions/pcos/symptoms-causes/syc-20353439',
      classification: NoteClassification.MISLEADING_MEDICAL_CLAIM,
      status: NoteStatus.CURRENTLY_RATED_HELPFUL,
      helpfulScore: 0.94,
      ratings: {
        create: [
          {
            raterId: sarah.id,
            rating: NoteRatingValue.HELPFUL,
            reasons: ['Cites credible sources', 'Clear & gentle tone'],
          },
          {
            raterId: amina.id,
            rating: NoteRatingValue.HELPFUL,
            reasons: ['Addresses core claim', 'Empowers original poster'],
          },
        ],
      },
    },
  });

  // 7. Seed Post: Sarah Johnson PCOS reflection
  await prisma.post.create({
    data: {
      authorId: sarah.id,
      content:
        'Today I finally opened up about my PCOS journey with my family. It felt terrifying to be so honest about my body and fertility fears, but shedding that silence was liberating. Thank you to everyone here who shared advice last month! #PCOS #SelfCare #Wellness',
      mediaUrls: [
        'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=800&auto=format&fit=crop&q=80',
      ],
      isAnonymous: false,
      likesCount: 38,
      hugsCount: 22,
      commentsCount: 14,
      bookmarksCount: 9,
      tags: {
        create: [
          { tagId: createdTags['pcos-fertility'] },
          { tagId: createdTags['selfcare'] },
        ],
      },
    },
  });

  // 8. Seed Post: Anonymous poll on natural cycle tracking
  await prisma.post.create({
    data: {
      authorId: founder.id,
      content:
        'Has anyone tried natural cycle tracking & acupuncture for managing intense ovulation mood swings? Looking for gentle, natural ways to cope without feeling crazy. #PCOS-Fertility #MentalHealth',
      isAnonymous: true,
      likesCount: 29,
      hugsCount: 31,
      commentsCount: 18,
      bookmarksCount: 12,
      tags: {
        create: [
          { tagId: createdTags['pcos-fertility'] },
          { tagId: createdTags['mentalhealth'] },
        ],
      },
      poll: {
        create: {
          question: 'Which holistic practice has helped your hormonal mood swings most?',
          expiresAt: new Date(Date.now() + 86400000 * 3),
          totalVotes: 42,
          options: {
            create: [
              { optionText: 'Seed cycling & clean nutrition', votesCount: 18, orderIndex: 0 },
              { optionText: 'Acupuncture & herbs', votesCount: 12, orderIndex: 1 },
              { optionText: 'Somatic breathwork & yoga', votesCount: 10, orderIndex: 2 },
              { optionText: 'None worked yet (seeking tips)', votesCount: 2, orderIndex: 3 },
            ],
          },
        },
      },
    },
  });

  // 9. Explore "Trends for you" — five editorial stories per category.
  // The API also creates these on boot, so production starts with the curated
  // voice even when this script is not run there.
  let trendOrder = 0;
  for (const group of TREND_SEEDS) {
    let itemIndex = 0;
    for (const item of group.items) {
      await prisma.trend.upsert({
        where: { slug: item.slug },
        update: {},
        create: {
          slug: item.slug,
          category: group.category,
          title: item.title,
          summary: item.summary,
          imageUrl: group.images?.[itemIndex] || group.image,
          imageCredit: 'Unsplash',
          imageCreditUrl: 'https://unsplash.com',
          publishedAt: new Date(Date.now() - trendOrder * 60 * 60 * 1000),
          status: 'published',
        },
      });
      trendOrder += 1;
      itemIndex += 1;
    }
  }

  console.log('✅ [Ease & Bloom] Seed completed successfully with founder, sisters, and Community Notes!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
