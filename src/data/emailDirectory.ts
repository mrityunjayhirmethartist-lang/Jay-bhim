export type EmailDepartmentId =
  | 'artist-support'
  | 'music-distribution'
  | 'copyright-legal'
  | 'business-partnerships'
  | 'finance-payments'
  | 'company-administration';

export type EmailRoutingStatus = 'pending-verification' | 'verified';

export interface DepartmentEmailEntry {
  id: string;
  email: string;
  label: string;
  departmentId: EmailDepartmentId;
  departmentLabel: string;
  purpose: string;
  routingStatus: EmailRoutingStatus;
  outboundStatus: 'untested';
}

export interface EmailDepartmentGroup {
  id: EmailDepartmentId;
  label: string;
  description: string;
  emails: DepartmentEmailEntry[];
}

export const EMAIL_DOMAIN = 'naadferry.online';

export const EMAIL_DEPARTMENTS: EmailDepartmentGroup[] = [
  {
    id: 'artist-support',
    label: 'Artist Support',
    description:
      'Dedicated assistance for independent artists, upload troubleshooting, account access, and release support questions.',
    emails: [
      {
        id: 'support',
        email: 'support@naadferry.online',
        label: 'General Support',
        departmentId: 'artist-support',
        departmentLabel: 'Artist Support',
        purpose: 'Upload problems, release issues, and general technical troubleshooting.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'artists',
        email: 'artists@naadferry.online',
        label: 'Artist Relations',
        departmentId: 'artist-support',
        departmentLabel: 'Artist Support',
        purpose: 'Artist onboarding enquiries, profile review questions, and creator support.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'help',
        email: 'help@naadferry.online',
        label: 'Help Desk',
        departmentId: 'artist-support',
        departmentLabel: 'Artist Support',
        purpose: 'Account access guidance, dashboard navigation help, and general questions.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      }
    ]
  },
  {
    id: 'music-distribution',
    label: 'Music Distribution',
    description:
      'Catalog operations covering submission enquiries, release scheduling, metadata revisions, and delivery status.',
    emails: [
      {
        id: 'distribution',
        email: 'distribution@naadferry.online',
        label: 'Distribution Desk',
        departmentId: 'music-distribution',
        departmentLabel: 'Music Distribution',
        purpose: 'General music distribution enquiries and catalog administration questions.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'releases',
        email: 'releases@naadferry.online',
        label: 'Releases Desk',
        departmentId: 'music-distribution',
        departmentLabel: 'Music Distribution',
        purpose: 'Release review status, scheduling updates, and submission follow-ups.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'metadata',
        email: 'metadata@naadferry.online',
        label: 'Metadata Desk',
        departmentId: 'music-distribution',
        departmentLabel: 'Music Distribution',
        purpose: 'Metadata corrections, track credits, artwork updates, and ISRC/UPC enquiries.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'delivery',
        email: 'delivery@naadferry.online',
        label: 'Delivery Operations',
        departmentId: 'music-distribution',
        departmentLabel: 'Music Distribution',
        purpose: 'Release delivery questions, store availability checks, and takedown enquiries.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      }
    ]
  },
  {
    id: 'copyright-legal',
    label: 'Copyright and Legal',
    description:
      'Points of contact for copyright concerns, DMCA takedown notices, legal enquiries, and personal data privacy requests.',
    emails: [
      {
        id: 'copyright',
        email: 'copyright@naadferry.online',
        label: 'Copyright Desk',
        departmentId: 'copyright-legal',
        departmentLabel: 'Copyright and Legal',
        purpose: 'Copyright complaints, ownership disputes, and intellectual property enquiries.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'dmca',
        email: 'dmca@naadferry.online',
        label: 'DMCA Notices',
        departmentId: 'copyright-legal',
        departmentLabel: 'Copyright and Legal',
        purpose: 'Submitting DMCA takedown notices and counter-notification correspondence.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'legal',
        email: 'legal@naadferry.online',
        label: 'Legal Enquiries',
        departmentId: 'copyright-legal',
        departmentLabel: 'Copyright and Legal',
        purpose: 'Formal legal enquiries, agreements, terms questions, and compliance notices.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'privacy',
        email: 'privacy@naadferry.online',
        label: 'Privacy Requests',
        departmentId: 'copyright-legal',
        departmentLabel: 'Copyright and Legal',
        purpose: 'Privacy policy enquiries, data access, correction, and deletion requests.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      }
    ]
  },
  {
    id: 'business-partnerships',
    label: 'Business and Partnerships',
    description:
      'Commercial enquiries, collaboration proposals, and onboarding requests from independent record labels.',
    emails: [
      {
        id: 'business',
        email: 'business@naadferry.online',
        label: 'Business Enquiries',
        departmentId: 'business-partnerships',
        departmentLabel: 'Business and Partnerships',
        purpose: 'Commercial proposals, strategic enquiries, and general business development.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'partnerships',
        email: 'partnerships@naadferry.online',
        label: 'Partnerships',
        departmentId: 'business-partnerships',
        departmentLabel: 'Business and Partnerships',
        purpose: 'Collaboration opportunities, media requests, and platform partnership discussions.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'labels',
        email: 'labels@naadferry.online',
        label: 'Label Onboarding',
        departmentId: 'business-partnerships',
        departmentLabel: 'Business and Partnerships',
        purpose: 'Independent record label onboarding and multi-artist catalog enquiries.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      }
    ]
  },
  {
    id: 'finance-payments',
    label: 'Finance and Payments',
    description:
      'Billing support, payment confirmations, refund enquiries, and royalty statement questions.',
    emails: [
      {
        id: 'billing',
        email: 'billing@naadferry.online',
        label: 'Billing & Payments',
        departmentId: 'finance-payments',
        departmentLabel: 'Finance and Payments',
        purpose: 'Payment enquiries, invoices, subscription billing, and refund requests.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'payments',
        email: 'payments@naadferry.online',
        label: 'Payment Support',
        departmentId: 'finance-payments',
        departmentLabel: 'Finance and Payments',
        purpose: 'Checkout assistance, transaction references, and payment status follow-ups.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'royalties',
        email: 'royalties@naadferry.online',
        label: 'Royalties Desk',
        departmentId: 'finance-payments',
        departmentLabel: 'Finance and Payments',
        purpose: 'Royalty statement enquiries, payout status, and settlement questions.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      }
    ]
  },
  {
    id: 'company-administration',
    label: 'Company Administration',
    description:
      'General company information, public enquiries, administrative coordination, and security issue reporting.',
    emails: [
      {
        id: 'info',
        email: 'info@naadferry.online',
        label: 'General Information',
        departmentId: 'company-administration',
        departmentLabel: 'Company Administration',
        purpose: 'General information about Naadferry Music Distribution and its services.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'contact',
        email: 'contact@naadferry.online',
        label: 'Contact Desk',
        departmentId: 'company-administration',
        departmentLabel: 'Company Administration',
        purpose: 'Primary contact address for general enquiries, feedback, and visitor messages.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'admin',
        email: 'admin@naadferry.online',
        label: 'Administration',
        departmentId: 'company-administration',
        departmentLabel: 'Company Administration',
        purpose: 'Administrative coordination and formal operational correspondence.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      },
      {
        id: 'security',
        email: 'security@naadferry.online',
        label: 'Security Reports',
        departmentId: 'company-administration',
        departmentLabel: 'Company Administration',
        purpose: 'Reporting suspected security vulnerabilities or unauthorized account activity.',
        routingStatus: 'pending-verification',
        outboundStatus: 'untested'
      }
    ]
  }
];

export const ALL_DEPARTMENT_EMAILS: DepartmentEmailEntry[] = EMAIL_DEPARTMENTS.flatMap(
  (group) => group.emails
);

export const EMAIL_BY_ID: Record<string, DepartmentEmailEntry> = ALL_DEPARTMENT_EMAILS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, DepartmentEmailEntry>
);

export const FOOTER_CONTACT_LINKS = [
  {
    label: 'General Enquiries',
    email: 'contact@naadferry.online'
  },
  {
    label: 'Artist Support',
    email: 'support@naadferry.online'
  },
  {
    label: 'Business Partnerships',
    email: 'partnerships@naadferry.online'
  },
  {
    label: 'Copyright & Legal',
    email: 'legal@naadferry.online'
  }
] as const;

export const ARTIST_DASHBOARD_CONTACTS = [
  {
    topic: 'Upload & Release Problems',
    email: 'support@naadferry.online',
    note: 'Audio uploads, submission errors, and technical help.'
  },
  {
    topic: 'Release Delivery Questions',
    email: 'delivery@naadferry.online',
    note: 'Store delivery timelines, status checks, and takedowns.'
  },
  {
    topic: 'Metadata Corrections',
    email: 'metadata@naadferry.online',
    note: 'Track titles, artist credits, artwork, and ISRC/UPC fixes.'
  },
  {
    topic: 'Royalties',
    email: 'royalties@naadferry.online',
    note: 'Statements, cleared balances, and payout schedules.'
  },
  {
    topic: 'Payments',
    email: 'billing@naadferry.online',
    note: 'Invoices, subscription charges, and billing enquiries.'
  },
  {
    topic: 'Copyright Complaints',
    email: 'copyright@naadferry.online',
    note: 'Ownership disputes and copyright claims.'
  }
] as const;

export const LEGAL_CONTACTS = [
  {
    label: 'Legal Enquiries',
    email: 'legal@naadferry.online',
    description: 'Terms, agreements, compliance, and formal legal enquiries.'
  },
  {
    label: 'Copyright Matters',
    email: 'copyright@naadferry.online',
    description: 'Copyright questions, ownership concerns, and infringement reports.'
  },
  {
    label: 'DMCA Notices',
    email: 'dmca@naadferry.online',
    description: 'DMCA takedown requests and counter-notification notices.'
  },
  {
    label: 'Privacy Requests',
    email: 'privacy@naadferry.online',
    description: 'Data access, correction, deletion, and privacy policy enquiries.'
  }
] as const;
