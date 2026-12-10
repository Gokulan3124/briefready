import type { DecisionKey, Priority } from './types';

export interface PatternEntry {
  key: string;
  label: string;
  pattern: RegExp;
  decisionKey?: DecisionKey;
}

export interface VagueEntry {
  key: string;
  label: string;
  pattern: RegExp;
  reason: string;
  decisionKey: DecisionKey;
  priority: Priority;
}

export interface DecisionDefinition {
  key: DecisionKey;
  label: string;
  priority: Priority;
  missingReason: string;
  missingQuestion: string;
}

export const DELIVERABLE_DICTIONARY: PatternEntry[] = [
  { key: 'landing_page', label: 'Landing page', pattern: /\blanding\s+pages?\b/gi, decisionKey: 'pages_scope' },
  { key: 'web_app', label: 'Web app', pattern: /\b(?:web\s*app(?:lication)?s?)\b/gi, decisionKey: 'pages_scope' },
  { key: 'mobile_app', label: 'Mobile app', pattern: /\b(?:mobile\s+apps?|ios\s+apps?|android\s+apps?)\b/gi, decisionKey: 'pages_scope' },
  { key: 'online_store', label: 'Online store', pattern: /\b(?:online\s+stores?|e-?commerce(?:\s+(?:site|store|website|platform))?|web\s+shop)\b/gi, decisionKey: 'pages_scope' },
  { key: 'website', label: 'Website', pattern: /\b(?:websites?|web\s+sites?|sites?)\b/gi, decisionKey: 'pages_scope' },
  { key: 'dashboard', label: 'Dashboard', pattern: /\bdashboards?\b/gi, decisionKey: 'pages_scope' },
  { key: 'portal', label: 'Portal', pattern: /\b(?:client|customer|member|user)?\s*portals?\b/gi, decisionKey: 'pages_scope' },
  { key: 'blog', label: 'Blog', pattern: /\bblogs?\b/gi, decisionKey: 'pages_scope' },
  { key: 'portfolio', label: 'Portfolio', pattern: /\bportfolios?\b/gi, decisionKey: 'pages_scope' },
  { key: 'logo', label: 'Logo', pattern: /\blogos?\b/gi, decisionKey: 'design_branding' },
  { key: 'api', label: 'API', pattern: /\bAPIs?\b/g, decisionKey: 'technology_hosting' },
  { key: 'video', label: 'Video', pattern: /\b(?:promo\s+|explainer\s+)?videos?\b/gi, decisionKey: 'pages_scope' },
  { key: 'poster', label: 'Poster', pattern: /\bposters?\b/gi, decisionKey: 'pages_scope' },
  { key: 'report', label: 'Report', pattern: /\breports?\b/gi, decisionKey: 'pages_scope' },
];

export const FEATURE_DICTIONARY: PatternEntry[] = [
  { key: 'login', label: 'Login / Authentication', pattern: /\b(?:log\s*in|sign\s*in|sign\s*up|authentication|auth|user\s+accounts?|member\s+accounts?|accounts?)\b/gi, decisionKey: 'key_features' },
  { key: 'payments', label: 'Payments / Checkout', pattern: /\b(?:payments?|checkout|stripe|razorpay|paypal|upi|billing|subscriptions?|online\s+pay)\b/gi, decisionKey: 'key_features' },
  { key: 'booking', label: 'Booking / Scheduling', pattern: /\b(?:bookings?|appointments?|scheduling|reservations?|calendar\s+booking)\b/gi, decisionKey: 'key_features' },
  { key: 'search', label: 'Search', pattern: /\b(?:search(?:\s+bar|\s+filter|\s+functionality)?|filtering)\b/gi, decisionKey: 'key_features' },
  { key: 'admin_panel', label: 'Admin panel', pattern: /\b(?:admin\s+panel|admin\s+dashboard|back\s*office|admin\s+area)\b/gi, decisionKey: 'key_features' },
  { key: 'contact_form', label: 'Contact form', pattern: /\b(?:contact\s+forms?|enquir(?:y|ies)\s+forms?|inquir(?:y|ies)\s+forms?|lead\s+forms?|forms?)\b/gi, decisionKey: 'key_features' },
  { key: 'chat', label: 'Chat / Messaging', pattern: /\b(?:live\s+chat|chatbots?|messaging|whatsapp\s+chat|chat\s+widget)\b/gi, decisionKey: 'key_features' },
  { key: 'newsletter', label: 'Newsletter', pattern: /\b(?:newsletters?|email\s+sign\s*up|mailing\s+lists?|email\s+subscriptions?)\b/gi, decisionKey: 'key_features' },
  { key: 'cms', label: 'CMS', pattern: /\b(?:CMS|content\s+management(?:\s+system)?)\b/gi, decisionKey: 'key_features' },
  { key: 'multilingual', label: 'Multilingual support', pattern: /\b(?:multilingual|multi-language|multiple\s+languages|localization|translation)\b/gi, decisionKey: 'key_features' },
  { key: 'seo', label: 'SEO', pattern: /\b(?:SEO|search\s+engine\s+optimi[sz]ation)\b/gi, decisionKey: 'key_features' },
  { key: 'analytics', label: 'Analytics', pattern: /\b(?:analytics|google\s+analytics|GA4|conversion\s+tracking|visitor\s+tracking)\b/gi, decisionKey: 'key_features' },
  { key: 'notifications', label: 'Notifications', pattern: /\b(?:notifications?|push\s+alerts?|email\s+alerts?|sms\s+alerts?|reminders?)\b/gi, decisionKey: 'key_features' },
];

