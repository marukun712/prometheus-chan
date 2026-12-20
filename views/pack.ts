import { type Anim, AnimSchema, type Inputs } from "../src/schema.ts";

export async function fetchAnim() {
	try {
		const res = await fetch("/conf");
		if (!res.ok) return null;
		return AnimSchema.parse(await res.json());
	} catch (e) {
		console.error(e);
		return null;
	}
}

export function emptyInputs(anim: Anim): Inputs {
	const inputs: Inputs = {};
	for (const name of Object.keys(anim.query)) {
		inputs[name] = 0;
	}
	return inputs;
}
