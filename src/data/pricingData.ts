import { PricingPlan } from '../types';

export const PRICING_PLANS: PricingPlan[] = [
  // One-time products
  {
    id: 'single-track',
    name: 'Single Track',
    type: 'one-time',
    priceINR: 20,
    billingText: 'one-time payment',
    allowance: '1 single-song release (1 track allowed)',
    description: 'Perfect for releasing a single song drop. Covers 1 single-track submission with zero ongoing monthly commitment.',
    features: [
      '1 single-track song distribution (1 Release Allowed)',
      'Free ISRC & UPC barcode generation',
      'Lossless WAV / FLAC audio ingestion',
      'Cover artwork technical verification',
      'Release scheduling (14+ days in advance)',
      'Standard artist royalty reporting',
      'Centralized artist dashboard access',
      'Email support assistance'
    ]
  },
  {
    id: 'ep-album',
    name: 'EP / Album',
    type: 'one-time',
    priceINR: 50,
    billingText: 'one-time payment',
    allowance: '1 EP or full album submission (up to 15 tracks)',
    description: 'Designed for complete concept projects, multi-track EPs, and full-length studio albums without recurring fees.',
    features: [
      'Up to 15 tracks per album included',
      'Sequential track ordering & disc numbering',
      'Custom ISRC assigned for every track',
      'Single album-level UPC barcode included',
      'Full metadata management & writer credits',
      'Explicit content declarations per track',
      'Consolidated album reporting breakdown',
      'Priority metadata verification check'
    ]
  },

  // Monthly subscription plans
  {
    id: 'starter-monthly',
    name: 'Starter Monthly',
    type: 'monthly',
    priceINR: 149,
    billingText: '/month',
    allowance: 'Unlimited music releases (Singles, EPs & Albums)',
    description: 'For steady solo creators releasing unlimited singles, EPs, and albums each month.',
    features: [
      'Unlimited release submissions (Singles, EPs & Albums)',
      '1 primary artist profile management',
      'Free automated ISRC & UPC assignment',
      'Audio & artwork quality validation',
      'Centralized catalog management',
      'Monthly digital royalty statements',
      'Standard support ticketing (24–48h response)'
    ]
  },
  {
    id: 'growth-monthly',
    name: 'Growth Monthly',
    type: 'monthly',
    popular: true,
    badge: 'Most Popular',
    priceINR: 200,
    billingText: '/month',
    allowance: 'Unlimited music releases + Smart Links & Labels',
    description: 'For active artists, frequent collaborators, and emerging boutique labels releasing unlimited music.',
    features: [
      'Unlimited release submissions (Singles, EPs & Albums)',
      'Up to 3 artist profiles managed',
      'Record label profile creation (My Labels)',
      'Smart Links generator with pre-save landing page',
      'Catalog export & track-level breakdown',
      'Direct payout requests (Bank IMPS / UPI)',
      'Priority ticket queue handling'
    ]
  },
  {
    id: 'unlimited-monthly',
    name: 'Unlimited Monthly',
    type: 'monthly',
    priceINR: 300,
    billingText: '/month',
    allowance: 'Unlimited releases (subject to disclosed fair use)',
    description: 'Ideal for prolific beatmakers, multi-genre producers, and active independent record labels.',
    features: [
      'Unlimited release submissions (fair-use policy)',
      'Unlimited managed artist profiles',
      'Multi-label catalog management',
      'Team member workspace invites (Label Manager / Viewer)',
      'Fast-track metadata inspection queue',
      'Automated smart links & custom vanity URLs',
      'Dedicated artist relations desk'
    ]
  },

  // Annual subscription plans
  {
    id: 'starter-annual',
    name: 'Starter Annual',
    type: 'annual',
    priceINR: 1688,
    billingText: '/year',
    allowance: 'Unlimited music releases for 12 months',
    annualCalculation: '₹149 × 12 − ₹100 discount = ₹1,688/year',
    description: 'Save with annual billing. Unlimited singles, EPs, and albums for long-term project planning.',
    features: [
      'Unlimited release submissions for a full 12 months',
      'Includes ₹100 direct annual savings',
      '1 primary artist profile',
      'Uninterrupted catalog preservation',
      'ISRC & UPC barcodes included at no extra fee',
      'Monthly royalty statements & CSV exports',
      'Full year of locked pricing'
    ]
  },
  {
    id: 'growth-annual',
    name: 'Growth Annual',
    type: 'annual',
    popular: true,
    badge: 'Best Value',
    priceINR: 2300,
    billingText: '/year',
    allowance: 'Unlimited music releases for 12 months + Labels',
    annualCalculation: '₹200 × 12 − ₹100 discount = ₹2,300/year',
    description: 'Comprehensive annual coverage for ambitious creators releasing unlimited singles, EPs, and albums.',
    features: [
      'Unlimited release submissions all year (Singles, EPs & Albums)',
      'Includes ₹100 direct annual savings',
      'Up to 3 artist profiles and label records',
      'Smart Links & release landing pages included',
      'Catalog batch metadata management',
      'Priority customer assistance',
      'Consolidated annual financial ledger'
    ]
  },
  {
    id: 'unlimited-annual',
    name: 'Unlimited Annual',
    type: 'annual',
    priceINR: 3500,
    billingText: '/year',
    allowance: 'Unlimited releases for 12 months (fair use)',
    annualCalculation: '₹300 × 12 − ₹100 discount = ₹3,500/year',
    description: 'Maximum publishing freedom for commercial labels and high-volume independent production houses.',
    features: [
      'Unlimited release submissions all year long',
      'Includes ₹100 direct annual savings',
      'Unlimited artist profiles & label entities',
      'Multi-user team management & permissions',
      'Priority technical review queue',
      'Custom pre-save landing pages & tracking links',
      'Dedicated priority artist desk'
    ]
  }
];

