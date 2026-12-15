// Showreel, process steps, times and contact sentence of the home page, edited
// in Admin → Home. Its titles and texts are in Admin → Page Text → Home.
export interface HomeContent {
  showreelUrl: string;
  showreelThumbnail?: string;
  showreelAutoplay?: boolean; // unset = on
  processSteps: Array<{ number: string; title: string; description: string }>;
  turnaroundRows: Array<{ label: string; time: string }>;
  turnaroundNote: string;
  ctaSubtitle: string;
}

export const DEFAULT_HOME_CONTENT: HomeContent = {
  showreelUrl: '',
  processSteps: [
    { number: '01', title: 'Discovery', description: 'Deep dive into your goals, brand, and audience' },
    { number: '02', title: 'Concept', description: 'Creative direction, styleframes, and motion tests' },
    { number: '03', title: 'Production', description: 'Animation, sound design, and refinement' },
    { number: '04', title: 'Delivery', description: 'Final assets + source files + documentation' },
  ],
  turnaroundRows: [
    { label: 'Short-form video', time: '1-2 weeks' },
    { label: 'Product explainer', time: '2-3 weeks' },
    { label: 'Brand identity', time: '3-4 weeks' },
    { label: 'Full campaign', time: '4-6 weeks' },
  ],
  turnaroundNote: 'Rush options available',
  ctaSubtitle: "Let's discuss your project. We typically reply within 24-48 hours.",
};
