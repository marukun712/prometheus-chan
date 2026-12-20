import type { Animation } from "@kokoro/rig";
import {
	type Message,
	MessageSchema,
	type State,
	StateSchema,
} from "../src/schema.ts";
import {
	applyAnim,
	loadCharacter,
	makeAnims,
	makeApplyFace,
	makeBodyRig,
	makeGroupRigs,
	moveDuration,
	setupStage,
} from "./character.ts";
import { emptyInputs, fetchAnim } from "./pack.ts";

const voicePlayer = new Audio();

async function playVoice(voice: string) {
	try {
		const res = await fetch(`/pack/${voice}`);
		if (!res.ok) return;
		const blob = await res.blob();
		voicePlayer.src = URL.createObjectURL(blob);
		await voicePlayer.play();
	} catch (e) {
		console.error(e);
	}
}

function listenMessages(
	onMessage: (message: Message) => void,
	onState: (state: State) => void,
) {
	const source = new EventSource("/messages");
	source.onmessage = (ev) => {
		onMessage(MessageSchema.parse(JSON.parse(ev.data)));
	};
	source.addEventListener("state", (ev: MessageEvent) => {
		onState(StateSchema.parse(JSON.parse(ev.data)));
	});
}

function appendChatMessage(log: HTMLElement, message: Message) {
	const item = document.createElement("li");
	item.textContent = message.text;

	const time = document.createElement("time");
	time.textContent = new Date(message.time).toLocaleTimeString("ja-JP", {
		hour: "2-digit",
		minute: "2-digit",
	});
	item.appendChild(time);

	log.appendChild(item);
	log.scrollTop = log.scrollHeight;
}

async function main() {
	const stage = document.getElementById("stage");
	if (!stage) return;

	const chatLog = document.getElementById("chat-log");
	if (!chatLog) return;

	const anim = await fetchAnim();
	if (!anim) return;

	const idle = anim.move[anim.idle.move];
	if (!idle) {
		console.error(`${anim.idle.move} というmoveはありません`);
		return;
	}

	const { app, viewport } = await setupStage(stage);

	const character = await loadCharacter(`/pack/${anim.psd}`);
	viewport.addChild(character.container);

	const bodyRig = makeBodyRig(character.nodes, anim.group);
	const groupRigs = makeGroupRigs(character.nodes, anim.group);

	const applyFace = makeApplyFace(character.nodes, anim.face);
	applyFace(anim.idle.face);

	let inputs = emptyInputs(anim);
	let anims: Map<string, Animation> = makeAnims(idle, inputs, bodyRig.h);
	let time = 0;
	let playing = anim.idle.move;
	let received = anim.idle.move;
	let backToIdle: ReturnType<typeof setTimeout> | undefined;

	const play = (name: string) => {
		const move = anim.move[name];
		if (!move) {
			console.error(`${name} というmoveはありません`);
			return undefined;
		}
		playing = name;
		anims = makeAnims(move, inputs, bodyRig.h);
		time = 0;
		return move;
	};

	app.ticker.add((ticker) => {
		time += ticker.deltaMS / 1000;
		applyAnim(anims, time, bodyRig, groupRigs);
	});

	listenMessages(
		(message) => {
			appendChatMessage(chatLog, message);
			if (message.voice) playVoice(message.voice);
		},
		(state) => {
			inputs = state.inputs;
			applyFace(state.face);

			if (state.move === received) {
				const move = anim.move[playing];
				if (move) anims = makeAnims(move, inputs, bodyRig.h);
				return;
			}

			received = state.move;
			clearTimeout(backToIdle);

			const move = play(state.move);
			if (!move || move.loop) return;

			backToIdle = setTimeout(() => {
				play(anim.idle.move);
			}, moveDuration(move, inputs) * 1000);
		},
	);
}

main();
