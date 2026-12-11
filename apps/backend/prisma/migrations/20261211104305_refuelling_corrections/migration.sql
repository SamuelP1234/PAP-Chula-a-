-- CreateTable
CREATE TABLE "refuelling_corrections" (
    "id" UUID NOT NULL,
    "refuelling_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "previous" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refuelling_corrections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "refuelling_corrections_refuelling_id_idx" ON "refuelling_corrections"("refuelling_id");

-- AddForeignKey
ALTER TABLE "refuelling_corrections" ADD CONSTRAINT "refuelling_corrections_refuelling_id_fkey" FOREIGN KEY ("refuelling_id") REFERENCES "refuellings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refuelling_corrections" ADD CONSTRAINT "refuelling_corrections_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
