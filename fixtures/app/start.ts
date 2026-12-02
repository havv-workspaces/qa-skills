// Usage: node fixtures/app/start.ts [--port 4173] [--bugs B01,B02|all|none]   (BUGS env also works)
import { parseBugs } from './bugs.ts';
import { startApp } from './server.ts';

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const bugs = parseBugs(opt('bugs') ?? process.env.BUGS);
const port = Number(opt('port') ?? process.env.PORT ?? 4173);
const app = await startApp({ bugs, port });
console.log(JSON.stringify({ url: app.url, bugs: [...bugs] }));
process.on('SIGINT', () => app.close().then(() => process.exit(0)));
