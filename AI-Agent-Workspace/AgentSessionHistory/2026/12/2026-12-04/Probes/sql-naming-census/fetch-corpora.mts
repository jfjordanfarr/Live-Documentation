// Fetches corpora of the standing run's pinned list into a cache, by the standing run's own fetch, without scanning.
// Usage: npx tsx --tsconfig ./tsconfig.base.json fetch-corpora.mts <cache> <name>...
import pinned from "../../../../../../../scripts/real-repositories/corpora.json";
import { fetchCorpus } from "../../../../../../../scripts/real-repositories/fetch";

const [cache, ...names] = process.argv.slice(2);
for (const name of names) {
  const corpus = (pinned as { corpora: Array<{ name: string; url: string; commit: string }> }).corpora.find((entry) => entry.name === name);
  if (!corpus) throw new Error(`${name} is not pinned`);
  const outcome = await fetchCorpus(corpus, cache);
  console.log(name, JSON.stringify(outcome).slice(0, 200));
}
