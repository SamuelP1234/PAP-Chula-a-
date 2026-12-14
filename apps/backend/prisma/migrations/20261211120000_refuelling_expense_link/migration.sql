-- Ligação 1:1 abastecimento -> despesa automática (DEC-046).
ALTER TABLE "expenses" ADD COLUMN "refuelling_id" UUID;

CREATE UNIQUE INDEX "expenses_refuelling_id_key" ON "expenses"("refuelling_id");

ALTER TABLE "expenses" ADD CONSTRAINT "expenses_refuelling_id_fkey"
  FOREIGN KEY ("refuelling_id") REFERENCES "refuellings"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
