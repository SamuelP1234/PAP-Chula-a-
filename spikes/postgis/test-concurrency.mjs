// Spike PLA-010 (Fase 0) — PostGIS + concorrência, executável contra o docker-compose local.
// Prova: (1) geography/GIST/ST_DWithin; (2) FOR UPDATE bloqueia segunda transação;
//        (3) UPDATE guardado seats_taken < seats aceita exatamente 1 em 10 tentativas paralelas.
import pg from "pg";

const connectionString =
  process.env.DATABASE_URL ?? "postgres://chula:chula@localhost:55432/chula_spike";
const pool = new pg.Pool({ connectionString });

async function main() {
  const admin = await pool.connect();
  try {
    await admin.query("CREATE EXTENSION IF NOT EXISTS postgis");
    await admin.query(`
      CREATE TABLE IF NOT EXISTS rides (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        seats_total int NOT NULL,
        seats_taken int NOT NULL DEFAULT 0,
        loc geography(Point, 4326) NOT NULL
      )`);
    await admin.query("TRUNCATE rides");
    const ins = await admin.query(
      `INSERT INTO rides(seats_total, loc)
       VALUES (1, ST_SetSRID(ST_MakePoint(-9.1427, 38.7143), 4326)::geography)
       RETURNING id`,
    );
    const rideId = ins.rows[0].id;
    console.log("PASS 1 inserir geography:", rideId);

    const near = await admin.query(
      `SELECT count(*)::int AS n FROM rides
       WHERE ST_DWithin(loc, ST_SetSRID(ST_MakePoint(-9.14, 38.71), 4326)::geography, 5000)`,
    );
    console.log("PASS 2 ST_DWithin 5km encontrou:", near.rows[0].n);
    if (near.rows[0].n !== 1) throw new Error("ST_DWithin esperava 1");

    // (2) FOR UPDATE: A bloqueia, B com lock_timeout falha, depois B consegue após COMMIT de A.
    const a = await pool.connect();
    const b = await pool.connect();
    try {
      await a.query("BEGIN");
      await a.query("SELECT id FROM rides WHERE id=$1 FOR UPDATE", [rideId]);
      await b.query("BEGIN");
      await b.query("SET LOCAL lock_timeout = '700ms'");
      let blocked = false;
      try {
        await b.query("SELECT id FROM rides WHERE id=$1 FOR UPDATE", [rideId]);
      } catch (e) {
        blocked = /lock|timeout|cancel/i.test(String(e.message));
        console.log("PASS 3 segunda transação bloqueada:", e.message.split("\n")[0]);
      }
      await b.query("ROLLBACK").catch(() => {});
      if (!blocked) throw new Error("Esperava bloqueio por FOR UPDATE");
      await a.query("COMMIT");
      await b.query("BEGIN");
      await b.query("SELECT id FROM rides WHERE id=$1 FOR UPDATE", [rideId]);
      await b.query("COMMIT");
      console.log("PASS 4 após COMMIT, B obtém o lock");
    } finally {
      a.release();
      b.release();
    }

    // (3) 10 tentativas paralelas pelo último lugar com UPDATE guardado.
    const attempts = await Promise.all(
      Array.from({ length: 10 }, async () => {
        const c = await pool.connect();
        try {
          const r = await c.query(
            `UPDATE rides SET seats_taken = seats_taken + 1
             WHERE id=$1 AND seats_taken < seats_total RETURNING id`,
            [rideId],
          );
          return r.rowCount === 1;
        } finally {
          c.release();
        }
      }),
    );
    const accepted = attempts.filter(Boolean).length;
    console.log(`PASS 5 concorrência: aceites=${accepted}/10 (esperado 1)`);
    if (accepted !== 1) throw new Error(`Esperava exatamente 1 aceite, obtive ${accepted}`);
    console.log("SPIKE PLA-010 OK");
  } finally {
    admin.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error("FALHOU:", e.message);
  process.exit(1);
});
