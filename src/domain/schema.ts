import { z } from 'zod';

const hazard = z.enum([
  'STATUS_THREAT',
  'SHADOW_SUPERIOR',
  'LEAD_BAIT_SWITCH',
  'LITERAL_COMPLIANCE_TRAP',
  'BACKCHANNEL_AMBUSH',
]);

const unit = z.number().min(0).max(1);

export const workHistorySchema = z
  .array(
    z.object({
      role_id: z.string().min(1),
      company_name: z.string().optional(),
      company_scale: z.enum(['STARTUP_SEED', 'MIDMARKET', 'ENTERPRISE']),
      tech_first_culture: z.boolean(),
      employment_type: z.enum(['FTE', 'CONTRACTOR']),
      stated_role: z.string().min(1),
      actual_hierarchy_depth: z.number().int().min(0).optional(),
      triggers_encountered: z.array(hazard),
      compliments_received: z.array(z.string()).optional(),
      criticisms_received: z.array(z.string()).optional(),
      exit_outcome: z.enum(['VOLUNTARY_EXIT', 'MANAGED_OUT', 'PIP_TERMINATION', 'MUTUAL_SEPARATION']),
    }),
  )
  .min(1, 'At least one work-history record is required.');

export const jobsSchema = z
  .array(
    z.object({
      jd_id: z.string().min(1),
      title: z.string().min(1),
      company_name: z.string().optional(),
      company_size: z.number().int().positive(),
      is_remote: z.boolean(),
      tech_vs_bureaucracy_ratio: unit,
      soft_skill_keyword_density: unit,
      fake_peer_risk_score: unit,
      lead_bait_switch_flag: z.boolean(),
      raw_text_snippet: z.string().optional(),
      employment_type: z.enum(['FTE', 'CONTRACTOR']).optional(),
    }),
  )
  .min(1, 'At least one job description is required.');

export const ideasSchema = z
  .array(
    z.object({
      idea_id: z.string().min(1),
      concept_name: z.string().min(1),
      target_problem_clarity: unit,
      self_serve_onboarding_fit: unit,
      primary_discovery_channel: z.enum([
        'APP_STORE_SEARCH',
        'WEB_SEO_UTILITY',
        'IDE_PLATFORM_PLUGIN',
        'STANDALONE_WEB_APP',
      ]),
      persuasion_dependency_score: unit,
      revenue_per_user: z.number().positive().max(500).optional(),
      blurb: z.string().optional(),
    }),
  )
  .min(1, 'At least one startup idea is required.');

export type FieldIssue = {
  path: string;
  message: string;
};

export function formatZodError(error: z.ZodError): FieldIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.length ? issue.path.join('.') : 'root',
    message: issue.message,
  }));
}

export function validateJson<T>(
  raw: string,
  schema: z.ZodType<T>,
): { ok: true; data: T } | { ok: false; issues: FieldIssue[] } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    return {
      ok: false,
      issues: [{ path: 'json', message: error instanceof Error ? error.message : 'Invalid JSON.' }],
    };
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    return { ok: false, issues: formatZodError(result.error) };
  }
  return { ok: true, data: result.data };
}

export function hasDuplicateIds(items: Array<{ jd_id?: string; idea_id?: string; role_id?: string }>): string | null {
  const seen = new Set<string>();
  for (const item of items) {
    const id = item.jd_id ?? item.idea_id ?? item.role_id;
    if (!id) continue;
    if (seen.has(id)) return id;
    seen.add(id);
  }
  return null;
}
