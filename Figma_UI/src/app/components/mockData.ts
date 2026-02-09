// Mock data for the dashboard

export interface Evidence {
  id: string;
  created_at: string;
  subreddit: string;
  snippet: string;
  full_text: string;
  permalink: string;
  sentiment: 'positive' | 'negative' | 'neutral' | 'mixed';
  aspect_tags: string[];
  user_type: string;
  usage_status: string;
  credibility_score: number;
  manipulation_risk: 'low' | 'medium' | 'high';
}

export const mockEvidence: Evidence[] = [
  {
    id: '1',
    created_at: '2026-02-05T14:32:00Z',
    subreddit: 'r/analytics',
    snippet: 'We switched from Mixpanel to Amplitude last quarter and the cohort analysis is night and day better...',
    full_text: 'We switched from Mixpanel to Amplitude last quarter and the cohort analysis is night and day better. The UI takes some getting used to but once you understand the taxonomy system, it\'s incredibly powerful. Our product team can now answer questions that would have taken days in Mixpanel.',
    permalink: 'https://reddit.com/r/analytics/comments/abc123',
    sentiment: 'positive',
    aspect_tags: ['features', 'UX'],
    user_type: 'current_customer',
    usage_status: 'using_now',
    credibility_score: 0.89,
    manipulation_risk: 'low',
  },
  {
    id: '2',
    created_at: '2026-02-04T09:15:00Z',
    subreddit: 'r/SaaS',
    snippet: 'Amplitude pricing is completely opaque. They wouldn\'t even give us a ballpark until we did a full demo...',
    full_text: 'Amplitude pricing is completely opaque. They wouldn\'t even give us a ballpark until we did a full demo and onboarding call. For a small team, this feels like a massive time sink when we just want to know if we can afford it. Ended up going with PostHog because they have transparent pricing.',
    permalink: 'https://reddit.com/r/SaaS/comments/def456',
    sentiment: 'negative',
    aspect_tags: ['pricing'],
    user_type: 'evaluating',
    usage_status: 'considering',
    credibility_score: 0.92,
    manipulation_risk: 'low',
  },
  {
    id: '3',
    created_at: '2026-02-03T16:45:00Z',
    subreddit: 'r/ProductManagement',
    snippet: 'The reporting in Amplitude is solid but the learning curve for new PMs is steep...',
    full_text: 'The reporting in Amplitude is solid but the learning curve for new PMs is steep. We had to invest in training sessions and create internal documentation. That said, once people get it, they love it. The data governance features are excellent for keeping things organized.',
    permalink: 'https://reddit.com/r/ProductManagement/comments/ghi789',
    sentiment: 'mixed',
    aspect_tags: ['reporting', 'onboarding'],
    user_type: 'current_customer',
    usage_status: 'using_now',
    credibility_score: 0.87,
    manipulation_risk: 'low',
  },
  {
    id: '4',
    created_at: '2026-02-02T11:20:00Z',
    subreddit: 'r/startups',
    snippet: 'Amplitude support has been fantastic. They helped us debug a complex tracking issue in under 24 hours...',
    full_text: 'Amplitude support has been fantastic. They helped us debug a complex tracking issue in under 24 hours. Their CSM is responsive and actually understands the product deeply. Worth the premium pricing for us.',
    permalink: 'https://reddit.com/r/startups/comments/jkl012',
    sentiment: 'positive',
    aspect_tags: ['support'],
    user_type: 'current_customer',
    usage_status: 'using_now',
    credibility_score: 0.91,
    manipulation_risk: 'low',
  },
  {
    id: '5',
    created_at: '2026-02-01T13:55:00Z',
    subreddit: 'r/webdev',
    snippet: 'Integration with our data warehouse was painful. Took 3 weeks to get everything working properly...',
    full_text: 'Integration with our data warehouse was painful. Took 3 weeks to get everything working properly. The documentation was outdated and we had to work with their support team to troubleshoot. Once it works it\'s great, but the setup was frustrating.',
    permalink: 'https://reddit.com/r/webdev/comments/mno345',
    sentiment: 'negative',
    aspect_tags: ['integrations', 'support'],
    user_type: 'current_customer',
    usage_status: 'using_now',
    credibility_score: 0.85,
    manipulation_risk: 'low',
  },
  {
    id: '6',
    created_at: '2026-01-31T10:30:00Z',
    subreddit: 'r/analytics',
    snippet: 'The performance has been rock solid for us. Processing millions of events daily without issues...',
    full_text: 'The performance has been rock solid for us. Processing millions of events daily without issues. The query speed is impressive even on complex funnels with multiple breakdowns.',
    permalink: 'https://reddit.com/r/analytics/comments/pqr678',
    sentiment: 'positive',
    aspect_tags: ['performance', 'reliability'],
    user_type: 'current_customer',
    usage_status: 'using_now',
    credibility_score: 0.88,
    manipulation_risk: 'low',
  },
  {
    id: '7',
    created_at: '2026-01-30T15:40:00Z',
    subreddit: 'r/SaaS',
    snippet: 'Security features are enterprise-grade. SAML SSO, SOC2, GDPR compliant...',
    full_text: 'Security features are enterprise-grade. SAML SSO, SOC2, GDPR compliant. This was a key factor for us in choosing Amplitude over competitors. The audit logs are detailed and helpful for compliance.',
    permalink: 'https://reddit.com/r/SaaS/comments/stu901',
    sentiment: 'positive',
    aspect_tags: ['security'],
    user_type: 'current_customer',
    usage_status: 'using_now',
    credibility_score: 0.93,
    manipulation_risk: 'low',
  },
  {
    id: '8',
    created_at: '2026-01-29T08:25:00Z',
    subreddit: 'r/ProductManagement',
    snippet: 'Chart builder UI is confusing. Why do I need to click "Group By" in three different places?...',
    full_text: 'Chart builder UI is confusing. Why do I need to click "Group By" in three different places? Coming from Mixpanel this feels overly complex. I\'m sure there\'s a reason but the UX could be more intuitive.',
    permalink: 'https://reddit.com/r/ProductManagement/comments/vwx234',
    sentiment: 'negative',
    aspect_tags: ['UX'],
    user_type: 'current_customer',
    usage_status: 'using_now',
    credibility_score: 0.84,
    manipulation_risk: 'low',
  },
  {
    id: '9',
    created_at: '2026-01-28T12:10:00Z',
    subreddit: 'r/startups',
    snippet: 'Best analytics platform hands down! 🚀 Amazing features and the team is super helpful!...',
    full_text: 'Best analytics platform hands down! 🚀 Amazing features and the team is super helpful! Everyone should switch to Amplitude immediately! DM me for a special discount code! 💯',
    permalink: 'https://reddit.com/r/startups/comments/yza567',
    sentiment: 'positive',
    aspect_tags: ['other'],
    user_type: 'unknown',
    usage_status: 'unclear',
    credibility_score: 0.23,
    manipulation_risk: 'high',
  },
  {
    id: '10',
    created_at: '2026-01-27T14:50:00Z',
    subreddit: 'r/analytics',
    snippet: 'We evaluate analytics tools quarterly. Amplitude consistently delivers value but pricing creeps up...',
    full_text: 'We evaluate analytics tools quarterly. Amplitude consistently delivers value but pricing creeps up each renewal. We\'ve negotiated but it\'s always a battle. The ROI is there but I wish pricing was more predictable.',
    permalink: 'https://reddit.com/r/analytics/comments/bcd890',
    sentiment: 'mixed',
    aspect_tags: ['pricing'],
    user_type: 'current_customer',
    usage_status: 'using_now',
    credibility_score: 0.90,
    manipulation_risk: 'low',
  },
];

