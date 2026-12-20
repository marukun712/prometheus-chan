import type { Anim, Inputs } from "../src/schema.ts";
import {
	applyAnim,
	loadCharacter,
	makeAnims,
	makeApplyFace,
	makeBodyRig,
	makeGroupRigs,
	setupStage,
} from "./character.ts";
import { emptyInputs, fetchAnim } from "./pack.ts";

function renderMoveList(view: HTMLElement, anim: Anim) {
	view.replaceChildren();
	for (const name of Object.keys(anim.move)) {
		const item = document.createElement("li");
		const link = document.createElement("a");
		link.href = `/move?name=${encodeURIComponent(name)}`;
		link.textContent = name;
		item.appendChild(link);
		view.appendChild(item);
	}
}

function renderInputs(view: HTMLElement, inputs: Inputs, onChange: () => void) {
	view.replaceChildren();
	for (const name of Object.keys(inputs)) {
		const item = document.createElement("li");

		const label = document.createElement("label");
		label.textContent = name;

		const range = document.createElement("input");
		range.type = "range";
		range.min = "0";
		range.max = "1";
		range.step = "0.01";
		range.value = String(inputs[name]);

		const value = document.createElement("output");
		value.textContent = range.value;

		range.addEventListener("input", () => {
			inputs[name] = Number(range.value);
			value.textContent = range.value;
			onChange();
		});

		label.appendChild(range);
		label.appendChild(value);
		item.appendChild(label);
		view.appendChild(item);
	}
}

async function main() {
	const stage = document.getElementById("stage");
	if (!stage) return;

	const label = document.getElementById("label");
	if (!label) return;

	const moveList = document.getElementById("moves");
	if (!moveList) return;

	const inputList = document.getElementById("inputs");
	if (!inputList) return;

	const replayButton = document.getElementById("replay");
	if (!replayButton) return;

	const anim = await fetchAnim();
	if (!anim) return;

	renderMoveList(moveList, anim);

	const name = new URLSearchParams(globalThis.location.search).get("name");
	const move = name ? anim.move[name] : undefined;

	if (!name || !move) {
		label.textContent = name
			? `${name} というmoveはありません`
			: "moveを選んでください";
		return;
	}

	label.textContent = move.loop ? `${name} (loop)` : name;

	const { app, viewport } = await setupStage(stage);

	const character = await loadCharacter(`/pack/${anim.psd}`);
	viewport.addChild(character.container);

	const bodyRig = makeBodyRig(character.nodes, anim.group);
	const groupRigs = makeGroupRigs(character.nodes, anim.group);

	const applyFace = makeApplyFace(character.nodes, anim.face);
	applyFace(anim.idle.face);

	const inputs = emptyInputs(anim);
	let anims = makeAnims(move, inputs, bodyRig.h);

	renderInputs(inputList, inputs, () => {
		anims = makeAnims(move, inputs, bodyRig.h);
	});

	let time = 0;

	replayButton.hidden = move.loop;
	replayButton.addEventListener("click", () => {
		time = 0;
	});

	app.ticker.add((ticker) => {
		time += ticker.deltaMS / 1000;
		applyAnim(anims, time, bodyRig, groupRigs);
	});
}

main();
