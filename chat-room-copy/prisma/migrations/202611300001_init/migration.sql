CREATE TABLE "Room" ("id" TEXT PRIMARY KEY, "name" TEXT NOT NULL UNIQUE);
CREATE TABLE "Message" ("id" UUID PRIMARY KEY, "sequence" BIGSERIAL NOT NULL UNIQUE, "roomId" TEXT NOT NULL REFERENCES "Room"("id"), "sender" TEXT NOT NULL, "html" TEXT NOT NULL, "format" TEXT NOT NULL DEFAULT 'html', "version" INTEGER NOT NULL DEFAULT 1, "clientKey" TEXT NOT NULL UNIQUE, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "Message_roomId_sequence_idx" ON "Message"("roomId", "sequence");
CREATE TABLE "Image" ("id" UUID PRIMARY KEY, "key" TEXT NOT NULL UNIQUE, "status" TEXT NOT NULL DEFAULT 'pending', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "messageId" UUID UNIQUE REFERENCES "Message"("id"));
CREATE INDEX "Image_status_createdAt_idx" ON "Image"("status", "createdAt");
INSERT INTO "Room" ("id", "name") VALUES ('general', 'General'), ('web', 'Web');
