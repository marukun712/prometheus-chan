import { EaseExprSchema } from "@kokoro/rig";
import { z } from "zod";

const ValueSchema = z.union([z.number(), z.string()]);
const LabelsSchema = z.record(z.string(), z.string());

export const ClipSchema = z.object({
	pose: z.union([
		z.string(),
		z.object({ lerp: z.tuple([z.string(), z.string()]), t: ValueSchema }),
	]),
	duration: ValueSchema,
	ease: EaseExprSchema.optional(),
});
export type Clip = z.infer<typeof ClipSchema>;

export const MoveSchema = z.object({
	loop: z.boolean().default(false),
	group: z.record(z.string(), z.array(ClipSchema)),
});
export type Move = z.infer<typeof MoveSchema>;

export const AnimSchema = z.object({
	prometheus: z.object({
		url: z.string(),
		interval: z.number(),
	}),
	query: z.record(z.string(), z.string()),
	psd: z.string(),
	face: z.array(z.string()),
	group: z.record(z.string(), z.array(z.string())),
	idle: z.object({
		face: z.string(),
		move: z.string(),
	}),
	move: z.record(z.string(), MoveSchema),
});
export type Anim = z.infer<typeof AnimSchema>;

const AlertStatusSchema = z.enum(["firing", "resolved"]);

export const AlertConfSchema = z.object({
	server: z.object({
		port: z.number(),
	}),
	alert: z.record(
		z.string(),
		z.object({
			face: z.string().optional(),
			move: z.string().optional(),
			firing: z.string(),
			resolved: z.string(),
		}),
	),
});
export type AlertConf = z.infer<typeof AlertConfSchema>;

export const WebhookSchema = z.object({
	version: z.string(),
	groupKey: z.string(),
	truncatedAlerts: z.number(),
	status: AlertStatusSchema,
	receiver: z.string(),
	groupLabels: LabelsSchema,
	commonLabels: LabelsSchema,
	commonAnnotations: LabelsSchema,
	externalURL: z.string(),
	alerts: z.array(
		z.object({
			status: AlertStatusSchema,
			labels: z.object({ alertname: z.string() }).catchall(z.string()),
			annotations: LabelsSchema,
			startsAt: z.string(),
			endsAt: z.string(),
			generatorURL: z.string(),
			fingerprint: z.string(),
		}),
	),
});
export type Webhook = z.infer<typeof WebhookSchema>;

export const MessageSchema = z.object({
	alert: z.string(),
	status: AlertStatusSchema,
	text: z.string(),
	voice: z.string().optional(),
	time: z.number(),
});
export type Message = z.infer<typeof MessageSchema>;

export const StateSchema = z.object({
	inputs: z.record(z.string(), z.number()),
	face: z.string(),
	move: z.string(),
});
export type State = z.infer<typeof StateSchema>;
export type Inputs = State["inputs"];

const SamplePairSchema = z.tuple([z.number(), z.string()]);

const HistogramSchema = z.object({
	count: z.string(),
	sum: z.string(),
	buckets: z
		.array(
			z.tuple([
				z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
				z.string(),
				z.string(),
				z.string(),
			]),
		)
		.optional(),
});

const HistogramPairSchema = z.tuple([z.number(), HistogramSchema]);

export const QueryDataSchema = z.discriminatedUnion("resultType", [
	z.object({
		resultType: z.literal("vector"),
		result: z.array(
			z.object({
				metric: LabelsSchema,
				value: SamplePairSchema.optional(),
				histogram: HistogramPairSchema.optional(),
			}),
		),
	}),
	z.object({
		resultType: z.literal("matrix"),
		result: z.array(
			z.object({
				metric: LabelsSchema,
				values: z.array(SamplePairSchema).optional(),
				histograms: z.array(HistogramPairSchema).optional(),
			}),
		),
	}),
	z.object({
		resultType: z.literal("scalar"),
		result: SamplePairSchema,
	}),
	z.object({
		resultType: z.literal("string"),
		result: SamplePairSchema,
	}),
]);
export type QueryData = z.infer<typeof QueryDataSchema>;

const Annotations = {
	warnings: z.array(z.string()).optional(),
	infos: z.array(z.string()).optional(),
};

export const QueryResponseSchema = z.discriminatedUnion("status", [
	z.object({
		status: z.literal("success"),
		data: QueryDataSchema,
		...Annotations,
	}),
	z.object({
		status: z.literal("error"),
		errorType: z.string(),
		error: z.string(),
		...Annotations,
	}),
]);
export type QueryResponse = z.infer<typeof QueryResponseSchema>;
export type QuerySuccess = Extract<QueryResponse, { status: "success" }>;
