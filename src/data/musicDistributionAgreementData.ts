export interface AgreementSubsection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface AgreementSection {
  number: number;
  id: string;
  title: string;
  subsections: AgreementSubsection[];
}

export interface AgreementMetadata {
  documentTitle: string;
  version: string;
  language: string;
  governingLaw: string;
  lastUpdated: string;
  businessName: string;
  proprietor: string;
  businessType: string;
  businessAddress: string;
  legalEmail: string;
}

export const AGREEMENT_METADATA: AgreementMetadata = {
  documentTitle: 'Naadferry Music Distribution Agreement',
  version: '1.0',
  language: 'English',
  governingLaw: 'India',
  lastUpdated: 'December 24, 2026',
  businessName: 'Naadferry Music Distribution',
  proprietor: 'Sunil Kumar',
  businessType: 'Sole Proprietorship',
  businessAddress: 'E-66, Gali No. 3, Ganesh Nagar, East Delhi, Delhi – 110092, India',
  legalEmail: 'legal@naadferry.online'
};

export const AGREEMENT_KEY_TERMS_SUMMARY: { label: string; value: string }[] = [
  { label: 'Operator & Brand', value: 'Naadferry Music Distribution (Sole Proprietorship — Proprietor: Sunil Kumar)' },
  { label: 'Registered Address', value: 'E-66, Gali No. 3, Ganesh Nagar, East Delhi, Delhi – 110092, India' },
  { label: 'Official Legal Contact', value: 'legal@naadferry.online' },
  { label: 'Distribution Territory', value: 'Worldwide (subject to DSP and legal availability)' },
  { label: 'Distribution Arrangement', value: 'Exclusive digital distribution for covered Releases during the Term' },
  { label: 'Copyright Ownership', value: '100% retained by the Artist / rights holder' },
  { label: 'Revenue Split', value: '90% Artist / 10% Naadferry Distribution Commission (Net Distributable Revenue)' },
  { label: 'Minimum Payout Threshold', value: 'INR 1,000' },
  { label: 'Initial Term & Renewal', value: '24 months initial term; automatic 24-month renewal unless notice given ≥ 7 days prior' },
  { label: 'Liability Cap', value: 'Total Distribution Commission received from the Artist in the preceding 3 months (subject to mandatory exceptions)' }
];

