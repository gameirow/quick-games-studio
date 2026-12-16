/**
 * Wraps the D1 binding so every query's rows read/written are added up per request. The totals
 * go out as X-Rows-Read / X-Rows-Written headers: the numbers the free plan's daily limits count.
 */
export interface Meter {
  read: number;
  written: number;
}

interface Meta {
  rows_read?: number;
  rows_written?: number;
}

type Raw = { __raw?: D1PreparedStatement };

export function metered(db: D1Database, m: Meter): D1Database {
  const add = (meta: Meta | undefined) => {
    m.read += meta?.rows_read ?? 0;
    m.written += meta?.rows_written ?? 0;
  };
  const wrap = (st: D1PreparedStatement): D1PreparedStatement => {
    const w = {
      __raw: st,
      bind: (...args: unknown[]) => wrap(st.bind(...args)),
      async first<T>(col?: string): Promise<T | null> {
        const r = await st.all<Record<string, unknown>>();
        add(r.meta as Meta);
        const row = r.results[0];
        if (!row) return null;
        return (col ? row[col] : row) as T;
      },
      async all<T>() {
        const r = await st.all<T>();
        add(r.meta as Meta);
        return r;
      },
      async run<T>() {
        const r = await st.run<T>();
        add(r.meta as Meta);
        return r;
      },
      raw: st.raw.bind(st),
    };
    return w as unknown as D1PreparedStatement;
  };
  return {
    prepare: (sql: string) => wrap(db.prepare(sql)),
    async batch<T>(stmts: D1PreparedStatement[]) {
      const rs = await db.batch<T>(stmts.map((s) => (s as Raw).__raw ?? s));
      for (const r of rs) add(r.meta as Meta);
      return rs;
    },
    exec: db.exec.bind(db),
    dump: (db as unknown as { dump: () => Promise<ArrayBuffer> }).dump?.bind(db),
    withSession: db.withSession?.bind(db),
  } as unknown as D1Database;
}
