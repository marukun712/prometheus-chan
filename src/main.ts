import { loadMetric, loadPack, loadProfile } from "./load.ts";
import { CharacterRunner } from "./runner.ts";

const [target, metricFile] = process.argv.slice(2);
const [packName, profileName] = (target ?? "").split("/");

if (!packName || !profileName || !metricFile) {
	console.error("使い方: bun run runner <pack>/<profile> <metrics>");
	process.exit(1);
}

const packDir = `./packs/${packName}`;
const pack = loadPack(`${packDir}/pack.kdl`);
const profile = loadProfile(`${packDir}/profiles/${profileName}.kdl`);
const metric = loadMetric(`./conf/metrics/${metricFile}`);

new CharacterRunner(packDir, profileName, pack, profile, metric).start();
