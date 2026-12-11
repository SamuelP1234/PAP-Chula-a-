-- RoadWatch: geography sincronizada a partir de latitude/longitude (trigger).

CREATE OR REPLACE FUNCTION sync_road_event_location()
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

CREATE TRIGGER "road_events_sync_location"
BEFORE INSERT OR UPDATE OF latitude, longitude ON "road_events"
FOR EACH ROW
EXECUTE FUNCTION sync_road_event_location();

UPDATE "road_events" SET latitude = latitude WHERE location IS NULL;
