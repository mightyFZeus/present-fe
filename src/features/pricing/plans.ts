export const creditsPerLiveMinute = 5;

export const pricingPlans = [
  {
    name: "Free",
    audience: "New presenters",
    price: 0,
    credits: null,
    description: "Try the sample slides or sign in to see your available credits.",
    featured: false,
  },
  {
    name: "Starter",
    audience: "Regular presenters",
    price: 7000,
    credits: 1000,
    pages: 100,
    description: "Practice and present from your own workspace.",
    featured: false,
  },
  {
    name: "Pro",
    audience: "Small teams",
    price: 15000,
    credits: 2400,
    pages: 300,
    description: "Invite up to 2 members to present decks you assign.",
    featured: true,
  },
  {
    name: "Business",
    audience: "Growing teams",
    price: 30000,
    credits: 5200,
    pages: 700,
    description: "Invite up to 5 members to present decks you assign.",
    featured: false,
  },
] as const;
