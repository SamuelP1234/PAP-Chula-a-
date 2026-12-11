-- FUEL-001/002: geography sincronizada a partir de latitude/longitude (DEC-033).
-- Prisma escreve apenas lat/lng; a BD mantém o ponto pesquisável com GIST.

CREATE INDEX "fuel_stations_location_gist" ON "fuel_stations" USING GIST ("location");

CREATE OR REPLACE FUNCTION sync_fuel_station_location()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.location := ST_SetSRID(
    ST_MakePoint(NEW.longitude::double precision, NEW.latitude::double precision),
    4326
  )::geography;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "fuel_stations_sync_location"
BEFORE INSERT OR UPDATE OF latitude, longitude ON "fuel_stations"
FOR EACH ROW
EXECUTE FUNCTION sync_fuel_station_location();

-- Backfill de eventuais linhas anteriores ao trigger.
UPDATE "fuel_stations" SET latitude = latitude WHERE location IS NULL;
