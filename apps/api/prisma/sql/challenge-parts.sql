-- Three-part challenge days (December 2026).
--
-- Points become unique per day AND part instead of per day. Prisma's
-- `db push` flags any new unique index as possible data loss and the deploy
-- refuses those, so this one change is applied here first. It cannot lose
-- anything: every existing row gets part 0, and rows were already unique per
-- day. Safe to run any number of times.

ALTER TABLE "ChallengePoint" ADD COLUMN IF NOT EXISTS "part" INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS "ChallengePoint_challengeId_userId_day_part_key"
  ON "ChallengePoint" ("challengeId", "userId", "day", "part");

DROP INDEX IF EXISTS "ChallengePoint_challengeId_userId_day_key";
