-- Lien avec Synapse : identifiant externe des partenaires et des clients
ALTER TABLE "Partner" ADD COLUMN "synapseId" TEXT;
ALTER TABLE "Client" ADD COLUMN "synapseId" TEXT;
CREATE UNIQUE INDEX "Partner_synapseId_key" ON "Partner"("synapseId");
CREATE UNIQUE INDEX "Client_synapseId_key" ON "Client"("synapseId");
