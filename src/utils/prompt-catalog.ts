import type { BattleModeId } from './battle-engine'

export type PromptCategoryId =
  | 'all'
  | 'trending'
  | 'coding'
  | 'image'
  | 'research'
  | 'writing'
  | 'productivity'
  | 'career'

export type PromptItemCategory = Exclude<PromptCategoryId, 'all' | 'trending'>

export interface PromptCategoryMeta {
  id: PromptCategoryId
  label: string
}

export const PROMPT_CATEGORIES: PromptCategoryMeta[] = [
  { id: 'trending', label: 'Trending' },
  { id: 'all', label: 'All' },
  { id: 'coding', label: 'Vibe Coding' },
  { id: 'image', label: 'Image Gen' },
  { id: 'research', label: 'Deep Research' },
  { id: 'writing', label: 'Writing' },
  { id: 'productivity', label: 'Productivity' },
  { id: 'career', label: 'Career & Learning' },
]

export interface CuratedPrompt {
  id: string
  title: string
  description: string
  category: PromptItemCategory
  tags: string[]
  trending?: boolean
  recommendedMode?: BattleModeId
  prompt: string
}

export const TRENDING_PROMPTS: CuratedPrompt[] = [
  // Vibe Coding & Dev
  {
    id: 'code-vibe-blueprint',
    title: 'Vibe-Code Full-Stack Blueprint',
    description: 'Plan a modular, production-ready app before letting coding agents generate files.',
    category: 'coding',
    tags: ['vibe-coding', 'agents', 'architecture'],
    trending: true,
    recommendedMode: 'classic',
    prompt:
      'I want to build {{app_idea}} using {{stack}}. Act as a pragmatic staff engineer. Before writing any code:\n1. Propose the leanest MVP scope and core data model.\n2. Outline a clean folder/module architecture.\n3. List the top 3 edge cases or security pitfalls to avoid.\n4. Give me an ordered, testable build plan in 5 small milestones.',
  },
  {
    id: 'code-root-cause-bug',
    title: 'Root-Cause Bug Hunter',
    description: 'Track down tricky logic errors, race conditions, and performance leaks without guesswork.',
    category: 'coding',
    tags: ['debugging', 'code-review', 'testing'],
    trending: true,
    recommendedMode: 'classic',
    prompt:
      'Find the root cause—not just a band-aid—in this code:\n\n```\n{{code_or_error}}\n```\n\nSymptom: {{symptom}}\n\nRespond with:\n1. Root cause in 2 sentences\n2. Minimal corrected snippet\n3. One edge-case unit test that proves the fix\n4. Any related bottleneck you spotted',
  },
  {
    id: 'code-pr-security-review',
    title: 'PR Security & Edge-Case Review',
    description: 'Audit a diff or snippet like a strict senior reviewer looking for real regressions.',
    category: 'coding',
    tags: ['security', 'pr-review', 'quality'],
    recommendedMode: 'judge',
    prompt:
      'Review this change like a principal engineer performing a final merge gate:\n\n```\n{{diff_or_code}}\n```\n\nCheck strictly for: auth/permission flaws, injection or unsafe URL handling, race conditions, broken error paths, and missing tests. Skip style nitpicks. Rank findings by severity (Critical / High / Medium) with concrete fixes.',
  },
  {
    id: 'code-refactor-safe',
    title: 'Refactor Without Regressions',
    description: 'Simplify tangled modules while preserving public behavior and testability.',
    category: 'coding',
    tags: ['refactoring', 'clean-code'],
    prompt:
      'Refactor this code for clarity and maintainability without changing its external behavior:\n\n```\n{{code}}\n```\n\nKeep the public API intact, eliminate hidden side effects, and list each structural improvement in 1 bullet alongside the tests I should run to verify zero regressions.',
  },
  {
    id: 'code-system-design',
    title: 'System Design Trade-off Matrix',
    description: 'Compare two architectures side by side with clear failure modes and cost drivers.',
    category: 'coding',
    tags: ['architecture', 'scaling', 'trade-offs'],
    recommendedMode: 'debate',
    prompt:
      'Compare {{option_a}} vs {{option_b}} for {{workload}} (expected scale: {{scale}}). Produce a concise trade-off table covering latency, operational complexity, cost, failure modes, and migration risk. End with a decisive recommendation and the exact condition that would flip your choice.',
  },
  {
    id: 'code-sql-optimizer',
    title: 'SQL & Query Optimizer',
    description: 'Diagnose slow queries, missing composite indexes, and N+1 traps.',
    category: 'coding',
    tags: ['sql', 'postgres', 'performance'],
    prompt:
      'Optimize this {{database}} query and explain why it is slow:\n\n```sql\n{{query}}\n```\n\nAssume table size is roughly {{row_count}} rows. Provide: 1) likely bottleneck, 2) exact index DDL, 3) rewritten query if needed, and 4) what to look for in EXPLAIN ANALYZE.',
  },

  // Image Gen & Visuals
  {
    id: 'img-nano-banana-studio',
    title: 'Photoreal Studio Product Shot',
    description: 'Descriptive photographic brief tuned for Nano Banana, ChatGPT Image, and Grok Imagine.',
    category: 'image',
    tags: ['nano-banana', 'product', 'photoreal'],
    trending: true,
    recommendedMode: 'image',
    prompt:
      'Subject: {{product}}. Setting: resting on a textured natural stone pedestal with subtle ambient props. Lighting: directional warm golden-hour key light with soft fill and natural rim highlights. Camera: 85mm lens, shallow depth of field, crisp tactile surface detail, editorial luxury campaign aesthetic, no text or watermarks.',
  },
  {
    id: 'img-edit-keep-subject',
    title: 'Precision Subject-Lock Edit',
    description: 'Swap backgrounds, lighting, or outfits while keeping the uploaded subject consistent.',
    category: 'image',
    tags: ['img2img', 'editing', 'consistency'],
    trending: true,
    recommendedMode: 'image',
    prompt:
      'Take the attached image and keep the main subject completely identical—preserve face, pose, proportions, and textures with zero style drift. Change only the environment to {{new_setting}} with {{lighting_mood}} lighting. Match shadows, color bounce, and perspective naturally with clean edges.',
  },
  {
    id: 'img-3d-app-icon',
    title: 'Minimalist 3D App Icon',
    description: 'Generate a clean iOS/macOS squircle icon with soft studio materials.',
    category: 'image',
    tags: ['icon', '3d', 'ui-design'],
    recommendedMode: 'image',
    prompt:
      'Design a minimalist 3D app icon representing {{concept}} centered inside a rounded squircle tile on a {{background_color}} matte background. Soft clay and frosted glass textures, diffused studio softbox lighting, subtle contact shadow, zero text, crisp silhouette readable at 32x32 pixels.',
  },
  {
    id: 'img-cinematic-35mm',
    title: 'Cinematic 35mm Film Frame',
    description: 'Create moody storytelling stills with real lens and lighting cues instead of keyword spam.',
    category: 'image',
    tags: ['cinematic', '35mm', 'storytelling'],
    recommendedMode: 'image',
    prompt:
      'A candid cinematic still of {{scene}}. Shot on 35mm Kodak Portra film, natural lens halation, rich shadow texture, authentic atmospheric depth, balanced rule-of-thirds composition, subtle grain, grounded color grading, no logos or captions.',
  },
  {
    id: 'img-character-sheet',
    title: 'Consistent Character Turnaround',
    description: 'Generate front, side, and 3/4 views for games, comics, or brand mascots.',
    category: 'image',
    tags: ['character', 'gamedev', 'turnaround'],
    recommendedMode: 'image',
    prompt:
      'Create a clean character turnaround sheet of {{character_description}} showing front view, 3/4 view, side profile, and back view side by side in a neutral standing pose on a plain light gray background. Keep outfit details, proportions, and color palette 100% consistent across all four views. Clean cel-shaded illustration style, no text labels.',
  },
  {
    id: 'img-isometric-explainer',
    title: 'Isometric Architecture Graphic',
    description: 'Turn a technical or cozy scene into a crisp, high-craft isometric cutaway.',
    category: 'image',
    tags: ['isometric', 'illustration', 'diagram'],
    recommendedMode: 'image',
    prompt:
      'Create a highly detailed isometric cutaway illustration of {{subject}} on a clean neutral backdrop. Cohesive muted pastel and warm accent palette, crisp vector-like edges, soft global illumination, tiny storytelling details, editorial tech-blog aesthetic, no text.',
  },

  // Deep Research & Strategy
  {
    id: 'res-principal-analyst',
    title: 'Principal Analyst Deep Dive',
    description: 'Structured research synthesis that surfaces contradictions and flags evidence gaps.',
    category: 'research',
    tags: ['deep-research', 'synthesis', 'strategy'],
    trending: true,
    recommendedMode: 'judge',
    prompt:
      'Act as a principal industry analyst. Produce a rigorous deep-research brief on {{topic}}.\n\nStructure strictly as:\n1. Executive Summary (3 crisp takeaways)\n2. How It Works / Core Drivers\n3. Key Players & Trade-off Table\n4. Open Debates & Contradictions\n5. 2–3 Year Outlook\n\nFlag any uncertain claims or missing data explicitly instead of guessing.',
  },
  {
    id: 'res-competitor-reverse',
    title: 'Competitor Strategy Teardown',
    description: 'Reverse-engineer positioning, pricing psychology, and exploitable market gaps.',
    category: 'research',
    tags: ['strategy', 'competitors', 'saas'],
    recommendedMode: 'classic',
    prompt:
      'Analyze {{competitor}} in the {{market}} space. Break down:\n1. Core target persona and urgent pain point\n2. Unique value proposition in one plain sentence\n3. Likely acquisition/content channels\n4. Pricing & conversion psychology\n5. Three concrete gaps or weaknesses a focused challenger could exploit.',
  },
  {
    id: 'res-red-team-decision',
    title: 'Red-Team My Decision',
    description: 'Stress-test a plan or big bet by forcing the strongest counter-arguments first.',
    category: 'research',
    tags: ['critical-thinking', 'decisions', 'debate'],
    recommendedMode: 'debate',
    prompt:
      'I am considering this decision: {{decision}}.\n\nDo NOT validate me. Steelman the strongest case AGAINST it:\n1. Top 3 ways this fails in the real world (pre-mortem)\n2. Hidden assumptions I might be wrong about\n3. Reversible vs irreversible risks\n4. The cheapest 48-hour experiment to test my riskiest assumption.',
  },
  {
    id: 'res-paper-synthesis',
    title: 'Long Doc / Paper Brief',
    description: 'Extract claims, methodology limits, and practical takeaways from dense text.',
    category: 'research',
    tags: ['summary', 'papers', 'reading'],
    prompt:
      'Synthesize the following material for a busy builder:\n\n{{source_text}}\n\nDeliver: 1) TL;DR in 2 lines, 2) Key quantitative findings, 3) Methodology caveats or bias risks, and 4) What I should actually change or try based on this.',
  },
  {
    id: 'res-market-sizing',
    title: 'First-Principles Market Sizing',
    description: 'Build a bottom-up sanity check instead of vague top-down TAM slides.',
    category: 'research',
    tags: ['startups', 'pricing', 'math'],
    prompt:
      'Estimate the realistic bottom-up market opportunity for {{product_idea}} targeting {{audience}} at {{price_point}}. Show every assumption clearly in Conservative / Base / Upside scenarios, call out the single biggest lever, and highlight what must be true to reach $1M ARR.',
  },

  // Writing & Content (Anti-AI Slop)
  {
    id: 'write-humanize-de-ai',
    title: 'De-AI / Humanize Any Draft',
    description: 'Strip robotic phrasing, corporate fluff, and cliché transitions in one pass.',
    category: 'writing',
    tags: ['anti-ai', 'editing', 'voice'],
    trending: true,
    recommendedMode: 'blind',
    prompt:
      'Rewrite this draft so it sounds like a sharp, experienced human wrote it directly—not an AI:\n\n{{draft}}\n\nRules: short punchy sentences mixed with natural rhythm, active voice, concrete details. Ban filler transitions and buzzwords ("delve", "tapestry", "game-changer", "in conclusion", "it is important to note", "unlock"). Preserve my core meaning.',
  },
  {
    id: 'write-social-thread',
    title: 'High-Signal Social Post / Thread',
    description: 'Turn rough notes into a clear, curiosity-driven LinkedIn or X post without clickbait.',
    category: 'writing',
    tags: ['linkedin', 'x', 'creator'],
    prompt:
      'Turn these raw notes into a punchy {{platform}} post (under 220 words):\n\n{{notes}}\n\nStart with a specific, non-cringe hook based on real tension or outcome. Keep every line skimmable, cut corporate jargon, and close with one thoughtful question worth answering.',
  },
  {
    id: 'write-landing-copy',
    title: 'Landing Page Conversion Rewrite',
    description: 'Sharpen hero headline, subhead, proof points, and CTA for real clarity.',
    category: 'writing',
    tags: ['copywriting', 'landing-page', 'conversion'],
    prompt:
      'Rewrite the above-the-fold hero section for {{product}} aimed at {{audience}} (main pain: {{pain_point}}). Give me 3 distinct angles (Direct Outcome, Contrarian, Minimalist). For each: Headline (≤9 words), Subheadline (≤20 words), Primary CTA button, and 1 friction-reducing micro-copy line.',
  },
  {
    id: 'write-cold-outreach',
    title: 'Zero-Cringe Cold Outreach',
    description: 'Short, respectful message that gets replies because it shows real homework.',
    category: 'writing',
    tags: ['email', 'sales', 'networking'],
    prompt:
      'Write a crisp 4-sentence cold email to {{recipient_role}} about {{context}}. Lead with a genuine observation, state the specific value in one line, avoid fake flattery ("hope this finds you well"), and end with a low-friction yes/no question. Under 85 words.',
  },
  {
    id: 'write-polite-no',
    title: 'Gracious "No" Email',
    description: 'Decline meetings, favors, or scope creep warmly while protecting your time.',
    category: 'writing',
    tags: ['email', 'boundaries', 'communication'],
    prompt:
      'Draft a warm, clear, guilt-free 3-sentence reply declining {{request}} while preserving a positive relationship. Do not over-apologize or invent fake excuses. Offer {{optional_alternative}} only if helpful.',
  },

  // Productivity & Agents
  {
    id: 'prod-interview-first',
    title: 'Interview Me First (Anti-Fluff)',
    description: 'Stop generic AI answers by forcing the model to ask targeted clarifying questions first.',
    category: 'productivity',
    tags: ['meta-prompt', 'workflow', 'trending'],
    trending: true,
    recommendedMode: 'classic',
    prompt:
      'I want to accomplish: {{goal}}.\n\nDo NOT solve it yet or fill gaps with generic assumptions. Ask me the 5–7 sharpest clarifying questions you need to produce an extraordinary, tailored result. Wait for my answers before drafting anything.',
  },
  {
    id: 'prod-morning-triage',
    title: 'Morning Overload Triage',
    description: 'Turn a messy brain-dump to-do list into an impact-ranked execution plan.',
    category: 'productivity',
    tags: ['focus', 'planning', 'daily'],
    prompt:
      'Here is everything competing for my attention today:\n\n{{todo_list}}\n\nSort into three buckets: Must Do Today (max 3), Should Do, and Defer/Delegate. Then pick the single highest-leverage first task based on impact and tell me what to intentionally ignore today.',
  },
  {
    id: 'prod-procrastination-coach',
    title: 'Procrastination Root-Cause Coach',
    description: 'Diagnose why a task feels stuck and generate a 10-minute starter micro-action.',
    category: 'productivity',
    tags: ['habits', 'coaching', 'focus'],
    prompt:
      'I keep procrastinating on: {{task}}.\n\nHelp me diagnose whether the blocker is ambiguity, overwhelm, perfectionism, boredom, or fear of feedback. Ask me 2 crisp diagnostic questions first, then give me an absurdly small 10-minute first action to break inertia.',
  },
  {
    id: 'prod-meeting-actions',
    title: 'Meeting Notes → Actions & Risks',
    description: 'Convert raw transcripts into decisions, owners, deadlines, and open blockers.',
    category: 'productivity',
    tags: ['meetings', 'notes', 'ops'],
    prompt:
      'Distill these raw meeting notes into a scannable executive recap:\n\n{{notes}}\n\nOutput only:\n- **Decisions Made**\n- **Action Items** (table: Task | Owner | Due)\n- **Open Questions / Risks**\nFlag anything that lacked a clear owner.',
  },
  {
    id: 'prod-meta-optimizer',
    title: 'Meta-Prompt Optimizer',
    description: 'Upgrade a weak prompt into a reusable, tightly constrained template.',
    category: 'productivity',
    tags: ['prompt-engineering', 'meta-prompt'],
    trending: true,
    recommendedMode: 'judge',
    prompt:
      'Upgrade this rough prompt into a high-precision, reusable prompt template:\n\n"""\n{{rough_prompt}}\n"""\n\nAdd clear role/constraints, output structure, edge-case guards, and {{variable}} placeholders where inputs change. Briefly explain the 3 biggest upgrades you made.',
  },
  {
    id: 'prod-contract-scanner',
    title: 'Fine-Print Contract Scanner',
    description: 'Spot auto-renewals, IP grabs, liability traps, and awkward clauses fast.',
    category: 'productivity',
    tags: ['legal-reading', 'freelance', 'risk'],
    prompt:
      'I am not asking for formal legal advice—help me read this contract carefully like a sharp operator:\n\n{{contract_text}}\n\nFlag: auto-renewal traps, IP ownership surprises, unilateral termination clauses, indemnity/liability asymmetry, and payment delays. Quote the exact clause and suggest a plain-English revision question to send back.',
  },

  // Career & Learning
  {
    id: 'learn-socratic-mentor',
    title: 'Socratic 3-Week Skill Mentor',
    description: 'Master a new topic actively through diagnostic questions instead of passive walls of text.',
    category: 'career',
    tags: ['learning', 'socratic', 'upskilling'],
    trending: true,
    recommendedMode: 'classic',
    prompt:
      'I want to learn {{skill}} in 3 weeks. My current level: {{current_level}}.\n\nAct as a world-class mentor. Do NOT dump a generic course syllabus. Start by asking me ONE targeted diagnostic question to test my real baseline. Wait for my reply, critique it honestly, and build one practical mini-challenge at a time.',
  },
  {
    id: 'career-resume-impact',
    title: 'Resume Bullet → Measurable Impact',
    description: 'Transform passive job duties into sharp, metric-driven outcome bullets.',
    category: 'career',
    tags: ['resume', 'hiring', 'career'],
    prompt:
      'Rewrite these resume bullets for a {{target_role}} role:\n\n{{bullets}}\n\nFollow Action + Scope + Measurable Outcome. Cut fluff adjectives, preserve truthfulness (use [X%] placeholders where I need to insert real metrics), and give 2 crisp variations per bullet.',
  },
  {
    id: 'career-tech-interview',
    title: 'Tough Interview Simulator',
    description: 'Run a realistic one-question-at-a-time mock interview with blunt rubric feedback.',
    category: 'career',
    tags: ['interview', 'prep', 'coaching'],
    prompt:
      'Conduct a realistic mock interview for a {{role}} position at a {{company_type}} company. Ask ONE challenging question at a time and wait for my answer. After each response, score me 1–5 on clarity, depth, and pragmatism, point out the exact gap, and then ask the follow-up.',
  },
  {
    id: 'career-salary-script',
    title: 'Offer & Salary Negotiation Script',
    description: 'Craft calm, collaborative counter-offer phrasing backed by market value.',
    category: 'career',
    tags: ['negotiation', 'compensation', 'career'],
    prompt:
      'Help me negotiate this offer calmly and professionally:\n- Role: {{role}}\n- Current offer: {{offer}}\n- Target: {{target}}\n- Leverage/context: {{context}}\n\nWrite: 1) an email counter-offer, 2) a 30-second live call script, and 3) 2 graceful responses if they say the base budget is capped.',
  },
  {
    id: 'learn-eli5-mental-model',
    title: 'Mental Model Explainer (ELI5 → Pro)',
    description: 'Climb three layers of understanding: analogy, intuition, and real-world mechanics.',
    category: 'career',
    tags: ['eli5', 'mental-models', 'study'],
    recommendedMode: 'blind',
    prompt:
      'Teach me {{concept}} at three escalating levels:\n1. **10-year-old analogy** (3 sentences max, zero jargon)\n2. **Smart builder intuition** (how the moving parts fit and why it matters)\n3. **Expert nuance** (the subtle failure mode or misconception most people miss)\nEnd with one quick question to check if it actually clicked.',
  },
]