export const TECH_PLATFORM_DICTIONARY: PatternEntry[] = [
  { key: 'wordpress', label: 'WordPress', pattern: /\bWordPress\b/gi, decisionKey: 'technology_hosting' },
  { key: 'react', label: 'React', pattern: /\bReact(?:\s+Native)?\b/gi, decisionKey: 'technology_hosting' },
  { key: 'nextjs', label: 'Next.js', pattern: /\bNext\.?js\b/gi, decisionKey: 'technology_hosting' },
  { key: 'shopify', label: 'Shopify', pattern: /\bShopify\b/gi, decisionKey: 'technology_hosting' },
  { key: 'woocommerce', label: 'WooCommerce', pattern: /\bWooCommerce\b/gi, decisionKey: 'technology_hosting' },
  { key: 'webflow', label: 'Webflow', pattern: /\bWebflow\b/gi, decisionKey: 'technology_hosting' },
  { key: 'wix', label: 'Wix', pattern: /\bWix\b/gi, decisionKey: 'technology_hosting' },
  { key: 'squarespace', label: 'Squarespace', pattern: /\bSquarespace\b/gi, decisionKey: 'technology_hosting' },
  { key: 'tailwind', label: 'Tailwind CSS', pattern: /\bTailwind(?:\s+CSS)?\b/gi, decisionKey: 'technology_hosting' },
  { key: 'vue', label: 'Vue.js', pattern: /\bVue(?:\.?js)?\b/gi, decisionKey: 'technology_hosting' },
  { key: 'angular', label: 'Angular', pattern: /\bAngular\b/gi, decisionKey: 'technology_hosting' },
  { key: 'node', label: 'Node.js', pattern: /\bNode\.?js\b/gi, decisionKey: 'technology_hosting' },
  { key: 'python', label: 'Python / Django', pattern: /\b(?:Python|Django|FastAPI|Flask)\b/gi, decisionKey: 'technology_hosting' },
  { key: 'firebase', label: 'Firebase', pattern: /\bFirebase\b/gi, decisionKey: 'technology_hosting' },
  { key: 'supabase', label: 'Supabase', pattern: /\bSupabase\b/gi, decisionKey: 'technology_hosting' },
  { key: 'vercel', label: 'Vercel', pattern: /\bVercel\b/gi, decisionKey: 'technology_hosting' },
  { key: 'netlify', label: 'Netlify', pattern: /\bNetlify\b/gi, decisionKey: 'technology_hosting' },
  { key: 'aws', label: 'AWS', pattern: /\bAWS\b/g, decisionKey: 'technology_hosting' },
  { key: 'flutter', label: 'Flutter', pattern: /\bFlutter\b/gi, decisionKey: 'technology_hosting' },
  { key: 'figma', label: 'Figma', pattern: /\bFigma\b/gi, decisionKey: 'design_branding' },
];

