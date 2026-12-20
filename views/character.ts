import {
	type Animation,
	byName,
	drawPSD,
	getMeshPosition,
	groupNodes,
	loop,
	or,
	type Pose,
	Rig,
	resolveSeqExpr,
	type SeqExpr,
	type SpriteNode,
	Switcher,
	setupCanvas,
	walkPSD,
	withParent,
} from "@kokoro/rig";
import { all, create } from "mathjs/number";
import { Container } from "pixi.js";
import { Viewport } from "pixi-viewport";
import type { Anim, Inputs, Move } from "../src/schema.ts";

const math = create(all);
const meshVertices = 50;
const bodyGroup = "body";

export async function setupStage(stage: HTMLElement) {
	const app = await setupCanvas(stage);

	const viewport = new Viewport({
		screenWidth: globalThis.innerWidth,
		screenHeight: globalThis.innerHeight,
		worldWidth: 1000,
		worldHeight: 1000,
		events: app.renderer.events,
	});

	app.stage.addChild(viewport);
	viewport.drag().pinch().wheel();

	return { app, viewport };
}

export async function loadCharacter(url: string) {
	const layers = await walkPSD(url);
	const nodes = drawPSD(layers, meshVertices, meshVertices);

	const container = new Container();
	for (const node of nodes) container.addChild(node.container);

	return { container, nodes };
}

export function makeBodyRig(nodes: SpriteNode[], groups: Anim["group"]) {
	const grouped = new Set(Object.values(groups).flat());
	return new Rig(nodes.filter((node) => !grouped.has(node.name)));
}

export function makeGroupRigs(nodes: SpriteNode[], groups: Anim["group"]) {
	const rigs = new Map<string, Rig>();
	for (const [name, layers] of Object.entries(groups)) {
		const matched = groupNodes(nodes, or(...layers.map(byName)));
		if (matched.nodes.length > 0) rigs.set(name, new Rig(matched.nodes));
	}
	return rigs;
}

export function makeApplyFace(nodes: SpriteNode[], faces: string[]) {
	const switcher = new Switcher(nodes, faces);

	return (name: string | undefined) => {
		if (!name) return;
		switcher.apply(
			Object.fromEntries(faces.map((face) => [face, face === name])),
		);
	};
}

function makeTemplate(height: number): Record<string, Pose> {
	const size = height * 0.1;
	const pivot = { u: 0.5, v: 1 };

	return {
		neutral: () => ({ tx: 0, ty: 0, rot: 0, pivot }),
		up: () => ({ tx: 0, ty: -size, rot: 0, pivot }),
		down: () => ({ tx: 0, ty: size, rot: 0, pivot }),
		left: () => ({ tx: -size, ty: 0, rot: 0, pivot }),
		right: () => ({ tx: size, ty: 0, rot: 0, pivot }),
		leanLeft: () => ({ tx: 0, ty: 0, rot: -0.1, pivot }),
		leanRight: () => ({ tx: 0, ty: 0, rot: 0.1, pivot }),
		swing: (u, v) => {
			const { fromBottom } = getMeshPosition(u, v);
			return { tx: size * fromBottom, ty: 0, rot: 0, pivot };
		},
		shrink: (u, v) => {
			const { fromTop, fromCenterX } = getMeshPosition(u, v);
			return { tx: -size * fromCenterX, ty: size * fromTop, rot: 0, pivot };
		},
	};
}

function evaluate(value: number | string, inputs: Inputs) {
	if (typeof value === "number") return value;
	return Number(math.evaluate(value, { ...inputs }));
}

export function makeAnims(move: Move, inputs: Inputs, height: number) {
	const template = makeTemplate(height);
	const anims = new Map<string, Animation>();

	for (const [name, clips] of Object.entries(move.group)) {
		let total = 0;
		const seqExpr: SeqExpr = clips.map((clip) => {
			const duration = evaluate(clip.duration, inputs);
			total += duration;

			const pose =
				typeof clip.pose === "string"
					? clip.pose
					: { lerp: clip.pose.lerp, t: evaluate(clip.pose.t, inputs) };

			return { pose, duration, ease: clip.ease };
		});

		const anim = resolveSeqExpr(template, seqExpr);
		anims.set(name, move.loop ? loop(anim, total) : anim);
	}

	return anims;
}

export function moveDuration(move: Move, inputs: Inputs) {
	let longest = 0;
	for (const clips of Object.values(move.group)) {
		let total = 0;
		for (const clip of clips) total += evaluate(clip.duration, inputs);
		longest = Math.max(longest, total);
	}
	return longest;
}

export function applyAnim(
	anims: Map<string, Animation>,
	time: number,
	bodyRig: Rig,
	groupRigs: Map<string, Rig>,
) {
	const base = anims.get(bodyGroup)?.(time) ?? [];
	bodyRig.apply(base);

	const applyWithBody = withParent(bodyRig, base);

	for (const [name, rig] of groupRigs) {
		const anim = anims.get(name);
		applyWithBody(rig, anim ? anim(time) : []);
	}
}
