/**
 * `npm test`'in giriş noktası: her koşuya KENDİ veritabanını verir.
 *
 * Neden: `DATABASE_URL` (ör. `pitwall_test`) bu makinedeki HER çalışma
 * kopyasının ve HER oturumun ortak veritabanıydı. Eski dosyaların bir kısmı
 * (`economy-*`, `gold-*`, ...) `beforeEach`'te tablo geneli `delete from
 * lobbies` / `delete from users` yapar. `--test-concurrency=1` dosyaları BİR
 * koşu içinde sıraya sokar, ama aynı veritabanında aynı anda koşan İKİNCİ bir
 * `npm test` (başka bir oturum, başka bir worktree) o silmeleri ilk koşunun
 * dosyalarının altından yapar: kendi yarattığı lobi test ortasında yok olur ve
 * rastgele bir dosya `race_runs_lobby_id_fkey`, `no_economy`, "reading
 * 'race_owner'" gibi hatalarla düşer — tekrar koşunca yeşil. Koordinasyon
 * yerine ayırma: her koşu `<taban>_r<pid>` adında taze bir veritabanı alır,
 * göçleri dosyalar kendisi uygular (`runMigrations`), koşu bitince silinir.
 *
 * `useIsolatedDatabase` ile kendi veritabanını alan dosyalar da aynı eki
 * (`PITWALL_TEST_DB_SUFFIX`) taşır; yoksa sabit adlı o veritabanları iki koşu
 * arasında yine paylaşılırdı.
 *
 *   DATABASE_URL=postgres://pitwall:pitwall@localhost:5432/pitwall_test npm test
 *   DATABASE_URL=... npm test -- test/race-runner.test.ts
 *
 * `DATABASE_URL` yalnızca sunucuyu ve taban adı gösterir; o veritabanının
 * kendisine hiçbir test yazmaz.
 */
import { spawn } from 'node:child_process';
import { Client } from 'pg';
import { isLocalConnection } from '../src/db/pool.ts';

const base = process.env.DATABASE_URL;
if (!base) {
  console.error('DATABASE_URL is not set — see server/.env.example');
  process.exit(1);
}

const baseUrl = new URL(base);
const baseName = decodeURIComponent(baseUrl.pathname.slice(1));
const suffix = `_r${process.pid}`;
const runName = `${baseName}${suffix}`;
// `create database` adı parametre alamaz; güvenli bir biçime kısıtlanır.
// Postgres adları 63 baytta keser — kesilmiş iki ad çakışırdı.
if (!/^[a-z][a-z0-9_]*$/.test(runName) || runName.length > 63) {
  console.error(`run-tests: unusable database name ${JSON.stringify(runName)}`);
  process.exit(1);
}

function urlFor(name: string): string {
  const url = new URL(base!);
  url.pathname = `/${name}`;
  return url.toString();
}

async function withAdmin<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  const admin = new Client({ connectionString: base });
  await admin.connect();
  try {
    return await fn(admin);
  } finally {
    await admin.end();
  }
}

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Bu koşunun (ya da çoktan ölmüş bir koşunun) veritabanlarını siler. */
async function dropRunDatabases(onlyOwn: boolean): Promise<void> {
  await withAdmin(async (admin) => {
    const res = await admin.query<{ datname: string }>('select datname from pg_database');
    for (const { datname } of res.rows) {
      const m = /^[a-z0-9_]+_r(\d+)$/.exec(datname);
      if (!m || !datname.startsWith(`${baseName}_`)) continue;
      const own = datname.endsWith(suffix);
      // pid yalnızca BU makinede anlamlı: uzak bir sunucudaki veritabanının
      // pid'i buradaki süreç tablosuna bakılarak ölü ilan edilemez.
      if (onlyOwn ? !own : own || !isLocalConnection(base!) || pidAlive(Number(m[1]))) continue;
      await admin.query(`drop database if exists "${datname}" with (force)`);
    }
  });
}

// Önce SIGKILL ile yarıda kalmış koşuların artıklarını topla; canlı bir
// koşunun veritabanına (pid'i yaşıyor) dokunulmaz.
await dropRunDatabases(false);
await withAdmin((admin) => admin.query(`create database ${runName}`));

const args = process.argv.slice(2);
const child = spawn(
  process.execPath,
  ['--import', 'tsx', '--test', '--test-concurrency=1', ...(args.length ? args : ['test/**/*.test.ts'])],
  {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: urlFor(runName), PITWALL_TEST_DB_SUFFIX: suffix },
  },
);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => child.kill(signal));
}
const code = await new Promise<number>((resolve) => {
  child.on('exit', (c, signal) => resolve(c ?? (signal ? 1 : 0)));
});

try {
  await dropRunDatabases(true);
} catch (err) {
  console.error('run-tests: could not drop this run\'s databases:', err);
}
process.exit(code);
