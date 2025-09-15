import { Client } from 'pg';

type TableSpec = { name: string; conflictCols: string[] };

const TABLES: TableSpec[] = [
  { name: 'clients', conflictCols: ['id'] },
  { name: 'projects', conflictCols: ['id'] },
  { name: 'jobs', conflictCols: ['id'] },
  { name: 'candidates', conflictCols: ['id'] },
  { name: 'applications', conflictCols: ['id'] },
  { name: 'project_candidates', conflictCols: ['id'] },
];

async function migrateTable(source: Client, target: Client, spec: TableSpec) {
  console.log(`\n➡️  Migrating table: ${spec.name}`);
  // Fetch columns (exclude generated system columns if any)
  const colsRes = await source.query(
    `SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position`,
    [spec.name]
  );
  const columns: string[] = colsRes.rows.map(r => r.column_name);
  if (columns.length === 0) {
    console.log(`   ⚠️  Table ${spec.name} has no columns or does not exist in source. Skipping.`);
    return;
  }

  // Pull rows in batches
  const batchSize = 1000;
  let offset = 0;
  let total = 0;
  for (;;) {
    const sel = await source.query(`SELECT ${columns.map(c => '"'+c+'"').join(',')} FROM "${spec.name}" ORDER BY 1 OFFSET $1 LIMIT $2`, [offset, batchSize]);
    if (sel.rows.length === 0) break;
    const rows = sel.rows;
    total += rows.length;

    // Build insert
    const colList = columns.map(c => '"'+c+'"').join(',');
    const values: any[] = [];
    const tuples = rows.map((row, i) => {
      const base = i * columns.length;
      columns.forEach((c, j) => values.push(row[c]));
      const placeholders = columns.map((_, j) => `$${base + j + 1}`).join(',');
      return `(${placeholders})`;
    }).join(',');

    const onConflict = spec.conflictCols.length > 0
      ? ` ON CONFLICT (${spec.conflictCols.map(c => '"'+c+'"').join(',')}) DO UPDATE SET ${columns.filter(c => !spec.conflictCols.includes(c)).map(c => `"${c}" = EXCLUDED."${c}"`).join(',')}`
      : ' ON CONFLICT DO NOTHING';

    const sql = `INSERT INTO "${spec.name}" (${colList}) VALUES ${tuples}${onConflict}`;
    await target.query(sql, values);
    console.log(`   ✅ Inserted batch: ${rows.length} (total ${total})`);
    offset += batchSize;
  }
  console.log(`   ✅ Completed ${spec.name}: ${total} rows migrated.`);
}

async function main() {
  const SOURCE_DATABASE_URL = process.env.SOURCE_DATABASE_URL;
  const TARGET_DATABASE_URL = process.env.TARGET_DATABASE_URL || process.env.DATABASE_URL;
  if (!SOURCE_DATABASE_URL || !TARGET_DATABASE_URL) {
    throw new Error('SOURCE_DATABASE_URL and TARGET_DATABASE_URL (or DATABASE_URL) must be set');
  }
  console.log('🔌 Source:', SOURCE_DATABASE_URL.replace(/:[^:@/]+@/, ':[REDACTED]@'));
  console.log('🔌 Target:', TARGET_DATABASE_URL.replace(/:[^:@/]+@/, ':[REDACTED]@'));

  const src = new Client({ connectionString: SOURCE_DATABASE_URL, ssl: { rejectUnauthorized: false } as any });
  const dst = new Client({ connectionString: TARGET_DATABASE_URL, ssl: { rejectUnauthorized: false } as any });
  await src.connect();
  await dst.connect();

  try {
    for (const t of TABLES) {
      await migrateTable(src, dst, t);
    }
  } finally {
    await src.end();
    await dst.end();
  }
}

main().then(() => {
  console.log('\n🎉 Migration completed.');
  process.exit(0);
}).catch(err => {
  console.error('💥 Migration failed:', err);
  process.exit(1);
});


