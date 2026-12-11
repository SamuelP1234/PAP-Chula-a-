-- PostGIS é pré-requisito da coluna geography; idempotente em BD nova e no replay do shadow DB.
CREATE EXTENSION IF NOT EXISTS postgis;

-- CreateEnum
CREATE TYPE "FuelStationSource" AS ENUM ('DGEG', 'DEMO');

-- CreateTable
CREATE TABLE "fuel_stations" (
    "id" UUID NOT NULL,
    "source" "FuelStationSource" NOT NULL,
    "external_id" VARCHAR(64) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "brand" VARCHAR(80),
    "address" VARCHAR(255),
    "municipality" VARCHAR(120),
    "district" VARCHAR(120),
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,
    "location" geography(Point, 4326),
    "country_code" CHAR(2) NOT NULL DEFAULT 'PT',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "fuel_stations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fuel_prices" (
    "id" UUID NOT NULL,
    "station_id" UUID NOT NULL,
    "fuel_type" "FuelType" NOT NULL,
    "fuel_label" VARCHAR(120),
    "price_per_litre" DECIMAL(7,3) NOT NULL,
    "source" "FuelStationSource" NOT NULL,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "source_updated_at" TIMESTAMPTZ(6),
    "fetched_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fuel_prices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fuel_stations_brand_idx" ON "fuel_stations"("brand");

-- CreateIndex
CREATE INDEX "fuel_stations_municipality_idx" ON "fuel_stations"("municipality");

-- CreateIndex
CREATE UNIQUE INDEX "fuel_stations_source_external_id_key" ON "fuel_stations"("source", "external_id");

-- CreateIndex
CREATE INDEX "fuel_prices_station_id_fuel_type_fetched_at_idx" ON "fuel_prices"("station_id", "fuel_type", "fetched_at");

-- CreateIndex
CREATE INDEX "fuel_prices_fuel_type_fetched_at_idx" ON "fuel_prices"("fuel_type", "fetched_at");

-- AddForeignKey
ALTER TABLE "fuel_prices" ADD CONSTRAINT "fuel_prices_station_id_fkey" FOREIGN KEY ("station_id") REFERENCES "fuel_stations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
