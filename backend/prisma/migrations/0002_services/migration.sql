ALTER TABLE "Client" ADD COLUMN "meta" JSONB;

CREATE TABLE "ConfigDraft" (
  "clientId" TEXT NOT NULL, "data" JSONB NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL,
  "updatedById" TEXT, "updatedBy" TEXT NOT NULL,
  CONSTRAINT "ConfigDraft_pkey" PRIMARY KEY ("clientId"));
ALTER TABLE "ConfigDraft" ADD CONSTRAINT "ConfigDraft_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ConfigVersion" (
  "id" TEXT NOT NULL, "clientId" TEXT NOT NULL, "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "actorName" TEXT NOT NULL, "changes" JSONB NOT NULL, "snapshot" JSONB NOT NULL,
  CONSTRAINT "ConfigVersion_pkey" PRIMARY KEY ("id"));
CREATE INDEX "ConfigVersion_clientId_at_idx" ON "ConfigVersion"("clientId", "at");
ALTER TABLE "ConfigVersion" ADD CONSTRAINT "ConfigVersion_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Closure" (
  "id" TEXT NOT NULL, "clientId" TEXT NOT NULL, "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "until" TIMESTAMP(3), "untilLabel" TEXT NOT NULL, "sound" TEXT, "actorName" TEXT NOT NULL,
  "scheduleId" INTEGER NOT NULL, "previous" JSONB NOT NULL, "endedAt" TIMESTAMP(3),
  CONSTRAINT "Closure_pkey" PRIMARY KEY ("id"));
CREATE INDEX "Closure_clientId_endedAt_idx" ON "Closure"("clientId", "endedAt");
ALTER TABLE "Closure" ADD CONSTRAINT "Closure_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