export const mockSummary = {
  lenient: `Amplitude users report strong cohort analysis and data governance capabilities, with enterprise-grade security features that meet compliance requirements. Common pain points include pricing transparency during evaluation, steep onboarding curve for new team members, and occasional UI complexity in the chart builder. Support quality receives consistent praise, with rapid response times and knowledgeable CSMs. Integration setup can be challenging but performs reliably post-configuration.`,
  strict: `High-credibility users highlight Amplitude's powerful cohort analysis and robust data governance as key strengths. Pricing opacity during sales process creates friction for smaller teams evaluating the platform. Onboarding requires significant investment in training and documentation. Technical integrations with data warehouses require extended setup time and support engagement. Performance and security capabilities meet enterprise standards with reliable event processing at scale.`,
};

export const aspectInsights = {
  pricing: {
    sentiment: 'negative',
    actionability: 'high',
    insights: [
      'Pricing transparency is a major friction point during evaluation',
      'Small teams report significant time investment required before receiving quotes',
      'Annual price increases during renewal require negotiation',
      'ROI is positive but pricing predictability is a concern',
    ],
    evidence: [
      {
        quote: 'They wouldn\'t even give us a ballpark until we did a full demo and onboarding call',
        id: '2',
      },
      {
        quote: 'Pricing creeps up each renewal. We\'ve negotiated but it\'s always a battle',
        id: '10',
      },
    ],
  },
  features: {
    sentiment: 'positive',
    actionability: 'low',
    insights: [
      'Cohort analysis capabilities significantly outperform competitors',
      'Taxonomy system is powerful once mastered',
      'Enables complex analysis that was previously time-prohibitive',
      'Data governance features keep organizations well-structured',
    ],
    evidence: [
      {
        quote: 'The cohort analysis is night and day better... incredibly powerful',
        id: '1',
      },
      {
        quote: 'The data governance features are excellent for keeping things organized',
        id: '3',
      },
    ],
  },
  support: {
    sentiment: 'positive',
    actionability: 'low',
    insights: [
      'Response times consistently under 24 hours for complex issues',
      'CSMs demonstrate deep product knowledge',
      'Support team effective at troubleshooting integration issues',
      'Premium pricing justified by support quality',
    ],
    evidence: [
      {
        quote: 'They helped us debug a complex tracking issue in under 24 hours',
        id: '4',
      },
      {
        quote: 'Their CSM is responsive and actually understands the product deeply',
        id: '4',
      },
    ],
  },
  UX: {
    sentiment: 'mixed',
    actionability: 'medium',
    insights: [
      'Learning curve exists but payoff is significant',
      'Chart builder has unnecessary complexity in workflow',
      'Users coming from Mixpanel find interface less intuitive',
      'Power users appreciate capabilities once accustomed',
    ],
    evidence: [
      {
        quote: 'The UI takes some getting used to but once you understand the taxonomy system...',
        id: '1',
      },
      {
        quote: 'Why do I need to click "Group By" in three different places?',
        id: '8',
      },
    ],
  },
};
