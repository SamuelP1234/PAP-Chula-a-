# Spike PLA-010 — PostGIS + concorrência

Prova executável das duas decisões técnicas críticas da Fase 0: PostGIS (`geography`, GIST, `ST_DWithin`) e integridade de lotação sob concorrência (`FOR UPDATE` + `UPDATE` guardado), conforme RN-RID-02.

## Correr

```bash
cd spikes/postgis
npm install          # dependência única: pg
docker compose up -d # binário Docker também em /Applications/Docker.app/Contents/Resources/bin/docker
npm test             # DATABASE_URL pode ser definido; omissão usa localhost:55432
docker compose down -v
```

Saída esperada: linhas `PASS 1…5` e `SPIKE PLA-010 OK` (exatamente 1 aceite em 10 tentativas paralelas pelo último lugar).
