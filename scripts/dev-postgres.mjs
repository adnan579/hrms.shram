// Starts a throwaway local PostgreSQL (no Docker needed) for development and tests.
//   node scripts/dev-postgres.mjs            -> keeps running, prints DATABASE_URL
//   node scripts/dev-postgres.mjs --next     -> ensures local Postgres is up and runs `next dev`
// Used automatically by the test setup when TEST_DATABASE_URL is not provided.
import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';

export async function startLocalPostgres({ port = 54329, dir = path.resolve('.local-pg'), dbName = 'hellojobs_test' } = {}) {
  const { default: pgMod } = await import('pg');
  try {
    const client = new pgMod.Client({
      connectionString: `postgres://hj:hj@localhost:${port}/postgres`,
      connectionTimeoutMillis: 1500,
    });
    await client.connect();
    await client.query(`CREATE DATABASE "${dbName}"`).catch(() => {});
    await client.end();
    return { url: `postgres://hj:hj@localhost:${port}/${dbName}`, stop: async () => {} };
  } catch {
    /* cluster not running yet */
  }

  const nativeLibDir = path.resolve('node_modules/@embedded-postgres/linux-x64/native/lib');
  if (fs.existsSync(nativeLibDir)) {
    for (const [link, target] of [
      ['libicuuc.so.60', 'libicuuc.so.60.2'],
      ['libicui18n.so.60', 'libicui18n.so.60.2'],
      ['libicudata.so.60', 'libicudata.so.60.2'],
      ['libpq.so.5', 'libpq.so.5.18'],
      ['libpgtypes.so.3', 'libpgtypes.so.3.18'],
      ['libecpg.so.6', 'libecpg.so.6.18'],
      ['libecpg_compat.so.3', 'libecpg_compat.so.3.18'],
    ]) {
      const linkPath = path.join(nativeLibDir, link);
      if (!fs.existsSync(linkPath) && fs.existsSync(path.join(nativeLibDir, target))) {
        try {
          fs.symlinkSync(target, linkPath);
        } catch {
          /* ignore */
        }
      }
    }
    const currentLd = process.env.LD_LIBRARY_PATH || '';
    if (!currentLd.split(':').includes(nativeLibDir)) {
      process.env.LD_LIBRARY_PATH = currentLd ? `${nativeLibDir}:${currentLd}` : nativeLibDir;
    }
  }

  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
  const dataDir = path.join(dir, 'data');
  const fresh = !fs.existsSync(path.join(dataDir, 'PG_VERSION'));
  if (fresh && fs.existsSync(dataDir)) {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
  fs.mkdirSync(dir, { recursive: true });
  if (isRoot) {
    // Postgres refuses to run as root; ensure the `postgres` system user exists and can traverse to `dir` and native binaries.
    execSync(
      `id -u postgres >/dev/null 2>&1 || (groupadd postgres 2>/dev/null || true; useradd -g postgres postgres 2>/dev/null || true); ` +
        `chmod -R o+rx "${path.resolve('node_modules/@embedded-postgres')}" 2>/dev/null || true; ` +
        `chmod o+rx "${path.dirname(path.dirname(dir))}" "${path.dirname(dir)}" "${dir}" 2>/dev/null || true; ` +
        `chown -R postgres:postgres "${dir}" 2>/dev/null || true`
    );
  }
  const pidFile = path.join(dataDir, 'postmaster.pid');
  if (!fresh && fs.existsSync(pidFile)) {
    try {
      fs.unlinkSync(pidFile);
    } catch {
      /* ignore stale pid cleanup failure */
    }
  }
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'hj',
    password: 'hj',
    port,
    persistent: true,
    createPostgresUser: isRoot,
    postgresFlags: ['-c', 'fsync=off'],
    onLog: () => {},
  });
  if (fresh) await pg.initialise();
  await pg.start();
  for (const name of new Set([dbName, 'hellojobs_test', 'hellojobs_dev'])) {
    try {
      await pg.createDatabase(name);
    } catch {
      /* already exists */
    }
  }
  return { url: `postgres://hj:hj@localhost:${port}/${dbName}`, stop: () => pg.stop() };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const rawArgs = process.argv.slice(2);
  if (rawArgs[0] === '--next') {
    const nextArgs = [];
    let hasPort = false;
    let hasHost = false;
    for (let i = 1; i < rawArgs.length; i += 1) {
      const arg = rawArgs[i];
      if (arg === '--host' || arg === '--hostname' || arg === '-H') {
        hasHost = true;
        nextArgs.push('--hostname');
      } else if (arg?.startsWith('--host=')) {
        hasHost = true;
        nextArgs.push(`--hostname=${arg.slice('--host='.length)}`);
      } else if (arg?.startsWith('--hostname=')) {
        hasHost = true;
        nextArgs.push(arg);
      } else {
        if (arg === '--port' || arg === '-p' || arg?.startsWith('--port=')) hasPort = true;
        if (arg !== undefined) nextArgs.push(arg);
      }
    }
    const envPort =
      process.env.PORT && process.env.PORT !== process.env.NGINX_PORT
        ? process.env.PORT
        : process.env.DEFAULT_APP_PORT || '3000';
    if (!hasPort) nextArgs.push('--port', envPort);
    if (!hasHost) nextArgs.push('--hostname', '0.0.0.0');

    let databaseUrl = (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();
    let reachable = false;
    if (databaseUrl && !databaseUrl.includes('@host:')) {
      try {
        const { default: pgMod } = await import('pg');
        const probe = new pgMod.Client({ connectionString: databaseUrl, connectionTimeoutMillis: 1500 });
        await probe.connect();
        await probe.end();
        reachable = true;
      } catch {
        reachable = false;
      }
    }
    if (!reachable) {
      const targetDb = databaseUrl.includes('localhost:54329/')
        ? databaseUrl.split('/').pop()?.split('?')[0] || 'hellojobs_dev'
        : 'hellojobs_dev';
      const { url } = await startLocalPostgres({ dbName: targetDb });
      databaseUrl = url;
    }

    const nextBin = path.resolve('node_modules', '.bin', 'next');
    const child = spawn(nextBin, ['dev', ...nextArgs], {
      stdio: 'inherit',
      env: { ...process.env, PORT: envPort, DATABASE_URL: databaseUrl, POSTGRES_URL: databaseUrl },
    });
    for (const sig of ['SIGINT', 'SIGTERM']) {
      process.on(sig, () => child.kill(sig));
    }
    child.on('exit', (code) => process.exit(code ?? 0));
  } else {
    const { url } = await startLocalPostgres();
    console.log(`Local Postgres running.\nDATABASE_URL=${url}\nPress Ctrl+C to stop.`);
    process.on('SIGINT', () => process.exit(0));
    setInterval(() => {}, 1 << 30);
  }
}