export const VAGUE_TERMS_DICTIONARY: VagueEntry[] = [
  {
    key: 'modern',
    label: 'modern',
    pattern: /\bmodern\b/gi,
    reason: 'Design style term ("modern") is subjective — needs visual references, palette, or layout examples.',
    decisionKey: 'design_branding',
    priority: 'P3',
  },
  {
    key: 'simple',
    label: 'simple',
    pattern: /\bsimple\b/gi,
    reason: '"Simple" is ambiguous — could mean minimal visual styling or reduced feature scope.',
    decisionKey: 'design_branding',
    priority: 'P3',
  },
  {
    key: 'clean',
    label: 'clean',
    pattern: /\bclean\b/gi,
    reason: '"Clean" is a subjective design adjective without concrete layout or typography direction.',
    decisionKey: 'design_branding',
    priority: 'P3',
  },
  {
    key: 'nice',
    label: 'nice',
    pattern: /\bnice(?:-looking)?\b/gi,
    reason: '"Nice" gives no actionable design or functional criteria.',
    decisionKey: 'design_branding',
    priority: 'P3',
  },
  {
    key: 'professional',
    label: 'professional',
    pattern: /\bprofessional\b/gi,
    reason: '"Professional" varies by industry and brand voice — needs reference sites or brand tone.',
    decisionKey: 'design_branding',
    priority: 'P3',
  },
  {
    key: 'user_friendly',
    label: 'user-friendly',
    pattern: /\buser[\s-]friendly\b/gi,
    reason: '"User-friendly" does not specify concrete UX flows, accessibility needs, or key tasks.',
    decisionKey: 'key_features',
    priority: 'P1',
  },
  {
    key: 'attractive',
    label: 'attractive',
    pattern: /\battractive\b/gi,
    reason: '"Attractive" is subjective — needs brand colours, imagery, or style references.',
    decisionKey: 'design_branding',
    priority: 'P3',
  },
  {
    key: 'minimal',
    label: 'minimal',
    pattern: /\bminimal(?:ist)?\b/gi,
    reason: '"Minimal" does not define exact page count, content density, or visual style.',
    decisionKey: 'design_branding',
    priority: 'P3',
  },
  {
    key: 'premium',
    label: 'premium',
    pattern: /\bpremium\b/gi,
    reason: '"Premium" implies higher polish/animations or custom visuals without specifying expectations.',
    decisionKey: 'design_branding',
    priority: 'P3',
  },
  {
    key: 'sleek',
    label: 'sleek',
    pattern: /\bsleek\b/gi,
    reason: '"Sleek" is subjective and needs visual examples.',
    decisionKey: 'design_branding',
    priority: 'P3',
  },
  {
    key: 'fast',
    label: 'fast',
    pattern: /\bfast\b/gi,
    reason: '"Fast" is ambiguous — unclear if it means delivery timeline or page load performance.',
    decisionKey: 'deadline',
    priority: 'P2',
  },
  {
    key: 'some',
    label: 'some',
    pattern: /\bsome\s+(?:pages|features|sections|changes|updates|things|stuff)\b/gi,
    reason: '"Some" leaves exact scope and quantity undefined.',
    decisionKey: 'pages_scope',
    priority: 'P1',
  },
  {
    key: 'a_few',
    label: 'a few',
    pattern: /\ba\s+few(?:\s+(?:pages|features|sections|screens|items))?\b/gi,
    reason: '"A few" does not specify an exact count of pages or items.',
    decisionKey: 'pages_scope',
    priority: 'P1',
  },
  {
    key: 'several',
    label: 'several',
    pattern: /\bseveral(?:\s+(?:pages|features|sections|screens))?\b/gi,
    reason: '"Several" is unquantified and leaves scope open-ended.',
    decisionKey: 'pages_scope',
    priority: 'P1',
  },
  {
    key: 'etc',
    label: 'etc.',
    pattern: /\betc\.?(?=\s|$|[.,!?])/gi,
    reason: '"etc." implies unstated requirements that could cause scope creep.',
    decisionKey: 'pages_scope',
    priority: 'P1',
  },
  {
    key: 'similar_to',
    label: 'similar to / like',
    pattern: /\b(?:similar\s+to|inspired\s+by|something\s+like)\s+[A-Za-z0-9.&'-]+(?:\s+[A-Za-z0-9.&'-]+){0,2}/gi,
    reason: 'Reference comparison does not clarify which specific layouts or features to adopt vs skip.',
    decisionKey: 'design_branding',
    priority: 'P3',
  },
  {
    key: 'seamless',
    label: 'seamless / intuitive',
    pattern: /\b(?:seamless|intuitive|eye-catching|engaging|high[\s-]quality|scalable|robust)\b/gi,
    reason: 'Buzzword lacks measurable acceptance criteria.',
    decisionKey: 'definition_of_done',
    priority: 'P1',
  },
];

export const URGENCY_DATE_PATTERN =
  /\b(?:ASAP|as\s+soon\s+as\s+possible|quickly|soon|urgently|urgent|right\s+away|at\s+the\s+earliest|immediately)\b/gi;

