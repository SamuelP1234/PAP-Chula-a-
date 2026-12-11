-- CreateEnum
CREATE TYPE "RoadEventType" AS ENUM ('OBSTRUCTION', 'ACCIDENT', 'WORKS', 'CLOSURE', 'HEAVY_TRAFFIC', 'DANGER');

-- CreateEnum
CREATE TYPE "RoadEventStatus" AS ENUM ('ACTIVE', 'RESOLVED', 'EXPIRED', 'REMOVED');

-- CreateEnum
CREATE TYPE "RoadEventFeedbackKind" AS ENUM ('confirm', 'resolve');

-- CreateEnum
CREATE TYPE "ReportTargetKind" AS ENUM ('road_event');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'RESOLVED_DISMISSED', 'RESOLVED_UPHELD');

-- CreateTable
CREATE TABLE "road_events" (
    "id" UUID NOT NULL,
    "reporter_id" UUID NOT NULL,
    "type" "RoadEventType" NOT NULL,
    "label" VARCHAR(160),
    "description" VARCHAR(500),
    "severity" INTEGER,
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,
    "location" geography(Point, 4326),
    "status" "RoadEventStatus" NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "confirm_count" INTEGER NOT NULL DEFAULT 0,
    "resolve_count" INTEGER NOT NULL DEFAULT 0,
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "road_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "road_event_feedback" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "RoadEventFeedbackKind" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "road_event_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reports" (
    "id" UUID NOT NULL,
    "reporter_id" UUID NOT NULL,
    "target_kind" "ReportTargetKind" NOT NULL,
    "target_id" UUID NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "handled_by" UUID,
    "handled_at" TIMESTAMPTZ(6),
    "resolution_note" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "id" UUID NOT NULL,
    "admin_id" UUID NOT NULL,
    "action" VARCHAR(60) NOT NULL,
    "target_kind" VARCHAR(40) NOT NULL,
    "target_id" UUID,
    "reason" VARCHAR(500),
    "meta" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "road_events_status_expires_at_idx" ON "road_events"("status", "expires_at");

-- CreateIndex
CREATE INDEX "road_events_location_gist" ON "road_events" USING GIST ("location");

-- CreateIndex
CREATE UNIQUE INDEX "road_event_feedback_event_id_user_id_kind_key" ON "road_event_feedback"("event_id", "user_id", "kind");

-- CreateIndex
CREATE INDEX "reports_status_created_at_idx" ON "reports"("status", "created_at");

-- CreateIndex
CREATE INDEX "admin_audit_logs_created_at_idx" ON "admin_audit_logs"("created_at");

-- AddForeignKey
ALTER TABLE "road_events" ADD CONSTRAINT "road_events_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "road_event_feedback" ADD CONSTRAINT "road_event_feedback_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "road_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "road_event_feedback" ADD CONSTRAINT "road_event_feedback_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_handled_by_fkey" FOREIGN KEY ("handled_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "road_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
