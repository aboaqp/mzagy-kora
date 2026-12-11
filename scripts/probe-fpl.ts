// P0 probe — owner-run only (agents never run this script).
// Usage: npx tsx scripts/probe-fpl.ts <teamId> <completedGameweek>
// Prints one line per endpoint with status and content-type only.
// Response bodies are never printed.

const BASE_URL = 'https://fantasy.premierleague.com/api/';
const TIMEOUT_MS = 10_000;
const USER_AGENT = 'mzagy-kora/0.1 (+167242025+Mlesh7l@users.noreply.github.com)';

function usage(): never {
  console.error('Usage: npx tsx scripts/probe-fpl.ts <teamId> <completedGameweek>');
  process.exit(1);
}

function parseArgs(): { teamId: number; completedGameweek: number } {
  const args = process.argv.slice(2);
  if (args.length !== 2) {
    usage();
  }
  const [teamIdArg, completedGameweekArg] = args;
  if (
    teamIdArg === undefined ||
    completedGameweekArg === undefined ||
    !/^[0-9]+$/.test(teamIdArg) ||
    !/^[0-9]+$/.test(completedGameweekArg)
  ) {
    usage();
  }
  const teamId = Number(teamIdArg);
  const completedGameweek = Number(completedGameweekArg);
  if (
    !Number.isSafeInteger(teamId) ||
    teamId <= 0 ||
    !Number.isSafeInteger(completedGameweek) ||
    completedGameweek < 1 ||
    completedGameweek > 38
  ) {
    usage();
  }
  return { teamId, completedGameweek };
}

async function probe(path: string): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, TIMEOUT_MS);
  let status: string;
  let contentType: string;
  try {
    const response = await fetch(new URL(path, BASE_URL), {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT },
    });
    status = String(response.status);
    const headerValue = response.headers.get('content-type')?.trim();
    contentType =
      headerValue !== undefined && headerValue !== ''
        ? headerValue.replace(/[\r\n]+/g, ' ')
        : 'none';
    await response.body?.cancel().catch(() => undefined);
  } catch {
    status = controller.signal.aborted ? 'TIMEOUT' : 'NETWORK_ERROR';
    contentType = 'none';
  } finally {
    clearTimeout(timer);
  }
  console.log(`GET ${path} -> status=${status} content-type=${contentType}`);
}

async function main(): Promise<void> {
  const { teamId, completedGameweek } = parseArgs();
  const paths = [
    'bootstrap-static/',
    `entry/${teamId}/`,
    `entry/${teamId}/history/`,
    `entry/${teamId}/event/${completedGameweek}/picks/`,
    `entry/${teamId}/transfers/`,
    `event/${completedGameweek}/live/`,
    'fixtures/',
    `fixtures/?event=${completedGameweek}`,
  ];
  for (const path of paths) {
    await probe(path);
  }
}

main().catch(() => {
  process.exitCode = 1;
});