export const RELATIVE_DATE_PATTERN =
  /\b(?:next\s+(?:week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|this\s+(?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:by\s+)?(?:the\s+)?end\s+of\s+(?:the\s+|this\s+)?(?:week|month|year)|mid[-\s](?:week|month)|early\s+next\s+(?:week|month)|Q[1-4](?:\s+\d{4})?)\b/gi;

export const EXPLICIT_DATE_PATTERN =
  /\b(?:(?:by|before|on|until|due|launch(?:\s+on)?)\s+)?(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s*,?\s*\d{4})?|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})\b/gi;

export const EXPLICIT_DURATION_PATTERN =
  /\b(?:(?:in|within|over|takes?|about)\s+)?(?:\d+|one|two|three|four|five|six|eight|ten|twelve)(?:\s*[-–to]+\s*(?:\d+|two|three|four|six|eight))?\s+(?:business\s+)?(?:days?|weeks?|months?)\b/gi;

export const BUDGET_PATTERN =
  /(?:(?:₹|Rs\.?|INR|USD|\$|€|£)\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:k|K|m|M|lakhs?|crores?|thousand))?(?:\s*[-–to]+\s*(?:₹|Rs\.?|INR|USD|\$|€|£)?\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:k|K|m|M|lakhs?|crores?|thousand))?)?|\b\d[\d,]*(?:\.\d+)?\s*(?:k|K|lakhs?|crores?)?\s*(?:INR|USD|Rs\.?|rupees|dollars|euros|pounds)\b)/g;

export const VAGUE_BUDGET_PATTERN =
  /\b(?:tight\s+budget|low\s+budget|small\s+budget|limited\s+budget|budget\s+is\s+(?:tight|flexible|open|tbd)|affordable\s+price|reasonable\s+budget)\b/gi;

export const DECISION_DEFINITIONS: DecisionDefinition[] = [
  {
    key: 'pages_scope',
    label: 'Pages & scope',
    priority: 'P1',
    missingReason: 'No page count, screen list, or detailed scope breakdown was mentioned.',
    missingQuestion: 'Which exact pages or screens do you need included in the initial scope?',
  },
  {
    key: 'key_features',
    label: 'Key features',
    priority: 'P1',
    missingReason: 'No specific interactive features or functional requirements were stated.',
    missingQuestion: 'What key features or user actions (e.g., forms, booking, search, payments, or admin tools) are needed?',
  },
  {
    key: 'definition_of_done',
    label: 'Definition of done',
    priority: 'P1',
    missingReason: 'No launch, handover, or acceptance criteria were specified.',
    missingQuestion: 'What does "done" look like for launch (e.g., live deployment on your domain, source files, mobile responsiveness)?',
  },
  {
    key: 'deadline',
    label: 'Deadline / Timeline',
    priority: 'P2',
    missingReason: 'No target launch date or concrete timeframe was provided.',
    missingQuestion: 'What is your target launch date or preferred timeframe in weeks?',
  },
  {
    key: 'content_provider',
    label: 'Who provides content',
    priority: 'P2',
    missingReason: 'Not stated who will write the copy and supply images, logo, or media assets.',
    missingQuestion: 'Who will provide the text copy, images, and branding assets — will you supply them or should we create them?',
  },
  {
    key: 'budget',
    label: 'Budget',
    priority: 'P2',
    missingReason: 'No budget range or spending limit was mentioned.',
    missingQuestion: 'Do you have an allocated budget or target price range for this project?',
  },
  {
    key: 'purpose_goal',
    label: 'Purpose / Goal',
    priority: 'P2',
    missingReason: 'The core business goal or problem this project should solve was not stated.',
    missingQuestion: 'What is the primary goal of this project (e.g., generating enquiries, selling online, showcasing work)?',
  },
  {
    key: 'target_audience',
    label: 'Target audience',
    priority: 'P2',
    missingReason: 'No target users or customer audience were described.',
    missingQuestion: 'Who is the primary target audience or user group for this project?',
  },
  {
    key: 'design_branding',
    label: 'Design & branding',
    priority: 'P3',
    missingReason: 'No visual style, brand guidelines, colours, or reference sites were provided.',
    missingQuestion: 'Do you have existing brand guidelines/colours, or 2–3 reference sites whose style you like?',
  },
  {
    key: 'technology_hosting',
    label: 'Technology & hosting',
    priority: 'P3',
    missingReason: 'No platform, tech stack, domain, or hosting ownership details were given.',
    missingQuestion: 'Do you have a preferred platform/tech stack, and do you already have a domain and hosting set up?',
  },
  {
    key: 'revisions',
    label: 'Number of revisions',
    priority: 'P3',
    missingReason: 'No review or revision policy was mentioned.',
    missingQuestion: 'How many rounds of feedback and revisions would you like included before launch?',
  },
];
