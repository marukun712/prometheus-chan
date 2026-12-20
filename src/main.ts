import { loadAlert, loadAnim } from "./load.ts";
import { CharacterRunner } from "./runner.ts";

const [packName] = process.argv.slice(2);

if (!packName) {
	console.error("使い方: bun run runner <pack>");
	process.exit(1);
}

const packDir = `./packs/${packName}`;
const anim = loadAnim(`${packDir}/anim.yaml`);
const alert = loadAlert(`${packDir}/alert.yaml`);

new CharacterRunner(packDir, anim, alert).start();
