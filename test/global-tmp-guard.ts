// Fails the suite if it leaves repro-* / pwrun-* / qa-skills-repro-* directories behind in os.tmpdir().
// Compares against a snapshot taken before the suite, so only dirs that appeared during this run count.
// (Another process creating such dirs at the same time would cause a false alarm; run the suite alone.)
import fs from 'node:fs';
import os from 'node:os';

const PATTERN = /^(repro-|pwrun-|qa-skills-repro-)/;
const list = () => fs.readdirSync(os.tmpdir()).filter((n) => PATTERN.test(n));

export default async function globalSetup() {
  const before = new Set(list());
  return async () => {
    const leaked = list().filter((n) => !before.has(n));
    if (leaked.length) throw new Error(`Test run leaked ${leaked.length} temp dir(s) in ${os.tmpdir()}: ${leaked.join(', ')}`);
  };
}
