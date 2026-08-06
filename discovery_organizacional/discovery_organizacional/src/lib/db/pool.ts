import { Pool, type QueryResult, type QueryResultRow } from "pg";
import { normalizeDatabaseUrl } from "./normalize-database-url";

declare global {
  // eslint-disable-next-line no-var
  var _pgPool: Pool | undefined;
}

function getPool(): Pool {
  if (globalThis._pgPool) return globalThis._pgPool;

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL não configurada");
  }

  const ssl =
    process.env.DATABASE_SSL === "true"
      ? { rejectUnauthorized: false }
      : false;

  globalThis._pgPool = new Pool({
    connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL),
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    ssl,
  });

  globalThis._pgPool.on("error", (err) => {
    console.error("[pg pool] unexpected client error", err);
  });

  return globalThis._pgPool;
}

export const pool = {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[]
  ): Promise<QueryResult<T>> {
    return getPool().query<T>(text, values);
  },
};
