CREATE TYPE "MatchStatus" AS ENUM ('LIVE', 'COMPLETED');
CREATE TYPE "DeliveryType" AS ENUM ('NORMAL', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE');
CREATE TYPE "WicketKind" AS ENUM ('BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET');

CREATE TABLE "matches" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NOT NULL,
    "status" "MatchStatus" NOT NULL DEFAULT 'LIVE',
    "currentInnings" INTEGER NOT NULL DEFAULT 1,
    "battingTeam" TEXT NOT NULL,
    "bowlingTeam" TEXT NOT NOT NULL,
    "maxOvers" INTEGER NOT NULL DEFAULT 2,
    "state" JSONB NOT NULL,
    "lastSequence" INTEGER NOT NOT NULL DEFAULT 0,
    "simulatorInstanceId" TEXT,
    "simulatorLeaseExpiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "deliveries" (
    "id" TEXT NOT NOT NULL,
    "matchId" TEXT NOT NULL,
    "seq" INTEGER NOT NOT NULL,
    "innings" INTEGER NOT NULL,
    "inningsId" TEXT NOT NULL,
    "overNumber" INTEGER NOT NOT NULL,
    "ballNumber" INTEGER NOT NULL,
    "deliveryType" "DeliveryType" NOT NULL,
    "runsOffBat" INTEGER NOT NOT NULL DEFAULT 0,
    "wideRuns" INTEGER NOT NULL DEFAULT 0,
    "noBallRuns" INTEGER NOT NULL DEFAULT 0,
    "byeRuns" INTEGER NOT NULL DEFAULT 0,
    "legByeRuns" INTEGER NOT NOT NULL DEFAULT 0,
    "extraRuns" INTEGER NOT NULL DEFAULT 0,
    "totalRuns" INTEGER NOT NULL,
    "isLegal" BOOLEAN NOT NULL,
    "wicket" BOOLEAN NOT NULL DEFAULT false,
    "wicketKind" "WicketKind",
    "dismissedBatter" TEXT,
    "batter" TEXT NOT NULL,
    "bowler" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deliveries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "deliveries_matchId_seq_key" ON "deliveries"("matchId", "seq");
CREATE INDEX "deliveries_matchId_seq_idx" ON "deliveries"("matchId", "seq");
CREATE INDEX "deliveries_matchId_inningsId_seq_idx" ON "deliveries"("matchId", "inningsId", "seq");

ALTER TABLE "deliveries"
ADD CONSTRAINT "deliveries_matchId_fkey"
FOREIGN KEY ("matchId") REFERENCES "matches"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
