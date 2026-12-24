CREATE TYPE "PredictionBucket" AS ENUM ('ZERO_TO_FIVE', 'SIX_TO_TEN', 'ELEVEN_PLUS');
CREATE TYPE "PredictionStatus" AS ENUM ('PENDING', 'SCORED');

CREATE TABLE "predictions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "inningsId" TEXT NOT NULL,
    "innings" INTEGER NOT NULL,
    "over" INTEGER NOT NOT NULL,
    "predictedBucket" "PredictionBucket" NOT NULL,
    "actualBucket" "PredictionBucket",
    "points" INTEGER NOT NULL DEFAULT 0,
    "status" "PredictionStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "scoredAt" TIMESTAMP(3),

    CONSTRAINT "predictions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "predictions_userId_matchId_inningsId_over_key"
ON "predictions"("userId", "matchId", "inningsId", "over");

CREATE INDEX "predictions_matchId_inningsId_over_status_idx"
ON "predictions"("matchId", "inningsId", "over", "status");

CREATE INDEX "predictions_userId_matchId_status_idx"
ON "predictions"("userId", "matchId", "status");

ALTER TABLE "predictions"
ADD CONSTRAINT "predictions_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "predictions"
ADD CONSTRAINT "predictions_matchId_fkey"
FOREIGN KEY ("matchId") REFERENCES "matches"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
