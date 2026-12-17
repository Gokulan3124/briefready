export interface SampleRequest {
  id: string;
  label: string;
  shortDesc: string;
  text: string;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: 'minimal',
    label: 'Sample A — Minimal & vague',
    shortDesc: 'One-sentence vague request',
    text: 'Build a modern website quickly.',
  },
  {
    id: 'detailed',
    label: 'Sample B — Detailed brief',
    shortDesc: 'Pages, deadline, budget & responsibilities',
    text: 'We need a 5-page website for our dental clinic to book appointments and generate leads for local patients. Pages needed: Home, About, Services, Pricing, and Contact. Features should include an online booking system, contact form, and Google Analytics. Please build it in WordPress with our existing logo and brand colours. Budget is ₹60,000, launch by 15 Dec 2026. We will provide all text copy and photos; please handle hosting and domain setup. Launch ready means live on our domain, mobile-responsive and tested, with 2 rounds of revisions.',
  },
  {
    id: 'whatsapp',
    label: 'Sample C — Casual WhatsApp message',
    shortDesc: 'Mixed concrete details & ambiguous dates',
    text: "Hey! Need a clean website for my bakery ASAP.\nNothing fancy, just a few pages and maybe WhatsApp chat + contact form.\nBudget is around Rs 25,000. Let's try to get it done by next Friday if possible.\nSimilar to Magnolia Bakery's site!",
  },
  {
    id: 'negation-contradiction',
    label: 'Sample D — Negation & contradiction',
    shortDesc: 'Exclusions ("no login") + conflicting page scope',
    text: "We want a simple one page portfolio website for our design studio. No login needed and don't need payments. Please also add blog and shop pages with a contact form, and deliver in 3 weeks.",
  },
];

export const SAMPLE_CLIENT_REPLY =
  'Budget is ₹50,000, launch by 20 Jan 2027, 8 pages in Webflow, we have a Figma design file, we will provide all photos and copy, and no contact form needed.';
