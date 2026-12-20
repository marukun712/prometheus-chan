import { readFileSync } from "node:fs";
import { YAML } from "bun";
import { ZodError, type z } from "zod";
import { AlertConfSchema, AnimSchema } from "./schema.ts";

function load<T>(path: string, schema: z.ZodType<T>): T {
	try {
		return schema.parse(YAML.parse(readFileSync(path, "utf-8")));
	} catch (e) {
		if (e instanceof ZodError) {
			console.error(`${path} の設定が不正です`, e.issues);
		} else {
			console.error(`${path} を読み込めません`, e);
		}
		process.exit(1);
	}
}

export const loadAnim = (path: string) => load(path, AnimSchema);
export const loadAlert = (path: string) => load(path, AlertConfSchema);
