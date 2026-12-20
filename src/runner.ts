import { staticPlugin } from "@elysia/static";
import { Elysia } from "elysia";
import { query } from "./prometheus.ts";
import {
	type AlertConf,
	type Anim,
	type Inputs,
	type Message,
	type Webhook,
	WebhookSchema,
} from "./schema.ts";

const textEncoder = new TextEncoder();
const packPrefix = "/pack";

export class CharacterRunner {
	private assetsDir: string;
	private anim: Anim;
	private alert: AlertConf;

	private inputs: Inputs = {};
	private firing = new Map<string, string>();
	private listeners = new Set<(frame: string) => void>();
	private lastMessage: Message | null = null;

	constructor(assetsDir: string, anim: Anim, alert: AlertConf) {
		this.assetsDir = assetsDir;
		this.anim = anim;
		this.alert = alert;
		for (const name of Object.keys(anim.query)) {
			this.inputs[name] = 0;
		}
	}

	private frame(event: string, data: unknown) {
		return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
	}

	private send(event: string, data: unknown) {
		for (const listener of this.listeners) {
			listener(this.frame(event, data));
		}
	}

	private state() {
		let face = this.anim.idle.face;
		let move = this.anim.idle.move;
		for (const name of this.firing.values()) {
			const conf = this.alert.alert[name];
			if (conf?.face) face = conf.face;
			if (conf?.move) move = conf.move;
		}
		return { inputs: this.inputs, face, move };
	}

	private receive(webhook: Webhook) {
		for (const alert of webhook.alerts) {
			const name = alert.labels.alertname;
			const known = this.firing.has(alert.fingerprint);

			if (alert.status === "firing") {
				if (known) continue;
				this.firing.set(alert.fingerprint, name);
			} else {
				if (!known) continue;
				this.firing.delete(alert.fingerprint);
			}

			this.send("state", this.state());

			const message: Message = {
				alert: name,
				status: alert.status,
				text: alert.annotations.summary ?? name,
				voice: this.alert.alert[name]?.[alert.status],
				time: Date.now(),
			};
			this.lastMessage = message;
			this.send("message", message);
		}
	}

	private async tick() {
		for (const [name, promql] of Object.entries(this.anim.query)) {
			const res = await query(promql, this.anim.prometheus.url);
			if (res.data.resultType !== "vector") continue;
			const sample = res.data.result[0]?.value;
			if (!sample) continue;

			this.inputs[name] = Number(sample[1]);
		}

		this.send("state", this.state());
	}

	private messages(): Response {
		let listener: (frame: string) => void;
		const stream = new ReadableStream({
			start: (controller) => {
				listener = (frame) => {
					controller.enqueue(textEncoder.encode(frame));
				};
				listener(this.frame("state", this.state()));
				if (this.lastMessage) listener(this.frame("message", this.lastMessage));
				this.listeners.add(listener);
			},
			cancel: () => {
				this.listeners.delete(listener);
			},
		});
		return new Response(stream, {
			headers: { "content-type": "text/event-stream" },
		});
	}

	start() {
		setInterval(async () => {
			try {
				await this.tick();
			} catch (e) {
				console.error(e);
			}
		}, this.anim.prometheus.interval);

		const app = new Elysia()
			.get("/messages", () => this.messages())
			.get("/conf", () => this.anim)
			.post(
				"/alert",
				({ body }) => {
					this.receive(body);
					return "ok";
				},
				{ body: WebhookSchema },
			)
			.get(
				"/move",
				() =>
					new Response(Bun.file("dist/move.html"), {
						headers: { "content-type": "text/html; charset=utf-8" },
					}),
			)
			.use(
				staticPlugin({
					assets: this.assetsDir,
					prefix: packPrefix,
					decodeURI: true,
				}),
			)
			.use(staticPlugin({ assets: "dist", prefix: "/" }));

		app.listen(this.alert.server.port);
		console.log(`Server started at http://localhost:${this.alert.server.port}`);
	}
}