export const AGREEMENT_SECTIONS: AgreementSection[] = [
  {
    number: 1,
    id: 'section-1-introduction',
    title: 'Introduction, Parties and Scope',
    subsections: [
      {
        id: 'section-1-1',
        heading: '1.1 Purpose of Agreement',
        paragraphs: [
          'This Music Distribution Agreement and Terms of Service (the "Agreement") governs the digital music distribution and related administration services provided by Naadferry Music Distribution to any artist, performer, record label, rights holder, or authorized content provider ("Artist", "you", or "your"). It defines the contractual relationship between the Artist and Naadferry and sets out the limited rights and permissions required to deliver, administer, and report on submitted Content.'
        ]
      },
      {
        id: 'section-1-2',
        heading: '1.2 Business Identity and Legal Contact',
        paragraphs: [
          '"Naadferry", "we", "us", and "our" refer to Naadferry Music Distribution, operated as a sole proprietorship by Sunil Kumar, with its principal business address at E-66, Gali No. 3, Ganesh Nagar, East Delhi, Delhi – 110092, India. Official legal correspondence and notices must be directed to legal@naadferry.online.'
        ]
      },
      {
        id: 'section-1-3',
        heading: '1.3 Covered Services and Content',
        paragraphs: [
          'This Agreement applies to your access to and use of Naadferry’s website, artist dashboard, distribution tools, ingestion workflows, reporting systems, and related administration services (collectively, the "Service"). It applies to every sound recording, music video, or other eligible audio-visual work—together with the underlying musical compositions embodied in it—that you submit or authorize Naadferry to distribute ("Recording" or "Recordings").'
        ]
      },
      {
        id: 'section-1-4',
        heading: '1.4 Authority on Behalf of Entities or Collaborators',
        paragraphs: [
          'If an individual reviews, accepts, or uses the Service on behalf of a band, record label, company, partnership, duo, group, or third party, that individual represents and warrants that they hold full legal authority to act for and bind that person or entity. That individual is solely responsible for ensuring that all co-writers, featured performers, producers, and other rights holders have authorized the submission and the rights granted under this Agreement.'
        ]
      },
      {
        id: 'section-1-5',
        heading: '1.5 Public Reference Document vs. Account-Level Acceptance',
        paragraphs: [
          'This webpage presents the public statement of Naadferry’s distribution terms for transparent review and reference. Any binding account-level review, agreement acceptance, or minor guardian signature process is conducted separately inside the authenticated Artist Dashboard. Nothing on this public webpage constitutes a digital signature form or replaces any legal formality required under applicable law.'
        ]
      }
    ]
  },
  {
    number: 2,
    id: 'section-2-definitions',
    title: 'Definitions and Interpretation',
    subsections: [
      {
        id: 'section-2-1',
        heading: '2.1 Defined Terms',
        paragraphs: [
          'In this Agreement, unless the context requires otherwise, the following terms carry the meanings set out below:'
        ],
        bullets: [
          '"DSP" or "Digital Service Provider" means any music streaming service, digital download store, social or user-generated-content platform, audio-visual service, or other authorized digital outlet to which Naadferry or its approved delivery partners transmit Recordings.',
          '"Content" includes Recordings, underlying musical compositions, lyrics, performances, cover artwork, photographs, video assets, Metadata, contributor credits, artist or label names, logos, and all other materials supplied by or on behalf of the Artist.',
          '"Metadata" includes artist and label names, release titles, track titles, songwriter and contributor credits, ISRC/UPC identifiers, genre, language, territory selections, release dates, explicit-content flags, and related delivery data.',
          '"Release" means a single, EP, album, compilation, or other discrete release package submitted through the Service for distribution.',
          '"Net Distributable Revenue" means gross amounts attributable to the exploitation of the Artist’s covered Recordings that are actually received and accounted for by Naadferry from DSPs or authorized partners, less actual, verifiable deductions permitted under this Agreement.',
          '"Distribution Commission" means the ten percent (10%) share of Net Distributable Revenue retained by Naadferry as consideration for operating the distribution Service.',
          '"Takedown" means a formal request or operational instruction to remove or disable access to a Release or Recording across one or more DSPs.'
        ]
      },
      {
        id: 'section-2-2',
        heading: '2.2 Rules of Interpretation',
        paragraphs: [
          'Words importing the singular include the plural and vice versa where the context permits. Section headings are inserted for ease of navigation only and do not limit or alter the interpretation of any clause. References to statutory enactments or regulations include amendments, re-enactments, and replacement legislation in force from time to time.'
        ]
      }
    ]
  },
  {
    number: 3,
    id: 'section-3-service-description',
    title: 'Description of the Service',
    subsections: [
      {
        id: 'section-3-1',
        heading: '3.1 Core Distribution Functions',
        paragraphs: [
          'Naadferry operates a technical distribution and catalog administration platform designed to deliver eligible Recordings and accompanying Metadata to participating DSPs. Depending on platform availability, account approval status, selected distribution plan, territory, and third-party rules, the Service may encompass audio ingestion, Metadata formatting and transmission, identifier facilitation, delivery status updates, monthly royalty reporting, takedown processing, acoustic fingerprinting or content-identification submission, and support.'
        ]
      },
      {
        id: 'section-3-2',
        heading: '3.2 Technical Partners and Subcontractors',
        paragraphs: [
          'Naadferry may engage delivery partners, aggregators, technology vendors, rights-management providers, payment gateways, cloud storage hosts, and technical contractors to perform elements of the Service. Such providers operate under their own technical ingestion standards, quality-control policies, settlement schedules, and operational boundaries.'
        ]
      },
      {
        id: 'section-3-3',
        heading: '3.3 Independent Distributor Role',
        paragraphs: [
          'Naadferry acts strictly as an independent digital distributor and technical service provider. Unless expressly agreed in a separate signed written contract, Naadferry is not the Artist’s record label, music publisher, personal manager, booking agent, legal counsel, accountant, or copyright collection society. The Artist retains full responsibility for underlying creative, licensing, and business decisions.'
        ]
      },
      {
        id: 'section-3-4',
        heading: '3.4 No Guarantee of DSP Acceptance',
        paragraphs: [
          'Naadferry does not guarantee that any DSP will ingest, publish, retain, feature, playlist, recommend, or monetize any submitted Release. Each DSP reserves independent discretion to reject, delay, geo-block, modify, or remove Content under its own platform terms, editorial standards, technical systems, or legal compliance obligations.'
        ]
      }
    ]
  },
  {
    number: 4,
    id: 'section-4-eligible-content',
    title: 'Eligible Content and Submission Formats',
    subsections: [
      {
        id: 'section-4-1',
        heading: '4.1 Technical and Format Standards',
        paragraphs: [
          'All Recordings and visual assets must comply with the audio codecs, bit depths, sample rates, channel layouts, file size thresholds, artwork dimensions, and Metadata formatting standards supported by Naadferry and target DSPs at the time of submission. Technical specifications may evolve as DSP ingestion standards are updated.'
        ]
      },
      {
        id: 'section-4-2',
        heading: '4.2 Technical Transcoding and Formatting',
        paragraphs: [
          'Naadferry may transcode, encode, normalize, reformat, package, or rename submitted files strictly to satisfy DSP delivery specifications and Service functionality. Technical processing performed for delivery does not transfer any ownership or copyright interest in the Recording to Naadferry.'
        ]
      },
      {
        id: 'section-4-3',
        heading: '4.3 Metadata Accuracy',
        paragraphs: [
          'The Artist must supply complete, truthful, and consistent Release information, including primary and featured artist names, contributor credits, track and release titles, language, genre, explicit-content labels, copyright ownership lines, planned release dates, territories, and clearance details where requested.'
        ]
      },
      {
        id: 'section-4-4',
        heading: '4.4 Rejection and Resubmission',
        paragraphs: [
          'Naadferry may reject, pause, or return any submission that is incomplete, technically non-compliant, misleading, unlawful, potentially infringing, or incompatible with DSP content guidelines. Where defects are curable, Naadferry may request corrected Metadata or replacement master files prior to redelivery.'
        ]
      },
      {
        id: 'section-4-5',
        heading: '4.5 Restricted Content Categories',
        paragraphs: [
          'Naadferry may impose category restrictions or additional verification on spoken-word audio, ringtones, audiobooks, ambient sound effects, public-domain works, meditation tracks, multi-artist compilations, or AI-generated audio where DSP acceptance or rights clearance is uncertain. Approval of one Release does not obligate acceptance of future Releases.'
        ]
      }
    ]
  },
  {
    number: 5,
    id: 'section-5-artist-account',
    title: 'Artist Account, Security and Information',
    subsections: [
      {
        id: 'section-5-1',
        heading: '5.1 Accurate Registration Records',
        paragraphs: [
          'The Artist must provide truthful, current, and complete identity, contact, tax, and banking or payout details upon registration and keep those records updated whenever changes occur. The Artist must respond promptly to reasonable verification inquiries from Naadferry.'
        ]
      },
      {
        id: 'section-5-2',
        heading: '5.2 Credential Security',
        paragraphs: [
          'The Artist is responsible for safeguarding login credentials and one-time verification codes and for all activity executed through the Artist’s account, except where unauthorized access results directly from Naadferry’s own breach of applicable security obligations or law. The Artist must notify Naadferry immediately upon suspecting compromised credentials or unauthorized account access.'
        ]
      },
      {
        id: 'section-5-3',
        heading: '5.3 Prohibited Conduct',
        paragraphs: [
          'The Artist must not share account credentials to bypass platform controls, impersonate any third party, falsify rights ownership, interfere with platform infrastructure, or use the Service to transmit unlawful, deceptive, or infringing material.'
        ]
      },
      {
        id: 'section-5-4',
        heading: '5.4 Security and Onboarding Controls',
        paragraphs: [
          'Naadferry enforces account authentication, profile verification, and fraud-prevention controls. Access to distribution submission and payout tools may remain restricted until required verification steps and onboarding approvals are completed.'
        ]
      }
    ]
  },
  {
    number: 6,
    id: 'section-6-artist-approval',
    title: 'Artist Approval and Distribution Eligibility',
    subsections: [
      {
        id: 'section-6-1',
        heading: '6.1 Profile Submission and Review',
        paragraphs: [
          'Before gaining access to distribution tools, an Artist may be required to submit a complete artist or label profile for administrative review. Submitting a profile does not guarantee approval; where express Super Admin approval is required by the platform, restricted distribution features remain locked until approval is granted.'
        ]
      },
      {
        id: 'section-6-2',
        heading: '6.2 Pre-Approval Access Restrictions',
        paragraphs: [
          'Until required onboarding approvals—including any mandatory dashboard agreement acceptance steps—are satisfied, an Artist may be restricted from uploading Recordings, submitting Releases, purchasing plans, or initiating distribution payments. These eligibility gates do not create an obligation to approve any profile or Release.'
        ]
      },
      {
        id: 'section-6-3',
        heading: '6.3 Verification Requests',
        paragraphs: [
          'Naadferry may request supporting documentation to confirm legal identity, signatory authority, master or publishing ownership, tax residency, payout account ownership, or release legitimacy. Access may be declined or suspended if submitted information is materially incomplete, inconsistent, or reasonably suspected to be false.'
        ]
      },
      {
        id: 'section-6-4',
        heading: '6.4 Scope of Platform Approval',
        paragraphs: [
          'Approval of an Artist account or Release represents an operational eligibility determination only; it is neither a legal certification of title nor a waiver of Naadferry’s right to re-review the Release if a third-party claim, DSP notice, or compliance concern later emerges.'
        ]
      }
    ]
  },
  {
    number: 7,
    id: 'section-7-worldwide-territory',
    title: 'Worldwide Territory',
    subsections: [
      {
        id: 'section-7-1',
        heading: '7.1 Global Distribution Scope',
        paragraphs: [
          'The distribution territory under this Agreement is Worldwide, subject to participating DSP availability in each jurisdiction and any legal, regulatory, contractual, or rights-based limitations applicable to specific countries or territories.'
        ]
      },
      {
        id: 'section-7-2',
        heading: '7.2 Territorial Rights Clearance',
        paragraphs: [
          'The Artist must hold valid worldwide distribution rights—or accurately exclude territories where rights are restricted—before submitting a Release. Selecting worldwide delivery does not cure missing territorial clearances or expand an underlying license.'
        ]
      },
      {
        id: 'section-7-3',
        heading: '7.3 Regional DSP Variations',
        paragraphs: [
          'Individual DSPs may not operate in all countries, may enter or exit regional markets, or may enforce country-level catalog rules. Naadferry does not guarantee uninterrupted availability of any Release across every country throughout the Term.'
        ]
      },
      {
        id: 'section-7-4',
        heading: '7.4 Compliance and Sanctions Exclusions',
        paragraphs: [
          'Naadferry reserves the right to restrict or exclude specific territories where required by applicable law, trade or sanctions regulations, licensing constraints, DSP rules, or reasonable compliance judgment.'
        ]
      }
    ]
  },
  {
    number: 8,
    id: 'section-8-exclusive-distribution',
    title: 'Exclusive Distribution Appointment',
    subsections: [
      {
        id: 'section-8-1',
        heading: '8.1 Release-Specific Exclusivity During Term',
        paragraphs: [
          'For each covered Release submitted and accepted under this Agreement, the Artist appoints Naadferry as the exclusive digital distributor for that Release worldwide during the applicable Term. This exclusivity applies strictly to the specific Releases submitted under the Naadferry distribution relationship and does not transfer copyright ownership or encumber other unreleased or separately managed works in the Artist’s catalogue.'
        ]
      },
      {
        id: 'section-8-2',
        heading: '8.2 Prohibition on Duplicate or Competing Delivery',
        paragraphs: [
          'During the active exclusive Term for a covered Release, the Artist must not engage another distributor, aggregator, or third party to deliver the same Release to DSPs or generate duplicate storefront listings. The Artist must disclose any prior distribution, label contract, or competing rights grant that could affect the Release.'
        ]
      },
      {
        id: 'section-8-3',
        heading: '8.3 Transition of Previously Distributed Releases',
        paragraphs: [
          'If a Release was previously distributed through another provider, the Artist must coordinate a clean transition and resolve prior active deliveries before requesting distribution through Naadferry so as to prevent duplicate listings, conflicting Metadata, split play counts, or competing monetization claims.'
        ]
      },
      {
        id: 'section-8-4',
        heading: '8.4 Non-Conflicting Rights Preserved',
        paragraphs: [
          'Exclusivity under this Section does not restrict the Artist from exploiting non-conflicting rights not granted to Naadferry, provided such exploitation does not interfere with Naadferry’s exclusive digital distribution mandate for covered Releases. Underlying ownership remains fully with the Artist, subject solely to the limited license in Section 9.'
        ]
      },
      {
        id: 'section-8-5',
        heading: '8.5 End-of-Term Removal Process',
        paragraphs: [
          'Following termination or non-renewal, both parties must follow the Takedown and transition procedures in Sections 22 and 29. Submission of a takedown request does not mean immediate removal across every DSP; transition timing depends on DSP processing cycles.'
        ]
      }
    ]
  },
  {
    number: 9,
    id: 'section-9-limited-license',
    title: 'Limited Distribution License; Ownership',
    subsections: [
      {
        id: 'section-9-1',
        heading: '9.1 100% Ownership Retained by Artist',
        paragraphs: [
          'The Artist retains all right, title, and copyright ownership in and to the Recordings, underlying musical compositions, lyrics, and other Content. Naadferry acquires zero copyright ownership or equity interest in the Artist’s works by reason of upload, delivery, or use of the Service.'
        ]
      },
      {
        id: 'section-9-2',
        heading: '9.2 Limited Service License',
        paragraphs: [
          'During the Term and for the limited transitional period reasonably necessary to complete pending deliveries, takedowns, royalty reconciliation, accounting, and post-termination administration, the Artist grants Naadferry a limited license to receive, host, store, copy, encode, reformat, transmit, distribute, make available, and technically process the Content solely for the purposes described in this Agreement.'
        ]
      },
      {
        id: 'section-9-3',
        heading: '9.3 Scope of Authorized DSP Exploitation',
        paragraphs: [
          'This limited license includes authority to deliver the Content to participating DSPs and authorize those DSPs and approved delivery partners to make the Content available through their ordinary consumer features, including interactive and non-interactive streaming, permanent digital downloads, audio previews, technical caching, and platform playback.'
        ]
      },
      {
        id: 'section-9-4',
        heading: '9.4 Sub-Authorization Within the Distribution Chain',
        paragraphs: [
          'Naadferry may grant necessary sub-authorizations strictly to its approved aggregators, technical infrastructure providers, hosting partners, rights-management vendors, and DSPs solely to the extent required to fulfill their role in operating the Service.'
        ]
      },
      {
        id: 'section-9-5',
        heading: '9.5 Promotional and Listing Display Rights',
        paragraphs: [
          'The Artist authorizes Naadferry and participating DSPs to display supplied artist names, release and track titles, approved biographies, cover artwork, logos, and credits on store pages, release links, and reasonable service-related promotional materials, provided the Artist holds all rights and consents required for such uses.'
        ]
      },
      {
        id: 'section-9-6',
        heading: '9.6 Strict Scope Boundary',
        paragraphs: [
          'Nothing in this license empowers Naadferry to sell the Artist’s copyrights, assert ownership over master recordings or compositions, or exploit Content outside the distribution and administration purposes expressly permitted in this Agreement without separate written authorization.'
        ]
      }
    ]
  },
  {
    number: 10,
    id: 'section-10-dsp-delivery',
    title: 'DSP Delivery and Store Operations',
    subsections: [
      {
        id: 'section-10-1',
        heading: '10.1 Delivery Efforts and Timelines',
        paragraphs: [
          'Naadferry will use commercially reasonable efforts to transmit accepted Releases to selected or supported DSPs. Delivery is not instantaneous; individual DSPs may require hours, days, or weeks to ingest, review, map, schedule, or publish Content depending on catalog volume, territory, and technical queue conditions.'
        ]
      },
      {
        id: 'section-10-2',
        heading: '10.2 DSP Storefront Discretion',
        paragraphs: [
          'Each DSP exercises independent control over how and whether a Release is published, consumer retail pricing, subscription tiers, audio formats, supported territories, editorial placement, and end-user platform policies.'
        ]
      },
      {
        id: 'section-10-3',
        heading: '10.3 DSP Commercial Models',
        paragraphs: [
          'The Artist acknowledges that DSPs distribute music through varied models including ad-supported and paid subscription streaming, permanent downloads, short-form previews, bundled tiers, social audio features, and editorial features, and authorizes delivery across those ordinary DSP business models.'
        ]
      },
      {
        id: 'section-10-4',
        heading: '10.4 Third-Party DSP Responsibility Limits',
        paragraphs: [
          'Naadferry does not control DSP subscription pricing, internal royalty-pool calculation formulas, editorial playlist curation, user uptime, or platform terms with end listeners, and is not liable for a DSP’s independent acts or omissions except where responsibility cannot be excluded under applicable law or arises from Naadferry’s own breach.'
        ]
      },
      {
        id: 'section-10-5',
        heading: '10.5 DSP Rejection or Removal',
        paragraphs: [
          'A DSP may reject, withhold, geo-restrict, or remove any Release due to policy updates, third-party claims, audio quality defects, duplicate delivery conflicts, suspected artificial streaming, legal notices, or commercial changes at the DSP.'
        ]
      }
    ]
  },
  {
    number: 11,
    id: 'section-11-release-management',
    title: 'Release Management, Artist Names and Metadata Changes',
    subsections: [
      {
        id: 'section-11-1',
        heading: '11.1 Naming and Credit Clearance',
        paragraphs: [
          'The Artist is solely responsible for ensuring that artist names, label names, release titles, track titles, and contributor credits do not infringe trademarks, publicity rights, or DSP naming conventions and accurately reflect underlying contributor agreements.'
        ]
      },
      {
        id: 'section-11-2',
        heading: '11.2 Post-Delivery Metadata Updates',
        paragraphs: [
          'Requested edits to artist names, release or track titles, artwork, release dates, track order, or contributor credits may require formal correction deliveries or DSP re-ingestion. Naadferry cannot guarantee that every DSP will apply an update or retain historical stream counts, playlist placements, URLs, or artist-profile mappings following metadata changes.'
        ]
      },
      {
        id: 'section-11-3',
        heading: '11.3 Individual Track Removals',
        paragraphs: [
          'When removing a single track from a multi-track album or EP, certain DSPs do not support partial package edits and may require a full Release Takedown followed by redelivery of the revised package. Available operational paths will be communicated as supported by DSP workflows.'
        ]
      },
      {
        id: 'section-11-4',
        heading: '11.4 Verification for Sensitive Edits',
        paragraphs: [
          'Naadferry may require supporting documentation or clarification before executing Metadata modifications that alter rights ownership statements, primary artist identity, or royalty routing.'
        ]
      }
    ]
  },
  {
    number: 12,
    id: 'section-12-identifiers',
    title: 'ISRC, UPC and Other Identifiers',
    subsections: [
      {
        id: 'section-12-1',
        heading: '12.1 Assignment and Facilitation',
        paragraphs: [
          'Where supported by the Service and the Artist’s selected plan, Naadferry may generate, assign, or transmit ISRCs, UPCs, and related catalog identifiers needed for DSP ingestion, subject to applicable registry rules.'
        ]
      },
      {
        id: 'section-12-2',
        heading: '12.2 Accurate Identifier Usage',
        paragraphs: [
          'The Artist must not submit duplicate, invalid, recycled, borrowed, or deceptive identifiers. Where the Artist supplies existing ISRCs or UPCs, the Artist represents that they hold lawful authority to use those codes for the submitted Recording or Release.'
        ]
      },
      {
        id: 'section-12-3',
        heading: '12.3 No Ownership Created by Identifiers',
        paragraphs: [
          'Catalog identifiers serve administrative tracking and delivery purposes only. Assigning or transmitting an ISRC or UPC does not establish or transfer copyright, trademark, or master ownership.'
        ]
      },
      {
        id: 'section-12-4',
        heading: '12.4 Identifier Corrections',
        paragraphs: [
          'Naadferry may correct or request modification of identifier records where delivery errors, duplicate assignments, or rights conflicts are detected, subject to DSP and registry procedures.'
        ]
      }
    ]
  },
  {
    number: 13,
    id: 'section-13-content-id',
    title: 'Content ID and Acoustic Fingerprinting',
    subsections: [
      {
        id: 'section-13-1',
        heading: '13.1 Eligibility Assessment',
        paragraphs: [
          'Eligible Releases may be evaluated for YouTube Content ID, acoustic audio fingerprinting, and comparable rights-identification systems within Naadferry’s workflow. Evaluation does not guarantee acceptance or enrollment by any third-party identification platform.'
        ]
      },
      {
        id: 'section-13-2',
        heading: '13.2 Reference File Authorization',
        paragraphs: [
          'The Artist authorizes Naadferry and its authorized rights-management partners to generate and submit reference audio files, acoustic fingerprints, Metadata, and ownership declarations strictly as needed to identify matching uses and administer content-identification services.'
        ]
      },
      {
        id: 'section-13-3',
        heading: '13.3 Platform Control Over Matching Rules',
        paragraphs: [
          'Platforms such as YouTube determine their own acoustic matching thresholds, eligibility criteria, monetization policies, claim rules, and dispute resolution mechanics independently of Naadferry.'
        ]
      },
      {
        id: 'section-13-4',
        heading: '13.4 Exclusivity Prerequisites',
        paragraphs: [
          'The Artist must verify that any Recording submitted for content identification meets the strict exclusivity rules of the target system. Recordings incorporating non-exclusive leased beats, stock production loops, royalty-free sample packs, public-domain audio, or shared stems are typically ineligible and may trigger improper claims.'
        ]
      },
      {
        id: 'section-13-5',
        heading: '13.5 Duty Against False Claims',
        paragraphs: [
          'The Artist must not submit reference tracks likely to generate invalid claims against other rightful creators or license holders, and must notify Naadferry promptly if exclusive control over a Recording changes or is restricted.'
        ]
      },
      {
        id: 'section-13-6',
        heading: '13.6 Claim Review and Disputes',
        paragraphs: [
          'If a Content ID match is challenged or appears inaccurate, Naadferry may examine supporting documentation and submit corrections or releases under the platform’s dispute workflow, without guaranteeing resolution timelines or platform outcomes.'
        ]
      },
      {
        id: 'section-13-7',
        heading: '13.7 Withdrawal of Reference Assets',
        paragraphs: [
          'Naadferry may suspend or remove any Recording from fingerprinting or Content ID administration if required by a platform provider, if eligibility criteria cease to be met, if ownership becomes contested, or if continued enrollment poses material compliance risk.'
        ]
      }
    ]
  },
  {
    number: 14,
    id: 'section-14-clearances',
    title: 'Covers, Remixes, Samples and Third-Party Material',
    subsections: [
      {
        id: 'section-14-1',
        heading: '14.1 General Clearance Responsibility',
        paragraphs: [
          'The Artist is solely responsible for securing all licenses, permissions, consents, and written clearances required for every element of submitted Content, including underlying compositions, lyrics, master recordings, featured vocal or instrumental performances, samples, interpolations, beats, loops, artwork, photographs, and video clips.'
        ]
      },
      {
        id: 'section-14-2',
        heading: '14.2 Cover Recordings',
        paragraphs: [
          'Cover versions may require mechanical licenses or statutory/contractual authorizations depending on territory, format, and governing law. The Artist must obtain all requisite licenses prior to submitting a cover recording unless Naadferry expressly offers a separate clearance program and the Artist has completed its formal opt-in and payment process.'
        ]
      },
      {
        id: 'section-14-3',
        heading: '14.3 Remixes and Derivative Works',
        paragraphs: [
          'Remixes, mashups, edits, and derivative recordings generally require express written permission from both the master recording owner and the composition copyright holders. Crediting the original artist, altering tempo/arrangement, or purchasing a track commercially does not constitute authorization.'
        ]
      },
      {
        id: 'section-14-4',
        heading: '14.4 Samples, Loops and Beats',
        paragraphs: [
          'Samples, production loops, and instrumental beats may be included only where the underlying license explicitly permits commercial digital distribution, streaming monetization, and—where applicable—fingerprinting or Content ID use. Many beat leases allow distribution while prohibiting exclusive Content ID claims.'
        ]
      },
      {
        id: 'section-14-5',
        heading: '14.5 Proof of License and Enforcement',
        paragraphs: [
          'Naadferry does not clear third-party rights on an Artist’s behalf unless stated in a separate signed written agreement. The Artist must preserve complete copies of all clearances and produce them upon reasonable request. Naadferry may reject, pause, or remove any Release lacking adequate proof of rights or subject to a credible third-party complaint.'
        ]
      }
    ]
  },
  {
    number: 15,
    id: 'section-15-artwork',
    title: 'Artwork, Branding and Promotional Materials',
    subsections: [
      {
        id: 'section-15-1',
        heading: '15.1 Artwork Clearances and Technical Compliance',
        paragraphs: [
          'The Artist must hold full permissions for all cover art, photography, typography, logos, illustrations, and promotional assets submitted with a Release, and ensure every asset meets Naadferry and DSP technical and content guidelines.'
        ]
      },
      {
        id: 'section-15-2',
        heading: '15.2 Limited Display License',
        paragraphs: [
          'The Artist grants Naadferry a limited license to transmit and display submitted artwork, artist names, approved likenesses, biographies, logos, and release information on DSP storefronts and in service-related promotional materials strictly to support distribution and promotion of covered Releases.'
        ]
      },
      {
        id: 'section-15-3',
        heading: '15.3 Prohibited Visual Content',
        paragraphs: [
          'Naadferry may reject artwork that is blurry, distorted, technically non-compliant, misleading (such as unauthorized DSP logos, pricing tags, or third-party trademarks), unlawful, defamatory, discriminatory, or otherwise contrary to DSP visual standards.'
        ]
      },
      {
        id: 'section-15-4',
        heading: '15.4 Use of Naadferry Branding',
        paragraphs: [
          'The Artist may not display Naadferry’s name, trademarks, or logo in a manner implying corporate sponsorship, label partnership, official endorsement, or commercial guarantee beyond the independent distribution relationship.'
        ]
      }
    ]
  },
  {
    number: 16,
    id: 'section-16-pricing-plans',
    title: 'Pricing, Plans and Service Fees',
    subsections: [
      {
        id: 'section-16-1',
        heading: '16.1 Plan Categories and Live Pricing',
        paragraphs: [
          'Naadferry offers distribution plans across categories that may include one-time release plans, monthly subscriptions, and annual subscriptions. Exact plan names, fee amounts, currencies, billing frequencies, catalog limits, feature inclusions, and applicable taxes are displayed in the official Naadferry application and checkout interface at the time of purchase.'
        ]
      },
      {
        id: 'section-16-2',
        heading: '16.2 Application Checkout as Operational Source',
        paragraphs: [
          'Live pricing displayed in the Naadferry application governs each plan purchase. This public Agreement does not establish an independent tariff schedule and does not supersede specific pricing or plan limitations clearly presented at checkout.'
        ]
      },
      {
        id: 'section-16-3',
        heading: '16.3 Independence of Plan Fees and Commission',
        paragraphs: [
          'Plan and service fees are distinct from the Distribution Commission under Section 17. Paying a plan fee does not guarantee Release acceptance, a specific DSP go-live date, minimum stream counts, or commercial earnings.'
        ]
      },
      {
        id: 'section-16-4',
        heading: '16.4 Recurring Renewals and Disclosures',
        paragraphs: [
          'For auto-renewing plans, the renewal cadence, renewal fee, cancellation procedure, and applicable notice periods are disclosed in the plan and checkout interface prior to authorization. Naadferry will not knowingly assess undisclosed or unauthorized charges, subject to applicable law and payment-processor rules.'
        ]
      },
      {
        id: 'section-16-5',
        heading: '16.5 Taxes, Processor Charges and Payment Failures',
        paragraphs: [
          'Applicable taxes, payment-gateway fees, foreign-exchange conversion charges, or banking charges may apply where disclosed or mandated by law. If a fee payment fails, reverses, or is charged back, Naadferry may suspend or restrict the associated paid features until the balance is settled.'
        ]
      }
    ]
  },
  {
    number: 17,
    id: 'section-17-revenue-share',
    title: 'Revenue Share and Distribution Commission',
    subsections: [
      {
        id: 'section-17-1',
        heading: '17.1 90% Artist / 10% Naadferry Allocation',
        paragraphs: [
          'Subject to permitted deductions and compliance provisions under this Agreement, Net Distributable Revenue attributable to the Artist’s covered Recordings is allocated as ninety percent (90%) to the Artist and ten percent (10%) to Naadferry as Naadferry’s Distribution Commission.'
        ]
      },
      {
        id: 'section-17-2',
        heading: '17.2 Net Distributable Revenue Basis',
        paragraphs: [
          'The 90/10 split applies strictly to Net Distributable Revenue actually received and accounted for by Naadferry—not to gross consumer retail prices, advertised DSP subscription fees, or third-party platform charges deducted by DSPs or aggregators before settlement.'
        ]
      },
      {
        id: 'section-17-3',
        heading: '17.3 Plan Fees Excluded from Split',
        paragraphs: [
          'Subscription or one-time distribution plan fees paid by the Artist are accounted for separately and are not offset against or added into the 90/10 royalty split unless an explicit written plan term states otherwise.'
        ]
      },
      {
        id: 'section-17-4',
        heading: '17.4 Revenue Recognition Timing',
        paragraphs: [
          'Revenue is recognized for Artist accounting only when reported, remitted, or verified as available to Naadferry by the relevant DSP or authorized delivery partner, and remains subject to subsequent DSP corrections, reversals, or audits.'
        ]
      }
    ]
  },
  {
    number: 18,
    id: 'section-18-deductions',
    title: 'Deductions, Adjustments and Reconciliation',
    subsections: [
      {
        id: 'section-18-1',
        heading: '18.1 Permitted Deductions',
        paragraphs: [
          'Prior to computing the 90/10 royalty allocation, Naadferry may deduct actual, verifiable costs directly linked to the relevant revenue or settlement transaction, including DSP adjustments, payment-gateway fees, customer refunds, chargebacks, payment reversals, and currency-conversion charges where applicable.'
        ]
      },
      {
        id: 'section-18-2',
        heading: '18.2 Substantiation of Deductions',
        paragraphs: [
          'All deductions must bear a direct, reasonable nexus to the underlying transaction or revenue line item. Naadferry will not knowingly represent unverified estimates as confirmed transaction deductions.'
        ]
      },
      {
        id: 'section-18-3',
        heading: '18.3 Delayed and Revised DSP Statements',
        paragraphs: [
          'Because DSP royalty reporting may arrive with multi-month delays or undergo retrospective consolidation and correction, if a DSP later revises, reverses, withholds, or reclassifies reported earnings, Naadferry may record a corresponding adjustment in a subsequent statement or payout cycle.'
        ]
      },
      {
        id: 'section-18-4',
        heading: '18.4 Chargebacks and Reversed Settlements',
        paragraphs: [
          'Where a payment processor reverses a settlement or a chargeback is upheld, Naadferry may debit the corresponding amount from the Artist’s account balance to the extent permitted by contract and law, and may request reasonable records to assist in contesting invalid disputes.'
        ]
      },
      {
        id: 'section-18-5',
        heading: '18.5 Statutory Tax Withholding',
        paragraphs: [
          'Net Distributable Revenue and payouts remain subject to mandatory withholding taxes or statutory levies imposed by Indian law, foreign tax authorities, or regulated payment intermediaries.'
        ]
      }
    ]
  },
  {
    number: 19,
    id: 'section-19-royalty-reporting',
    title: 'Royalty Reporting and Payment Cycle',
    subsections: [
      {
        id: 'section-19-1',
        heading: '19.1 Monthly Reporting Cadence',
        paragraphs: [
          'Naadferry provides royalty reporting through the Artist Dashboard on a monthly cadence, aligned with the receipt and processing of royalty statements from DSPs and distribution partners. Availability of a monthly view does not mean that every DSP settles or reports earnings every calendar month.'
        ]
      },
      {
        id: 'section-19-2',
        heading: '19.2 Statement Content',
        paragraphs: [
          'Where supported by incoming DSP data, dashboard statements may display reported gross revenue, verifiable deductions, Net Distributable Revenue, the Artist’s 90% allocation, payout status, and historical statement records.'
        ]
      },
      {
        id: 'section-19-3',
        heading: '19.3 Minimum Payout Threshold (INR 1,000)',
        paragraphs: [
          'Payouts are conditioned upon verified receipt of underlying DSP funds, complete and accurate Artist banking or payout details, tax and compliance clearance, fraud checks, and attainment of the minimum payout threshold. The minimum payout threshold under this Agreement is INR 1,000, subject to any legally mandated currency or settlement adjustments.'
        ]
      },
      {
        id: 'section-19-4',
        heading: '19.4 Carry-Forward of Balances',
        paragraphs: [
          'Royalty balances below INR 1,000 are carried forward across successive reporting cycles until the cumulative eligible balance meets or exceeds the INR 1,000 payout threshold.'
        ]
      },
      {
        id: 'section-19-5',
        heading: '19.5 External Factors Affecting Settlement Timing',
        paragraphs: [
          'Disbursement dates may be affected by late DSP reporting, bank holidays, processor settlement windows, incomplete beneficiary information, chargebacks, or compliance reviews outside Naadferry’s reasonable control.'
        ]
      },
      {
        id: 'section-19-6',
        heading: '19.6 Beneficiary Accuracy and Compliance Pauses',
        paragraphs: [
          'The Artist is responsible for maintaining accurate bank, UPI/IMPS, and tax details. Naadferry may temporarily hold a payout if beneficiary records are incomplete, a transfer fails or bounces, a legal freeze applies, or compliance verification indicates the disbursement could be unlawful or misdirected.'
        ]
      }
    ]
  },
  {
    number: 20,
    id: 'section-20-taxes',
    title: 'Taxes, GST and Withholding',
    subsections: [
      {
        id: 'section-20-1',
        heading: '20.1 Artist Tax Responsibility',
        paragraphs: [
          'The Artist is solely responsible for declaring and paying all income taxes, self-employment taxes, and other personal or business taxes applicable to royalties and earnings received under this Agreement, subject only to statutory withholding duties imposed on Naadferry by law.'
        ]
      },
      {
        id: 'section-20-2',
        heading: '20.2 Naadferry GST and Regulatory Compliance',
        paragraphs: [
          'Naadferry is responsible for its own business tax compliance in India, including Goods and Services Tax (GST) and statutory filings to the extent applicable to its supplies, turnover, and registration status. Nothing in this Agreement constitutes a representation that any specific tax exemption, rate, or registration threshold applies in all transactions.'
        ]
      },
      {
        id: 'section-20-3',
        heading: '20.3 Tax Deducted at Source (TDS)',
        paragraphs: [
          'Where required by applicable Indian tax legislation, Naadferry may deduct and remit Tax Deducted at Source (TDS) or other statutory withholdings from payouts or commissions. The Artist must supply valid tax identifiers (such as PAN, where applicable) and requested compliance documents.'
        ]
      },
      {
        id: 'section-20-4',
        heading: '20.4 Withholding Certificates',
        paragraphs: [
          'Where a statutory withholding certificate, statement, or tax credit record is required by law to be issued following deduction, Naadferry will furnish or make it available in accordance with applicable statutory timelines.'
        ]
      },
      {
        id: 'section-20-5',
        heading: '20.5 Independent Tax Counsel',
        paragraphs: [
          'Each party is encouraged to consult its own qualified tax adviser, as tax obligations depend on the Artist’s residency, entity form, turnover, and transaction classification.'
        ]
      }
    ]
  },
  {
    number: 21,
    id: 'section-21-dashboard-reporting',
    title: 'Artist Dashboard and Royalty Information',
    subsections: [
      {
        id: 'section-21-1',
        heading: '21.1 Dashboard Access',
        paragraphs: [
          'Approved Artists may inspect available royalty reports and transaction records within the Artist Dashboard, subject to active account standing and platform uptime. Displayed figures reflect data received from DSPs, delivery partners, and payment processors.'
        ]
      },
      {
        id: 'section-21-2',
        heading: '21.2 Agreed Reporting Method',
        paragraphs: [
          'Electronic reporting within the Artist Dashboard (together with downloadable statement exports where enabled) serves as the agreed royalty reporting method between the parties. Providing dashboard statements does not mean Naadferry independently audits every DSP’s consumer billing systems.'
        ]
      },
      {
        id: 'section-21-3',
        heading: '21.3 Good-Faith Discrepancy Inquiries',
        paragraphs: [
          'The Artist must review royalty statements regularly and raise any good-faith discrepancy inquiry promptly through official support or legal channels, identifying the affected Release, identifiers, and reporting periods so Naadferry can investigate with relevant partners.'
        ]
      },
      {
        id: 'section-21-4',
        heading: '21.4 Statutory Remedies Preserved',
        paragraphs: [
          'Nothing in this Section limits any non-waivable statutory right or legal accounting remedy guaranteed to the Artist under applicable law.'
        ]
      }
    ]
  },
  {
    number: 22,
    id: 'section-22-takedown',
    title: 'Takedown, Withdrawal and Removal',
    subsections: [
      {
        id: 'section-22-1',
        heading: '22.1 Artist Takedown Requests',
        paragraphs: [
          'The Artist may request the Takedown of a covered Release through the platform’s designated workflow or official legal/support channel, specifying the Artist account, Release title, relevant tracks, and target DSPs.'
        ]
      },
      {
        id: 'section-22-2',
        heading: '22.2 Operational Processing',
        paragraphs: [
          'Upon receiving a valid Takedown instruction, Naadferry will use reasonable operational efforts to dispatch removal notices to participating DSPs and delivery partners. Actual delisting speed depends on each DSP’s ingestion queue, caching architecture, territorial workflows, and policies.'
        ]
      },
      {
        id: 'section-22-3',
        heading: '22.3 Limits of Takedown Effect',
        paragraphs: [
          'Issuing a Takedown request does not guarantee instantaneous removal across every DSP or erase copies lawfully purchased, downloaded, or cached by end users prior to delisting, nor does it automatically purge third-party embeds or user-generated social videos governed by separate DSP rules.'
        ]
      },
      {
        id: 'section-22-4',
        heading: '22.4 Track-Level Removals',
        paragraphs: [
          'If only selected tracks within an album or EP require removal, DSPs may mandate a complete package Takedown and resubmission rather than selective track deletion. Naadferry will advise on supported platform options.'
        ]
      },
      {
        id: 'section-22-5',
        heading: '22.5 Naadferry-Initiated Removal',
        paragraphs: [
          'Naadferry may remove or suspend distribution of any Release where permitted under this Agreement, including upon receiving a credible infringement notice, court order, DSP removal directive, suspected streaming manipulation, material breach, or technical compliance failure.'
        ]
      }
    ]
  },
  {
    number: 23,
    id: 'section-23-artificial-streaming',
    title: 'Artificial Streaming, Manipulation and Fraud',
    subsections: [
      {
        id: 'section-23-1',
        heading: '23.1 Zero Tolerance for Stream Manipulation',
        paragraphs: [
          'The Artist must not engage in, purchase, incentivize, or facilitate artificial streams, bot traffic, click farms, automated playback loops, fraudulent account activity, paid deceptive playlist schemes, or any practice intended to artificially inflate DSP usage or royalties.'
        ]
      },
      {
        id: 'section-23-2',
        heading: '23.2 Third-Party Marketing Restrictions',
        paragraphs: [
          'The Artist must not knowingly retain any promotional agency, playlist broker, or marketing service that employs bot networks or promises guaranteed stream counts or paid DSP editorial placements in breach of DSP terms.'
        ]
      },
      {
        id: 'section-23-3',
        heading: '23.3 Investigation and Escalation',
        paragraphs: [
          'Upon receiving credible evidence or DSP alerts indicating suspected artificial streaming or fraud tied to a Release, Naadferry may audit affected catalog activity, request campaign records, share findings with relevant DSPs or delivery partners, and implement protective controls.'
        ]
      },
      {
        id: 'section-23-4',
        heading: '23.4 Removal and Targeted Royalty Holds',
        paragraphs: [
          'Where artificial streaming, fraud, or enforcement grounds under this Agreement are established or credibly implicated, Naadferry may remove the relevant Release and hold royalties connected to the implicated Release or activity pending investigation and subject to applicable law. Any royalty hold will be restricted proportionally to the implicated or affected amounts and will not automatically forfeit unrelated legitimate earnings.'
        ]
      },
      {
        id: 'section-23-5',
        heading: '23.5 Independent DSP Penalties',
        paragraphs: [
          'DSPs independently impose stream-fraud penalties, royalty clawbacks, playlist bans, and catalog removals under their own terms. Naadferry cannot override or compel any DSP to reinstate removed audio or release clawed-back funds.'
        ]
      },
      {
        id: 'section-23-6',
        heading: '23.6 Duty to Cooperate',
        paragraphs: [
          'The Artist must cooperate promptly with reasonable requests for advertising invoices, campaign links, playlist correspondence, and third-party vendor details during any fraud or manipulation inquiry.'
        ]
      }
    ]
  },
  {
    number: 24,
    id: 'section-24-copyright-disputes',
    title: 'Copyright Claims and Rights Disputes',
    subsections: [
      {
        id: 'section-24-1',
        heading: '24.1 Duty to Notify Naadferry',
        paragraphs: [
          'The Artist must immediately inform Naadferry upon learning of any actual or threatened copyright claim, takedown demand, ownership conflict, injunction, license revocation, or legal proceeding affecting a covered Release.'
        ]
      },
      {
        id: 'section-24-2',
        heading: '24.2 Precautionary Suspension and Hold',
        paragraphs: [
          'Where reasonably necessary to respond to a credible rights claim, comply with a DSP or legal notice, preserve evidence, or mitigate legal exposure, Naadferry may suspend delivery, remove the contested Release, and place a proportionate hold on disputed royalties while the claim is evaluated.'
        ]
      },
      {
        id: 'section-24-3',
        heading: '24.3 Documentation Review',
        paragraphs: [
          'Naadferry may require contracts, mechanical or sample licenses, signed split sheets, producer agreements, chain-of-title records, and registration filings to assess contested ownership.'
        ]
      },
      {
        id: 'section-24-4',
        heading: '24.4 Third-Party Dispute Resolution',
        paragraphs: [
          'Naadferry does not adjudicate complex ownership disputes between competing claimants. The Artist may be required to resolve the dispute directly with the claimant or furnish a binding settlement agreement or order of a court or competent authority before restrictions are lifted.'
        ]
      },
      {
        id: 'section-24-5',
        heading: '24.5 Conditional Restoration',
        paragraphs: [
          'If a complaint is formally withdrawn, settled, or demonstrated to be erroneous, Naadferry may consider restoring delivery subject to DSP rules and technical feasibility, without guaranteeing reinstatement.'
        ]
      }
    ]
  },
  {
    number: 25,
    id: 'section-25-indemnification',
    title: 'Artist Indemnification',
    subsections: [
      {
        id: 'section-25-1',
        heading: '25.1 Indemnity Obligation',
        paragraphs: [
          'To the fullest extent permitted by applicable law, the Artist agrees to indemnify, defend, and hold harmless Naadferry against third-party claims, losses, damages, liabilities, penalties, and reasonable legal costs arising directly from the Artist’s breach of this Agreement, unauthorized or infringing Content, fraud, material misrepresentation, or failure to obtain necessary clearances.'
        ]
      },
      {
        id: 'section-25-2',
        heading: '25.2 Covered Claim Categories',
        paragraphs: [
          'Covered matters include copyright or trademark infringement, uncleared samples or interpolations, unlicensed covers or remixes, inaccurate ownership statements, unlawful artwork, privacy or publicity-right claims, artificial streaming penalties, and DSP fines caused by the Artist’s conduct.'
        ]
      },
      {
        id: 'section-25-3',
        heading: '25.3 Claim Notice and Settlement Control',
        paragraphs: [
          'Where legally permissible and practical, Naadferry will provide timely notice of any indemnified claim and reasonable available context. The Artist must not agree to any settlement that admits fault or imposes financial or operational obligations on Naadferry without Naadferry’s prior written consent.'
        ]
      },
      {
        id: 'section-25-4',
        heading: '25.4 Exclusion for Naadferry’s Own Fault',
        paragraphs: [
          'The Artist’s indemnification obligation does not cover losses caused by Naadferry’s own independent fraud, wilful misconduct, or negligence to the extent such exclusion is mandated by applicable law.'
        ]
      }
    ]
  },
  {
    number: 26,
    id: 'section-26-limitation-of-liability',
    title: 'Limitation of Liability',
    subsections: [
      {
        id: 'section-26-1',
        heading: '26.1 Aggregate Liability Cap',
        paragraphs: [
          'To the maximum extent permitted by applicable law, Naadferry’s aggregate contractual financial liability to an Artist arising out of or relating to this Agreement or the Service shall not exceed the total Distribution Commission actually received by Naadferry from that Artist during the three (3) months immediately preceding the event giving rise to the claim.'
        ]
      },
      {
        id: 'section-26-2',
        heading: '26.2 Scope and Mandatory Legal Exceptions',
        paragraphs: [
          'This cap governs ordinary contractual claims relating to the Service and does not limit or exclude liability that cannot lawfully be restricted under Indian law, including mandatory exceptions for fraud or wilful misconduct.'
        ]
      },
      {
        id: 'section-26-3',
        heading: '26.3 No Double Recovery and Duty to Mitigate',
        paragraphs: [
          'Neither party may recover twice for the same underlying loss, and each party must take reasonable steps to mitigate damages where required by law.'
        ]
      },
      {
        id: 'section-26-4',
        heading: '26.4 Statutory Rights Preserved',
        paragraphs: [
          'Nothing in this Agreement waives non-excludable statutory rights or consumer protections. Where any limitation is held unenforceable in a particular case, it shall apply to the maximum extent allowed by law.'
        ]
      }
    ]
  },
  {
    number: 27,
    id: 'section-27-term-renewal',
    title: 'Term, Automatic Renewal and Non-Renewal',
    subsections: [
      {
        id: 'section-27-1',
        heading: '27.1 Initial 24-Month Term',
        paragraphs: [
          'The initial Term of this Agreement is twenty-four (24) months, commencing on the effective acceptance date recorded through the Artist Dashboard acceptance workflow or otherwise documented between the parties.'
        ]
      },
      {
        id: 'section-27-2',
        heading: '27.2 Automatic Renewal and 7-Day Non-Renewal Notice',
        paragraphs: [
          'Upon expiration of the initial twenty-four (24) month Term, this Agreement renews automatically for successive twenty-four (24) month periods unless either party delivers valid written non-renewal notice at least seven (7) days prior to the expiry date of the then-current Term.'
        ]
      },
      {
        id: 'section-27-3',
        heading: '27.3 Delivery of Non-Renewal or Termination Notice',
        paragraphs: [
          'The Artist may transmit a non-renewal or termination notice via the designated dashboard process or by emailing legal@naadferry.online, identifying the Artist account, covered Releases, and whether non-renewal or specific Takedown is requested.'
        ]
      },
      {
        id: 'section-27-4',
        heading: '27.4 Late Notice Effect',
        paragraphs: [
          'Where non-renewal notice is received fewer than seven (7) days prior to expiry, the Agreement renews for the next twenty-four (24) month period, subject to any mandatory statutory cancellation rights or specific plan rules communicated in the platform.'
        ]
      },
      {
        id: 'section-27-5',
        heading: '27.5 Continuing Accrued Obligations',
        paragraphs: [
          'Expiry or non-renewal does not extinguish accrued royalty or fee obligations, permitted deductions, post-term reconciliation, or clauses intended to survive termination.'
        ]
      }
    ]
  },
  {
    number: 28,
    id: 'section-28-termination-by-naadferry',
    title: 'Termination and Suspension by Naadferry',
    subsections: [
      {
        id: 'section-28-1',
        heading: '28.1 Grounds for Protective Action',
        paragraphs: [
          'Naadferry may suspend Service access, reject or withdraw Releases, or terminate the distribution relationship where reasonably warranted by a material breach, confirmed or credibly suspected streaming fraud, unlawful Content, active rights disputes, DSP compliance directives, payment chargeback abuse, security threats, or regulatory obligations.'
        ]
      },
      {
        id: 'section-28-2',
        heading: '28.2 Notice and Cure vs. Immediate Action',
        paragraphs: [
          'Where appropriate and lawful, Naadferry may provide written notice and a reasonable opportunity to cure a remediable defect. Immediate suspension or removal may occur without prior notice when demanded by a DSP, court, law enforcement authority, security incident, or urgent infringement risk.'
        ]
      },
      {
        id: 'section-28-3',
        heading: '28.3 Feature or Service Discontinuation',
        paragraphs: [
          'Naadferry may modify or discontinue individual features or the Service where technical, legal, commercial, or third-party provider conditions make continued operation impracticable, providing reasonable prior notice and transition guidance wherever feasible.'
        ]
      },
      {
        id: 'section-28-4',
        heading: '28.4 Protection of Lawful Earnings',
        paragraphs: [
          'Account suspension or termination does not automatically forfeit legitimately earned royalties not implicated in fraud or dispute; any hold, offset, or adjustment must conform strictly to this Agreement and applicable law.'
        ]
      }
    ]
  },
  {
    number: 29,
    id: 'section-29-effect-of-termination',
    title: 'Effect of Termination and Post-Term Royalties',
    subsections: [
      {
        id: 'section-29-1',
        heading: '29.1 Takedown Dispatch on Termination',
        paragraphs: [
          'Upon termination or non-renewal, Naadferry will use reasonable operational efforts to transmit Takedown instructions for covered Releases to relevant DSPs and delivery partners, subject to DSP removal schedules.'
        ]
      },
      {
        id: 'section-29-2',
        heading: '29.2 Post-Termination Accounting',
        paragraphs: [
          'Termination does not cancel the Artist’s right to eligible royalties earned from streaming or sales occurring during the active Term (or prior to DSP delisting completion) that are reported and paid to Naadferry afterward. Naadferry will continue to account for and handle eligible post-term royalties in accordance with this Agreement.'
        ]
      },
      {
        id: 'section-29-3',
        heading: '29.3 Ongoing Split and Payout Rules',
        paragraphs: [
          'The 90% Artist share and 10% Distribution Commission, together with verifiable deductions, compliance checks, and the INR 1,000 minimum payout threshold, continue to apply to eligible post-term receipts.'
        ]
      },
      {
        id: 'section-29-4',
        heading: '29.4 Records and Existing End-User Purchases',
        paragraphs: [
          'Naadferry may retain accounting, tax, acceptance, delivery, and compliance records for statutory and dispute-resolution periods. Consumers who previously purchased permanent downloads retain access pursuant to the respective DSP’s user terms.'
        ]
      },
      {
        id: 'section-29-5',
        heading: '29.5 Surviving Provisions',
        paragraphs: [
          'Sections governing definitions, ownership retention, limited post-term accounting/takedown processing, deductions, taxes, confidentiality, indemnification, limitation of liability, post-term royalties, dispute resolution, and governing law survive termination to the extent necessary and lawful.'
        ]
      }
    ]
  },
  {
    number: 30,
    id: 'section-30-minors',
    title: 'Minors and Guardian Consent',
    subsections: [
      {
        id: 'section-30-1',
        heading: '30.1 Participation by Individuals Under Eighteen (18)',
        paragraphs: [
          'An individual under eighteen (18) years of age ("Minor Artist") may use the Service only under strict compliance with Indian law and Naadferry’s onboarding safeguards. A parent or legal guardian must review the terms and provide affirmative consent and signatures through the separate account-level acceptance process inside the Artist Dashboard.'
        ]
      },
      {
        id: 'section-30-2',
        heading: '30.2 Guardian Verification Prior to Activation',
        paragraphs: [
          'Naadferry requires verified guardian identity details, legal contact information, proof of parental or legal guardianship authority, and signed guardian consent records before activating distribution functionality or payouts for any Minor Artist.'
        ]
      },
      {
        id: 'section-30-3',
        heading: '30.3 Ongoing Notification and Legal Capacity',
        paragraphs: [
          'Both the Minor Artist and the parent or legal guardian must ensure submitted information remains accurate and promptly notify Naadferry at legal@naadferry.online if guardianship authority changes or consent is revoked. Nothing in this Agreement waives statutory protections for minors or confers contractual capacity contrary to Indian law.'
        ]
      }
    ]
  },
  {
    number: 31,
    id: 'section-31-privacy',
    title: 'Privacy, Data and Record Retention',
    subsections: [
      {
        id: 'section-31-1',
        heading: '31.1 Operational Data Processing',
        paragraphs: [
          'Naadferry collects and processes account, identity, contact, payout, tax, technical usage, and Release records strictly as reasonably necessary to operate the Service, verify accounts, deliver Content to DSPs, administer royalties, prevent fraud, and satisfy legal obligations.'
        ]
      },
      {
        id: 'section-31-2',
        heading: '31.2 Authorized Service Sharing',
        paragraphs: [
          'Naadferry may share necessary account, Metadata, and compliance records with participating DSPs, delivery aggregators, hosting providers, payment processors, verification services, professional advisers, and regulatory authorities where needed to perform the Service or comply with law.'
        ]
      },
      {
        id: 'section-31-3',
        heading: '31.3 Privacy Policy Compliance',
        paragraphs: [
          'Personal data is handled in accordance with applicable Indian data protection laws and Naadferry’s published Privacy Policy, which sets out data categories, processing purposes, retention standards, and user rights channels.'
        ]
      },
      {
        id: 'section-31-4',
        heading: '31.4 Compliance Record Retention',
        paragraphs: [
          'Naadferry may retain contract acceptance logs, delivery confirmations, royalty ledgers, tax documents, and compliance records for periods reasonably required by Indian tax, accounting, anti-fraud, and evidentiary laws.'
        ]
      }
    ]
  },
  {
    number: 32,
    id: 'section-32-confidentiality',
    title: 'Confidentiality',
    subsections: [
      {
        id: 'section-32-1',
        heading: '32.1 Non-Disclosure Obligation',
        paragraphs: [
          'Each party may receive non-public business, financial, or technical information belonging to the other party through use of the Service. Each receiving party will apply reasonable care to safeguard such confidential information and disclose it only to personnel or service providers with a legitimate need to know, or as compelled by law.'
        ]
      },
      {
        id: 'section-32-2',
        heading: '32.2 Standard Exclusions',
        paragraphs: [
          'Confidentiality obligations do not extend to information that becomes publicly available without breach, was already lawfully known prior to disclosure, is independently developed without reliance on confidential material, or is lawfully obtained from an unrestricted third party.'
        ]
      },
      {
        id: 'section-32-3',
        heading: '32.3 Compelled Legal Disclosures',
        paragraphs: [
          'Where disclosure is mandated by court order, statute, or regulatory agency, the receiving party may disclose only the legally required portion and, where legally permitted, provide prompt prior notice to the other party.'
        ]
      }
    ]
  },
  {
    number: 33,
    id: 'section-33-promotional-use',
    title: 'Promotional Use and Publicity',
    subsections: [
      {
        id: 'section-33-1',
        heading: '33.1 Service Promotion of Covered Releases',
        paragraphs: [
          'Naadferry may display the Artist’s supplied artist name, release title, approved biography, cover art, and Metadata across Naadferry’s service directories, smart links, and distribution partner communications to identify and promote covered Releases.'
        ]
      },
      {
        id: 'section-33-2',
        heading: '33.2 DSP Editorial Submissions',
        paragraphs: [
          'Naadferry may forward supplied press notes, artwork, previews, and Metadata to DSPs to populate storefront pages and editorial consideration tools, with DSPs retaining sole discretion over editorial placement.'
        ]
      },
      {
        id: 'section-33-3',
        heading: '33.3 No Implied Endorsement',
        paragraphs: [
          'Neither party may falsely represent that the other party endorses, sponsors, or guarantees any commercial product, campaign, or financial outcome without a separate written agreement.'
        ]
      }
    ]
  },
  {
    number: 34,
    id: 'section-34-third-party-services',
    title: 'Third-Party Services and DSP Terms',
    subsections: [
      {
        id: 'section-34-1',
        heading: '34.1 Ecosystem Dependencies',
        paragraphs: [
          'Operation of the Service relies on independent third-party DSPs, delivery aggregators, payment gateways, cloud hosts, and authentication systems whose availability, fee structures, technical specifications, and policies may change without Naadferry’s control.'
        ]
      },
      {
        id: 'section-34-2',
        heading: '34.2 Compliance With DSP Rules',
        paragraphs: [
          'The Artist must comply with all applicable DSP content standards and terms governing distributed Content. Naadferry will endeavor to communicate material third-party rule updates affecting active Releases.'
        ]
      },
      {
        id: 'section-34-3',
        heading: '34.3 Substitution of Technical Providers',
        paragraphs: [
          'Naadferry may add, replace, or transition infrastructure or delivery partners where reasonably necessary to maintain or improve the Service, provided no change expands the limited distribution license granted under Section 9.'
        ]
      },
      {
        id: 'section-34-4',
        heading: '34.4 Direct Third-Party Agreements',
        paragraphs: [
          'External third-party services accessed independently by the Artist remain subject to their respective provider terms, which the Artist is responsible for reviewing.'
        ]
      }
    ]
  },
  {
    number: 35,
    id: 'section-35-service-changes',
    title: 'Service Changes and Availability',
    subsections: [
      {
        id: 'section-35-1',
        heading: '35.1 Platform Evolution',
        paragraphs: [
          'Naadferry may update, enhance, replace, or retire platform tools, accepted audio specifications, or delivery endpoints over time. Where a change materially impacts active distribution workflows, Naadferry will make reasonable efforts to provide advance notice where practicable and lawful.'
        ]
      },
      {
        id: 'section-35-2',
        heading: '35.2 Availability Disclaimer',
        paragraphs: [
          'While Naadferry strives for reliable platform operation, uninterrupted or error-free access cannot be guaranteed. Scheduled maintenance, security incidents, third-party cloud or DSP outages, and telecommunications disruptions may affect availability.'
        ]
      },
      {
        id: 'section-35-3',
        heading: '35.3 Protective Operational Controls',
        paragraphs: [
          'Naadferry may enforce reasonable upload limits, rate limits, identity checks, and security safeguards to protect system integrity and fulfill third-party delivery requirements.'
        ]
      }
    ]
  },
  {
    number: 36,
    id: 'section-36-force-majeure',
    title: 'Force Majeure',
    subsections: [
      {
        id: 'section-36-1',
        heading: '36.1 Events Beyond Reasonable Control',
        paragraphs: [
          'Neither party shall be liable for delay or non-performance caused by extraordinary events beyond its reasonable control, including natural disasters, war, civil unrest, governmental or regulatory orders, widespread telecommunications or power failures, severe cyber incidents, systemic third-party infrastructure outages, or epidemics.'
        ]
      },
      {
        id: 'section-36-2',
        heading: '36.2 Mitigation and Accrued Financial Duties',
        paragraphs: [
          'An affected party must use reasonable efforts to mitigate impact and resume normal performance promptly once conditions allow. Existing payment obligations for revenue already received or accrued are not extinguished by a force majeure event.'
        ]
      }
    ]
  },
  {
    number: 37,
    id: 'section-37-notices',
    title: 'Notices and Official Contact',
    subsections: [
      {
        id: 'section-37-1',
        heading: '37.1 Legal Contact Channels',
        paragraphs: [
          'All formal legal notices, copyright notifications, and contractual communications to Naadferry must be sent by email to legal@naadferry.online or delivered in writing to E-66, Gali No. 3, Ganesh Nagar, East Delhi, Delhi – 110092, India. The Artist must maintain an active, monitored email address on record in their account.'
        ]
      },
      {
        id: 'section-37-2',
        heading: '37.2 Required Information in Notices',
        paragraphs: [
          'Notices should clearly state the Artist account identifier, affected Release title(s), and nature of the request. Any copyright or rights notice must contain sufficient particulars identifying the claimant, the disputed work, and the legal basis of the claim.'
        ]
      },
      {
        id: 'section-37-3',
        heading: '37.3 Electronic Receipt and Statutory Service',
        paragraphs: [
          'Notices are deemed received in accordance with applicable law and delivery logs. Email notice does not substitute for formal statutory or court-ordered service methods where mandatory law prescribes physical or judicial service.'
        ]
      }
    ]
  },
  {
    number: 38,
    id: 'section-38-dispute-resolution',
    title: 'Dispute Resolution',
    subsections: [
      {
        id: 'section-38-1',
        heading: '38.1 Mutual Discussion and Settlement First',
        paragraphs: [
          'Before initiating formal legal proceedings, both parties agree to attempt in good faith to resolve any dispute, claim, or discrepancy through direct discussion and mutual settlement. The party raising a concern must submit a clear written summary and relevant supporting details.'
        ]
      },
      {
        id: 'section-38-2',
        heading: '38.2 Practical Resolution Steps',
        paragraphs: [
          'During good-faith discussions, the parties may exchange verifiable accounting or licensing records and evaluate practical remedies such as payment reconciliation, Metadata correction, Takedown, or reinstatement.'
        ]
      },
      {
        id: 'section-38-3',
        heading: '38.3 Statutory Remedies and Urgent Relief',
        paragraphs: [
          'If a dispute cannot be settled amicably through mutual discussion, either party may pursue remedies available under applicable Indian law. Nothing in this Section bars either party from seeking urgent interim injunctive relief or exercising non-waivable statutory rights.'
        ]
      }
    ]
  },
  {
    number: 39,
    id: 'section-39-governing-law',
    title: 'Governing Law and Court Jurisdiction',
    subsections: [
      {
        id: 'section-39-1',
        heading: '39.1 Applicable Indian Law',
        paragraphs: [
          'This Agreement is governed by and construed in accordance with the laws of India, without displacing any mandatory statutory protection that applies to the Artist or transaction under applicable law.'
        ]
      },
      {
        id: 'section-39-2',
        heading: '39.2 Competent Courts',
        paragraphs: [
          'Any judicial proceedings arising out of or connected with this Agreement shall be brought before courts of competent jurisdiction under applicable Indian law. This Agreement does not attempt to confer jurisdiction upon any court lacking statutory competence.'
        ]
      }
    ]
  },
  {
    number: 40,
    id: 'section-40-amendments',
    title: 'Amendments and Version Control',
    subsections: [
      {
        id: 'section-40-1',
        heading: '40.1 Publication of Updated Versions',
        paragraphs: [
          'Naadferry may update this Agreement periodically to reflect legislative developments, DSP policy shifts, platform features, or operational updates. Every published edition displays a distinct version number and publication date.'
        ]
      },
      {
        id: 'section-40-2',
        heading: '40.2 Notice of Material Revisions',
        paragraphs: [
          'Where an amendment materially alters the Artist’s rights or contractual obligations, Naadferry will give clear notice and obtain renewed or additional acceptance where required by applicable law or the platform’s dashboard workflow.'
        ]
      },
      {
        id: 'section-40-3',
        heading: '40.3 Non-Retroactive Application',
        paragraphs: [
          'Updating this public webpage does not retroactively alter terms previously accepted by an Artist. The binding version governing a specific Artist relationship is determined by recorded platform acceptance logs and applicable law.'
        ]
      }
    ]
  },
  {
    number: 41,
    id: 'section-41-assignment',
    title: 'Assignment and Service Providers',
    subsections: [
      {
        id: 'section-41-1',
        heading: '41.1 Restrictions on Artist Transfer',
        paragraphs: [
          'The Artist may not assign or transfer the exclusive distribution appointment or material obligations under this Agreement to a third party without Naadferry’s prior written consent, except where a transfer occurs by operation of law without prejudicing the distribution relationship.'
        ]
      },
      {
        id: 'section-41-2',
        heading: '41.2 Engagement of Providers by Naadferry',
        paragraphs: [
          'Naadferry may utilize approved aggregators, DSPs, cloud infrastructure vendors, payment gateways, and professional advisers to deliver the Service while remaining responsible for its own contractual duties as required by law.'
        ]
      },
      {
        id: 'section-41-3',
        heading: '41.3 Purpose Consistency',
        paragraphs: [
          'Any permitted assignment or engagement of technical service providers remains strictly bound by the limited distribution license and scope established in this Agreement.'
        ]
      }
    ]
  },
  {
    number: 42,
    id: 'section-42-severability',
    title: 'Severability, Waiver and Entire Agreement',
    subsections: [
      {
        id: 'section-42-1',
        heading: '42.1 Severability',
        paragraphs: [
          'If any provision of this Agreement is held invalid or unenforceable by a competent court or authority, that provision shall be narrowed or severed only to the minimum extent required, leaving all remaining terms in full force and effect.'
        ]
      },
      {
        id: 'section-42-2',
        heading: '42.2 No Implied Waiver',
        paragraphs: [
          'Any delay or omission by either party in enforcing a right or provision does not waive future enforcement. A waiver is effective only when expressly stated in writing for the specific instance identified.'
        ]
      },
      {
        id: 'section-42-3',
        heading: '42.3 Integration With Plan Terms and Policies',
        paragraphs: [
          'This Agreement, together with any expressly incorporated platform policy or live checkout plan terms, constitutes the complete framework governing the distribution relationship. If an express plan term conflicts with a general provision herein, that plan term controls solely as to the specific subject matter it addresses, to the extent lawful.'
        ]
      }
    ]
  },
  {
    number: 43,
    id: 'section-43-no-commercial-guarantee',
    title: 'No Guarantee of Commercial Results',
    subsections: [
      {
        id: 'section-43-1',
        heading: '43.1 Disclaimer of Commercial Outcomes',
        paragraphs: [
          'Naadferry makes no warranty or promise regarding stream volume, downloads, listener growth, algorithmic placement, playlist inclusion, or financial revenue.'
        ]
      },
      {
        id: 'section-43-2',
        heading: '43.2 Market and Platform Variables',
        paragraphs: [
          'Audience reception depends on numerous external factors outside Naadferry’s control, including listener taste, DSP recommendation algorithms, marketing execution, competitive releases, and territorial market demand.'
        ]
      },
      {
        id: 'section-43-3',
        heading: '43.3 Independent Promotional Responsibility',
        paragraphs: [
          'The Artist remains independently responsible for legitimate marketing strategy and must disregard any external third party claiming to guarantee streams or DSP placements.'
        ]
      }
    ]
  },
  {
    number: 44,
    id: 'section-44-digital-records',
    title: 'Interpretation of Digital Records',
    subsections: [
      {
        id: 'section-44-1',
        heading: '44.1 Evidentiary Use of Operational Logs',
        paragraphs: [
          'Platform timestamps, agreement acceptance records, ingestion histories, DSP delivery confirmations, and royalty transaction logs may be relied upon to administer the Service and evaluate disputes, subject to Indian evidentiary and data protection law.'
        ]
      },
      {
        id: 'section-44-2',
        heading: '44.2 Maintenance of Audit Trails',
        paragraphs: [
          'Naadferry maintains reasonable operational controls to preserve accurate records and corrects verified clerical or system errors with appropriate audit logs where supported.'
        ]
      },
      {
        id: 'section-44-3',
        heading: '44.3 Preservation of Formal Legal Requirements',
        paragraphs: [
          'Nothing in this Section dispenses with any formal execution, consent, notice, or evidentiary standard mandated by applicable law.'
        ]
      }
    ]
  },
  {
    number: 45,
    id: 'section-45-final-terms',
    title: 'Final Terms',
    subsections: [
      {
        id: 'section-45-1',
        heading: '45.1 Review Before Content Submission',
        paragraphs: [
          'Every Artist should read this Agreement carefully and retain a copy for reference before submitting Content. Do not upload or submit Content unless you clearly understand and accept the exclusive distribution appointment for covered Releases, the limited distribution license, the 90/10 revenue split, your third-party rights clearance responsibilities, and the takedown and 24-month renewal framework.'
        ]
      },
      {
        id: 'section-45-2',
        heading: '45.2 Inquiries and Legal Notices',
        paragraphs: [
          'Questions or legal notices concerning this Agreement may be directed to legal@naadferry.online or sent to the registered address in Section 1. Please include your registered Artist account email and any relevant Release details so Naadferry can identify your inquiry promptly.'
        ]
      },
      {
        id: 'section-45-3',
        heading: '45.3 Governing Record of Acceptance',
        paragraphs: [
          'This public webpage sets out Naadferry’s current public Music Distribution Agreement (Version 1.0). The binding agreement governing any specific Artist relationship is the version formally accepted through the authenticated Artist Dashboard records, together with applicable Indian law.'
        ]
      }
    ]
  }
];
