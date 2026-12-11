-- CarPool: paragens com geography sincronizada (trigger, igual às estações)
-- e unicidade parcial de reserva ativa por passageiro/viagem (RN-RID-01).

CREATE OR REPLACE FUNCTION sync_ride_stop_location()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.latitude IS NULL OR NEW.longitude IS NULL THEN
    NEW.location := NULL;
  ELSE
    NEW.location := ST_SetSRID(
      ST_MakePoint(NEW.longitude::double precision, NEW.latitude::double precision),
      4326
    )::geography;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "ride_stops_sync_location"
BEFORE INSERT OR UPDATE OF latitude, longitude ON "ride_stops"
FOR EACH ROW
EXECUTE FUNCTION sync_ride_stop_location();

UPDATE "ride_stops" SET latitude = latitude WHERE location IS NULL AND latitude IS NOT NULL;

CREATE UNIQUE INDEX "bookings_active_passenger_ride_uniq"
ON "bookings" ("passenger_id", "ride_id")
WHERE status IN ('REQUESTED', 'ACCEPTED');