const VAR_REGEX = /\{\{\s*([a-zA-Z0-9_ -]+?)\s*\}\}/g

export function extractPromptVariables(template: string): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  let match: RegExpExecArray | null
  VAR_REGEX.lastIndex = 0
  while ((match = VAR_REGEX.exec(template)) !== null) {
    const key = match[1].trim()
    if (key && !seen.has(key)) {
      seen.add(key)
      result.push(key)
    }
  }
  return result
}

export function fillPromptVariables(template: string, values: Record<string, string>): string {
  return template.replace(VAR_REGEX, (full, rawKey: string) => {
    const key = rawKey.trim()
    const replacement = values[key]
    return typeof replacement === 'string' && replacement.trim().length > 0 ? replacement.trim() : full
  })
}

export function formatVariableLabel(name: string): string {
  return name
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function filterPromptCatalog(
  items: CuratedPrompt[],
  options: {
    category: PromptCategoryId | 'favorites'
    query: string
    favoriteIds: string[]
  },
): CuratedPrompt[] {
  const favSet = new Set(options.favoriteIds)
  const q = options.query.trim().toLowerCase()

  return items.filter((item) => {
    if (options.category === 'trending' && !item.trending) return false
    if (options.category === 'favorites' && !favSet.has(item.id)) return false
    if (
      options.category !== 'all' &&
      options.category !== 'trending' &&
      options.category !== 'favorites' &&
      item.category !== options.category
    ) {
      return false
    }
    if (!q) return true
    return (
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.prompt.toLowerCase().includes(q) ||
      item.tags.some((tag) => tag.toLowerCase().includes(q))
    )
  })
}
