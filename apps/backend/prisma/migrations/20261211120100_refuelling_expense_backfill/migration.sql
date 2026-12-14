-- Backfill: cada abastecimento existente ganha a sua despesa de combustível
-- automática (sem duplicar se já existir uma ligada).
INSERT INTO "expenses" (
  "id", "vehicle_id", "refuelling_id", "category", "amount_cents",
  "occurred_at", "odometer_km", "note", "created_at", "updated_at"
)
SELECT
  gen_random_uuid(),
  r."vehicle_id",
  r."id",
  'fuel'::"ExpenseCategory",
  r."total_cents",
  r."occurred_at",
  r."odometer_km",
  'Abastecimento (auto)',
  NOW(),
  NOW()
FROM "refuellings" r
WHERE NOT EXISTS (
  SELECT 1 FROM "expenses" e WHERE e."refuelling_id" = r."id"
);
