-- Comptes : invitation par lien à usage unique
ALTER TABLE "User" ADD COLUMN "inviteHash" TEXT;
ALTER TABLE "User" ADD COLUMN "inviteExpiresAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "invitedBy" TEXT;
CREATE UNIQUE INDEX "User_inviteHash_key" ON "User"("inviteHash");
