CREATE TYPE "AccountKind" AS ENUM ('GC', 'PARTNER');

CREATE TABLE "User" (
  "id" TEXT NOT NULL, "email" TEXT NOT NULL, "name" TEXT NOT NULL,
  "kind" "AccountKind" NOT NULL DEFAULT 'GC', "partnerId" TEXT,
  "passwordHash" TEXT NOT NULL, "totpSecretEnc" TEXT, "totpEnabled" BOOLEAN NOT NULL DEFAULT false,
  "failedLogins" INTEGER NOT NULL DEFAULT 0, "lockedUntil" TIMESTAMP(3), "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "lastLoginAt" TIMESTAMP(3),
  CONSTRAINT "User_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

CREATE TABLE "Session" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "tokenHash" TEXT NOT NULL, "mfaPassed" BOOLEAN NOT NULL DEFAULT false,
  "ip" TEXT, "userAgent" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "expiresAt" TIMESTAMP(3) NOT NULL, "revokedAt" TIMESTAMP(3),
  CONSTRAINT "Session_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

CREATE TABLE "Partner" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "slug" TEXT NOT NULL, "color" TEXT NOT NULL,
  CONSTRAINT "Partner_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "Partner_name_key" ON "Partner"("name");
CREATE UNIQUE INDEX "Partner_slug_key" ON "Partner"("slug");

CREATE TABLE "Client" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "city" TEXT NOT NULL, "partnerId" TEXT NOT NULL,
  "wazoTenantUuid" TEXT NOT NULL, "wazoContext" TEXT NOT NULL, "mainNumber" TEXT, "internalNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Client_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "Client_wazoTenantUuid_key" ON "Client"("wazoTenantUuid");

CREATE TABLE "AuditLog" (
  "id" BIGSERIAL NOT NULL, "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "actorId" TEXT, "actorName" TEXT NOT NULL,
  "action" TEXT NOT NULL, "target" TEXT, "clientId" TEXT, "before" JSONB, "after" JSONB, "ip" TEXT, "ok" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id"));
CREATE INDEX "AuditLog_clientId_at_idx" ON "AuditLog"("clientId", "at");
CREATE INDEX "AuditLog_at_idx" ON "AuditLog"("at");

ALTER TABLE "User" ADD CONSTRAINT "User_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Client" ADD CONSTRAINT "Client_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Historique en ajout seul : personne, pas meme l'application, ne peut
-- reecrire ou effacer une ligne. Un attaquant qui prendrait la main sur le
-- backend ne pourrait pas effacer ses traces.
CREATE FUNCTION audit_log_ajout_seul() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'AuditLog est en ajout seul (% refuse)', TG_OP;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER audit_log_pas_de_modification BEFORE UPDATE OR DELETE OR TRUNCATE ON "AuditLog"
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_ajout_seul();
