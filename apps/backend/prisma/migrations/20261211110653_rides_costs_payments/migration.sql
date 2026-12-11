-- CreateEnum
CREATE TYPE "RideStatus" AS ENUM ('SCHEDULED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RideStopKind" AS ENUM ('origin', 'stop', 'destination');

-- CreateEnum
CREATE TYPE "DistanceSource" AS ENUM ('routing', 'declared');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('REQUESTED', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "CostMethod" AS ENUM ('proportional', 'equal');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('money', 'mb_way', 'transfer', 'demo_card', 'other');

-- CreateEnum
CREATE TYPE "PaymentEventKind" AS ENUM ('declared', 'confirmed', 'partial', 'rejected', 'corrected', 'cancelled');

-- CreateTable
CREATE TABLE "rides" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "status" "RideStatus" NOT NULL DEFAULT 'SCHEDULED',
    "departs_at" TIMESTAMPTZ(6) NOT NULL,
    "seats_total" INTEGER NOT NULL,
    "driver_included" BOOLEAN NOT NULL DEFAULT true,
    "currency" CHAR(3) NOT NULL DEFAULT 'EUR',
    "notes_public" VARCHAR(500),
    "fuel_price_per_litre" DECIMAL(7,3) NOT NULL,
    "price_source_text" VARCHAR(120),
    "consumption_l100_used" DECIMAL(5,2) NOT NULL,
    "cost_method" "CostMethod" NOT NULL DEFAULT 'proportional',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "rides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_stops" (
    "id" UUID NOT NULL,
    "ride_id" UUID NOT NULL,
    "seq" INTEGER NOT NULL,
    "kind" "RideStopKind" NOT NULL,
    "label" VARCHAR(160) NOT NULL,
    "exact_address" VARCHAR(255),
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "location" geography(Point, 4326),
    "distance_from_prev_km" DECIMAL(9,2),
    "distance_source" "DistanceSource" NOT NULL DEFAULT 'declared',
    "toll_cents_from_prev" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ride_stops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" UUID NOT NULL,
    "ride_id" UUID NOT NULL,
    "passenger_id" UUID NOT NULL,
    "board_stop_id" UUID NOT NULL,
    "alight_stop_id" UUID NOT NULL,
    "seats" INTEGER NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'REQUESTED',
    "message" VARCHAR(500),
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_cancellations" (
    "id" UUID NOT NULL,
    "ride_id" UUID,
    "booking_id" UUID,
    "actor_id" UUID NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ride_cancellations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cost_estimates" (
    "id" UUID NOT NULL,
    "ride_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "method" "CostMethod" NOT NULL,
    "total_cents" INTEGER NOT NULL,
    "fuel_cents" INTEGER NOT NULL,
    "tolls_cents" INTEGER NOT NULL,
    "global_tolls_cents" INTEGER NOT NULL DEFAULT 0,
    "assumptions" JSONB NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cost_estimates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cost_shares" (
    "id" UUID NOT NULL,
    "estimate_id" UUID NOT NULL,
    "booking_id" UUID,
    "user_id" UUID NOT NULL,
    "distance_km" DECIMAL(9,2) NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cost_shares_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "payer_id" UUID NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "declared_at" DATE NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'EUR',
    "note" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_events" (
    "id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "kind" "PaymentEventKind" NOT NULL,
    "amount_cents" INTEGER,
    "reason" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "endpoint" VARCHAR(120) NOT NULL,
    "key" VARCHAR(128) NOT NULL,
    "request_hash" VARCHAR(64) NOT NULL,
    "response_code" INTEGER NOT NULL,
    "response_body" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rides_status_departs_at_idx" ON "rides"("status", "departs_at");

-- CreateIndex
CREATE INDEX "rides_driver_id_idx" ON "rides"("driver_id");

-- CreateIndex
CREATE INDEX "ride_stops_location_gist" ON "ride_stops" USING GIST ("location");

-- CreateIndex
CREATE UNIQUE INDEX "ride_stops_ride_id_seq_key" ON "ride_stops"("ride_id", "seq");

-- CreateIndex
CREATE INDEX "bookings_ride_id_status_idx" ON "bookings"("ride_id", "status");

-- CreateIndex
CREATE INDEX "bookings_passenger_id_status_idx" ON "bookings"("passenger_id", "status");

-- CreateIndex
CREATE INDEX "ride_cancellations_ride_id_idx" ON "ride_cancellations"("ride_id");

-- CreateIndex
CREATE INDEX "ride_cancellations_booking_id_idx" ON "ride_cancellations"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "cost_estimates_ride_id_version_key" ON "cost_estimates"("ride_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "cost_shares_estimate_id_user_id_key" ON "cost_shares"("estimate_id", "user_id");

-- CreateIndex
CREATE INDEX "payments_booking_id_idx" ON "payments"("booking_id");

-- CreateIndex
CREATE INDEX "payment_events_payment_id_created_at_idx" ON "payment_events"("payment_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_actor_id_endpoint_key_key" ON "idempotency_keys"("actor_id", "endpoint", "key");

-- AddForeignKey
ALTER TABLE "rides" ADD CONSTRAINT "rides_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rides" ADD CONSTRAINT "rides_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_stops" ADD CONSTRAINT "ride_stops_ride_id_fkey" FOREIGN KEY ("ride_id") REFERENCES "rides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_ride_id_fkey" FOREIGN KEY ("ride_id") REFERENCES "rides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_passenger_id_fkey" FOREIGN KEY ("passenger_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_board_stop_id_fkey" FOREIGN KEY ("board_stop_id") REFERENCES "ride_stops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_alight_stop_id_fkey" FOREIGN KEY ("alight_stop_id") REFERENCES "ride_stops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_cancellations" ADD CONSTRAINT "ride_cancellations_ride_id_fkey" FOREIGN KEY ("ride_id") REFERENCES "rides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_cancellations" ADD CONSTRAINT "ride_cancellations_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_cancellations" ADD CONSTRAINT "ride_cancellations_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_estimates" ADD CONSTRAINT "cost_estimates_ride_id_fkey" FOREIGN KEY ("ride_id") REFERENCES "rides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_estimates" ADD CONSTRAINT "cost_estimates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_shares" ADD CONSTRAINT "cost_shares_estimate_id_fkey" FOREIGN KEY ("estimate_id") REFERENCES "cost_estimates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_shares" ADD CONSTRAINT "cost_shares_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_shares" ADD CONSTRAINT "cost_shares_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_payer_id_fkey" FOREIGN KEY ("payer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