export const INTERNATIONAL_PRICING_PLANS: PricingPlan[] = [
  {
    id: 'intl-one-time',
    name: 'One-Time Distribution',
    type: 'one-time',
    priceINR: 0,
    priceUSD: 3.99,
    region: 'INTERNATIONAL',
    currency: 'USD',
    gateway: 'PAYPAL',
    billingText: 'one-time payment',
    allowance: '1 single-song release (1 track allowed)',
    description: 'Standalone single-song international distribution (1 track) with free ISRC & UPC barcodes and zero recurring commitment.',
    taxNote: 'Applicable local taxes may apply at PayPal checkout.',
    renewalNote: 'One-time payment. No automatic renewal.',
    features: [
      '1 single-track song release to major global DSPs (1 Release Allowed)',
      'Free automated ISRC & UPC barcode generation',
      'Lossless WAV / FLAC audio ingestion & validation',
      'Cover artwork technical compliance verification',
      'Release scheduling (14+ days in advance)',
      'Transparent artist royalty reporting',
      'Centralized international artist dashboard',
      'Email support assistance'
    ]
  },
  {
    id: 'intl-basic-monthly',
    name: 'Basic Monthly',
    type: 'monthly',
    priceINR: 0,
    priceUSD: 7.0,
    region: 'INTERNATIONAL',
    currency: 'USD',
    gateway: 'PAYPAL',
    billingText: '/month',
    allowance: 'Unlimited music releases (Singles, EPs & Albums)',
    description: 'Steady monthly international distribution plan with unlimited singles, EPs, and albums.',
    taxNote: 'Applicable local taxes may apply at PayPal checkout.',
    renewalNote: 'Manual renewal required before expiry unless PayPal recurring billing is enabled.',
    features: [
      'Unlimited release submissions (Singles, EPs & Albums)',
      '1 primary artist profile management',
      'Free automated ISRC & UPC assignment',
      'Audio & artwork quality validation',
      'Centralized catalog management',
      'Monthly digital royalty statements',
      'Standard support ticketing (24–48h response)'
    ]
  },
  {
    id: 'intl-premium-monthly',
    name: 'Premium Monthly',
    type: 'monthly',
    popular: true,
    badge: 'Most Popular',
    priceINR: 0,
    priceUSD: 8.99,
    region: 'INTERNATIONAL',
    currency: 'USD',
    gateway: 'PAYPAL',
    billingText: '/month',
    allowance: 'Unlimited releases (fair use)',
    description: 'All available premium distribution features for active international artists, producers, and labels.',
    taxNote: 'Applicable local taxes may apply at PayPal checkout.',
    renewalNote: 'Manual renewal required before expiry unless PayPal recurring billing is enabled.',
    features: [
      'All available premium distribution features included',
      'Unlimited release submissions (fair-use policy)',
      'Unlimited managed artist profiles',
      'Multi-label catalog management',
      'Smart Links & custom pre-save landing pages',
      'Catalog export & track-level royalty breakdown',
      'Team member workspace invites (Label Manager / Viewer)',
      'Fast-track metadata inspection queue',
      'Dedicated priority artist relations desk'
    ]
  },
  {
    id: 'intl-premium-yearly',
    name: 'Premium Yearly',
    type: 'annual',
    badge: 'Best Value',
    priceINR: 0,
    priceUSD: 15.99,
    region: 'INTERNATIONAL',
    currency: 'USD',
    gateway: 'PAYPAL',
    billingText: '/year',
    allowance: 'Unlimited releases for 12 months (fair use)',
    description: 'All available premium distribution features billed once yearly at the special international rate of $15.99/year.',
    taxNote: 'Applicable local taxes may apply at PayPal checkout.',
    renewalNote: 'Billed upfront for 12 months. Manual renewal required before expiry unless PayPal recurring billing is enabled.',
    features: [
      'All available premium distribution features included',
      'Unlimited release submissions all year long (fair use)',
      'Unlimited managed artist profiles & label entities',
      'Smart Links & custom pre-save landing pages',
      'Multi-user team management & workspace permissions',
      'Priority technical & metadata review queue',
      'Consolidated annual royalty reporting & CSV exports',
      'Full 12-month locked rate of $15.99 USD'
    ]
  }
];

export const ALL_PRICING_PLANS: PricingPlan[] = [...PRICING_PLANS, ...INTERNATIONAL_PRICING_PLANS];

export function isIndiaCountry(country?: string | null): boolean {
  const c = String(country || '').trim().toLowerCase();
  return c === 'india' || c === 'in' || c === 'ind' || c === 'bharat' || c === 'republic of india';
}

export function getRegionForCountry(country?: string | null): 'INDIA' | 'INTERNATIONAL' {
  return isIndiaCountry(country) ? 'INDIA' : 'INTERNATIONAL';
}

export function getCurrencyForCountry(country?: string | null): 'INR' | 'USD' {
  return isIndiaCountry(country) ? 'INR' : 'USD';
}

export function getGatewayForCountry(country?: string | null): 'RAZORPAY' | 'PAYPAL' {
  return isIndiaCountry(country) ? 'RAZORPAY' : 'PAYPAL';
}

export function formatCurrencyAmount(amount: number, currency: string = 'INR'): string {
  const cur = String(currency || 'INR').toUpperCase();
  const num = Number(amount || 0);
  if (cur === 'USD') return `$${num.toFixed(2)}`;
  return Number.isInteger(num) ? `₹${num}` : `₹${num.toFixed(2)}`;
}

