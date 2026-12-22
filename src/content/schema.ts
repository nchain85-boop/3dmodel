import { z } from 'zod';

const status = z.enum(['verified', 'to-be-checked']);

export const EXHIBIT_IDS = [
  'nasmyth-steam-hammer',
  'walmsley-tablecloth',
  'osler-crystal-fountain',
  'minton-centrepiece',
  'gueyton-casket',
  'pugin-armoire',
] as const;
export type ExhibitId = (typeof EXHIBIT_IDS)[number];

/** The teacher route, in order. */
export const STOP_IDS = ['overview', ...EXHIBIT_IDS, 'reactions'] as const;
export type StopId = (typeof STOP_IDS)[number];

export const sourceSchema = z.strictObject({
  id: z.string().min(1),
  author: z.string().min(1),
  title: z.string().min(1),
  edition: z.string().nullable(),
  url: z.url(),
  dateChecked: z.iso.date(),
});

const modelSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('placeholder'),
    shape: z.enum(['steam-hammer', 'hanging-cloth', 'crystal-fountain', 'centrepiece', 'casket', 'armoire']),
    /** The name of a finely carved model, made by scripts/models. The drawn shape shows until it has loaded. */
    carved: z.string().regex(/^[\w-]+$/).optional(),
  }),
  // The file goes in public/models. It must stand on y = 0, face +z and be in metres.
  z.strictObject({ kind: z.literal('glb'), file: z.string().regex(/^[\w-]+\.glb$/) }),
]);

export const exhibitSchema = z.strictObject({
  id: z.enum(EXHIBIT_IDS),
  category: z.enum(['machinery', 'textiles', 'glass', 'ceramics', 'metalwork', 'furniture']),
  order: z.int().min(1).max(6),
  year: z.int(),
  accession: z.string().nullable(),
  actualSizeCm: z.strictObject({ width: z.number().nullable(), height: z.number() }).nullable(),
  displayScale: z.number().min(1),
  model: modelSchema,
  /** Points to label on the exhibit, in metres from the middle of its base at actual size. It faces +z. */
  details: z.array(z.strictObject({ id: z.string().min(1), at: z.tuple([z.number(), z.number(), z.number()]) })).min(2).max(3),
  sourceIds: z.array(z.string()).min(1),
});

export const timelineSchema = z.strictObject({
  id: z.string().min(1),
  start: z.int(),
  end: z.int(),
  open: z.boolean(),
  influences: z.array(z.string()),
});

export const REACTION_SECTIONS = ['voices-of-1851', 'later-responses'] as const;
export const THEMES = ['praise-for-industry', 'excessive-ornament', 'machine-versus-craft', 'designers-responsibility'] as const;

export const reactionSchema = z.strictObject({
  id: z.string().min(1),
  section: z.enum(REACTION_SECTIONS),
  theme: z.enum(THEMES),
  type: z.enum(['direct-quote', 'translation', 'modern-teaching-summary']),
  /** Only the original words of a quotation. Summaries and translations live in src/text. */
  text: z.string().min(1).nullable(),
  textLanguage: z.string().nullable(),
  person: z.string().min(1).nullable(),
  date: z.string().min(1).nullable(),
  sourceId: z.string({ error: 'a source is required' }).min(1),
  page: z.string().min(1).nullable(),
  status,
  /** Key into ui.checkNotes. Required while the status is to-be-checked. */
  checkNote: z.string().nullable(),
  translationOf: z.string().optional(),
});

export const BUILDING_PARTS = ['glass', 'ribs', 'girders', 'columns'] as const;
export type BuildingPart = (typeof BUILDING_PARTS)[number];

const factSchema = z.strictObject({ text: z.string().min(1), sourceIds: z.array(z.string()), status });

export const exhibitTextSchema = z.strictObject({
  name: z.string().min(1),
  dateAndPlace: z.string().min(1),
  maker: z.string().min(1),
  keywords: z.array(z.string().min(1)).min(3).max(5).optional(),
  keyIdea: z.string().min(1).optional(),
  expanded: z
    .strictObject({
      materialsAndProcess: factSchema,
      historicalBackground: factSchema,
      socialImpact: factSchema,
      earlierLink: factSchema,
      laterLink: factSchema,
      discussionQuestion: z.string().min(1),
    })
    .nullable(),
  teacherScript: z.string().min(1).optional(),
  /** Words for each labelled point in data/exhibits.json. */
  details: z.record(z.string(), z.string().min(1)),
});

export const timelineTextSchema = z.strictObject({ name: z.string().min(1), note: z.string().min(1) });
export const partTextSchema = factSchema.extend({ name: z.string().min(1), material: z.string().min(1) });

export type Fact = z.infer<typeof factSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Exhibit = z.infer<typeof exhibitSchema>;
export type ExhibitText = z.infer<typeof exhibitTextSchema>;
export type Reaction = z.infer<typeof reactionSchema>;
export type TimelineEntry = z.infer<typeof timelineSchema>;
