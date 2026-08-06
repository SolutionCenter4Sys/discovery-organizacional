export const BASELINE_VERSIONS = [
  "000",
  "001",
  "002",
  "003",
  "004",
  "005",
  "006",
  "007",
  "008",
  "009",
  "010",
  "011",
];

/** @param {string} file */
export function extractVersion(file) {
  return file.replace(/\.sql$/i, "");
}

/**
 * Migra chaves legadas (ex.: "017") para o nome completo do arquivo
 * (ex.: "017_catalog_entities") quando vários SQLs compartilham o mesmo prefixo.
 *
 * @param {import("pg").Client} client
 * @param {string[]} files
 */
async function repairLegacyMigrationKeys(client, files) {
  const { rows } = await client.query("SELECT version FROM schema_migrations");
  const applied = new Set(rows.map((r) => r.version));

  for (const legacy of [...applied]) {
    if (!/^\d{3}$/.test(legacy)) continue;

    const siblings = files
      .filter((f) => f.startsWith(`${legacy}_`) || f.startsWith(`${legacy}.`))
      .sort();

    if (siblings.length === 0) continue;

    const firstFull = extractVersion(siblings[0]);
    if (applied.has(firstFull)) continue;

    await client.query(
      `UPDATE schema_migrations SET version = $1 WHERE version = $2`,
      [firstFull, legacy]
    );
    applied.delete(legacy);
    applied.add(firstFull);
    console.log(`repair migration key: ${legacy} → ${firstFull}`);
  }
}

/**
 * Converte URLs estilo SQLAlchemy (ex.: postgresql+asyncpg://) para libpq/node-pg.
 * O driver continua sendo `pg`; apenas o scheme é normalizado.
 *
 * @param {string | undefined} url
 * @returns {string | undefined}
 */
export function normalizeDatabaseUrl(url) {
  if (!url) return url;
  return url.replace(/^(postgres(?:ql)?)\+[^:/]+:/i, "$1:");
}

export function getSslConfig() {
  return process.env.DATABASE_SSL === "true"
    ? { rejectUnauthorized: false }
    : false;
}

/**
 * @param {import("pg").Client} client
 */
async function ensureSchemaMigrationsTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

/**
 * Banco brownfield: schema legado (ex.: supabase/migrations manual) existe,
 * mas schema_migrations não registra 000–011. Sem baseline, o runner
 * tenta reaplicar 001+ e falha com "already exists".
 *
 * @param {import("pg").Client} client
 */
export async function isBrownfieldLegacy(client) {
  await ensureSchemaMigrationsTable(client);

  const { rows } = await client.query("SELECT version FROM schema_migrations");
  const applied = new Set(rows.map((r) => r.version));

  const baselineComplete = BASELINE_VERSIONS.every((v) => applied.has(v));
  if (baselineComplete) return false;

  const { rows: legacy } = await client.query(`
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'campaigns'
    LIMIT 1
  `);

  return legacy.length > 0;
}

/**
 * Auto-baseline em brownfield antes de runMigrations.
 * @param {import("pg").Client} client
 * @returns {Promise<boolean>} true se baseline rodou
 */
export async function maybeAutoBaseline(client) {
  if (!(await isBrownfieldLegacy(client))) return false;

  console.log(
    "brownfield detectado: schema legado presente, migrations 000–011 incompletas em schema_migrations"
  );
  console.log("registrando baseline 000–011 sem reexecutar SQL...");
  await runBaseline(client);
  return true;
}

/**
 * @param {import("pg").Client} client
 */
export async function runBaseline(client) {
  await ensureSchemaMigrationsTable(client);

  for (const version of BASELINE_VERSIONS) {
    const { rowCount } = await client.query(
      `INSERT INTO schema_migrations (version)
       VALUES ($1)
       ON CONFLICT (version) DO NOTHING`,
      [version]
    );
    if (rowCount && rowCount > 0) {
      console.log(`baseline ${version}`);
    } else {
      console.log(`skip ${version} (already recorded)`);
    }
  }

  console.log("baseline complete");
}

/**
 * Garante organização padrão (Foursys) antes de backfills 018+.
 * Usa ORG_ID do env quando definido (D-02).
 *
 * @param {import("pg").Client} client
 * @returns {Promise<string>} organization UUID
 */
export async function ensureDefaultOrganization(client) {
  const envOrgId = process.env.ORG_ID?.trim() || null;
  const { rows } = await client.query(
    `INSERT INTO organizations (id, name, slug)
     VALUES (COALESCE($1::uuid, gen_random_uuid()), 'Foursys', 'foursys')
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [envOrgId]
  );
  return rows[0].id;
}

/**
 * @param {import("pg").Client} client
 * @param {string} dir
 * @param {{ readdir: (dir: string) => Promise<string[]>, readFile: (path: string, enc: string) => Promise<string> }} fs
 */
export async function runMigrations(client, dir, fs) {
  await ensureSchemaMigrationsTable(client);
  await maybeAutoBaseline(client);

  const { rows: orgTable } = await client.query(`
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'organizations'
    LIMIT 1
  `);
  if (orgTable.length > 0) {
    const orgId = await ensureDefaultOrganization(client);
    console.log(`org ready: ${orgId}`);
  }

  const files = (await fs.readdir(dir))
    .filter((f) => f.endsWith(".sql"))
    .sort();

  await repairLegacyMigrationKeys(client, files);

  const { rows: afterRepair } = await client.query(
    "SELECT version FROM schema_migrations"
  );
  const applied = new Set(afterRepair.map((r) => r.version));

  for (const file of files) {
    const version = extractVersion(file);
    if (applied.has(version)) {
      console.log(`skip ${file} (already applied)`);
      continue;
    }

    const sql = await fs.readFile(`${dir}/${file}`, "utf8");
    console.log(`apply ${file}...`);

    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (version) VALUES ($1)",
        [version]
      );
      await client.query("COMMIT");
      console.log(`ok ${file}`);
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(`failed ${file}:`, err);
      throw err;
    }
  }

  console.log("migrate complete");
}
