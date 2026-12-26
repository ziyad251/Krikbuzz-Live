CREATE TYPE "CommentaryStatus" AS ENUM ('PENDING', 'READY', 'FAILED');

ALTER TABLE "deliveries"
ADD COLUMN "commentary" TEXT,
ADD COLUMN "commentaryStatus" "CommentaryStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "commentaryGeneratedAt" TIMESTAMP(3);

CREATE TABLE "chat_messages" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" TEXT NOT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "chat_messages_matchId_createdAt_idx"
ON "chat_messages"("matchId", "createdAt");

CREATE INDEX "chat_messages_userId_createdAt_idx"
ON "chat_messages"("userId", "createdAt");

ALTER TABLE "chat_messages"
ADD CONSTRAINT "chat_messages_matchId_fkey"
FOREIGN KEY ("matchId") REFERENCES "matches"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "chat_messages"
ADD CONSTRAINT "chat_messages_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
