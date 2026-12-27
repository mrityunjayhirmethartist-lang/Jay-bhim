import React, { useEffect } from 'react';
import { useRouter } from '../../context/RouterContext';
import { SEO_LANDING_PAGES } from '../../data/seoLandingPagesData';
import { BLOGS_DATA } from '../../data/blogsData';
import { FAQS_DATA } from '../../data/faqsData';
import { resolveSuperAdminRoute } from '../admin/superAdminRoutes';

const CANONICAL_BASE_URL = 'https://naadferry.online';
const OFFICIAL_LOGO_URL = `${CANONICAL_BASE_URL}/logo.png`;

interface RouteSeoConfig {
  title: string;
  description: string;
  canonicalPath?: string;
  noindex?: boolean;
  structuredData?: Record<string, unknown> | null;
}

const PRIVATE_PREFIXES = [
  '/dashboard',
  '/admin',
  '/super-admin',
  '/checkout',
];

const PRIVATE_EXACT_PATHS = new Set([
  '/login',
  '/signup',
  '/verify-otp',
  '/forgot-password',
]);

function normalizePath(rawPath: string): string {
  const clean = (rawPath || '/').split('?')[0].split('#')[0] || '/';
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean;
}

function buildBreadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${CANONICAL_BASE_URL}${item.path === '/' ? '/' : item.path}`,
    })),
  };
}

function buildWebPageSchema(params: {
  path: string;
  title: string;
  description: string;
  type?: 'WebPage' | 'AboutPage' | 'ContactPage' | 'CollectionPage';
}) {
  const url = `${CANONICAL_BASE_URL}${params.path === '/' ? '/' : params.path}`;
  return {
    '@type': params.type || 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: params.title,
    description: params.description,
    inLanguage: 'en-IN',
    isPartOf: {
      '@id': `${CANONICAL_BASE_URL}/#website`,
    },
    about: {
      '@id': `${CANONICAL_BASE_URL}/#organization`,
    },
  };
}

function getSeoForPath(cleanPath: string): RouteSeoConfig {
  if (
    PRIVATE_EXACT_PATHS.has(cleanPath) ||
    PRIVATE_PREFIXES.some((prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`))
  ) {
    if (cleanPath.startsWith('/super-admin')) {
      const title =
        cleanPath === '/super-admin/login'
          ? 'Super Admin Login | Naadferry Music Distribution'
          : resolveSuperAdminRoute(cleanPath).pageTitle;
      return {
        title,
        description: 'Restricted administrative console for Naadferry Music Distribution operations.',
        noindex: true,
        structuredData: null,
      };
    }
    if (cleanPath.startsWith('/admin')) {
      return {
        title: 'Admin Console | Naadferry Music Distribution',
        description: 'Restricted label administration portal for Naadferry Music Distribution.',
        noindex: true,
        structuredData: null,
      };
    }
    if (cleanPath.startsWith('/dashboard')) {
      return {
        title: 'Artist Dashboard | Naadferry Music Distribution',
        description: 'Private workspace for managing releases, royalties, smart links, and payouts.',
        noindex: true,
        structuredData: null,
      };
    }
    if (cleanPath === '/login') {
      return {
        title: 'Artist Login | Naadferry Music Distribution',
        description: 'Sign in to your Naadferry Music Distribution artist or label dashboard.',
        noindex: true,
        structuredData: null,
      };
    }
    if (cleanPath === '/signup') {
      return {
        title: 'Artist Registration | Naadferry Music Distribution',
        description: 'Create your Naadferry Music Distribution artist or independent label account.',
        noindex: true,
        structuredData: null,
      };
    }
    return {
      title: 'Account Portal | Naadferry Music Distribution',
      description: 'Secure account and checkout portal for Naadferry Music Distribution.',
      noindex: true,
      structuredData: null,
    };
  }

  // Dedicated SEO Landing Pages (WebPage + Service + BreadcrumbList + FAQPage Schema)
  const landing = SEO_LANDING_PAGES[cleanPath];
  if (landing) {
    return {
      title: landing.seoTitle,
      description: landing.metaDescription,
      canonicalPath: landing.slug,
      structuredData: {
        '@context': 'https://schema.org',
        '@graph': [
          buildWebPageSchema({
            path: landing.slug,
            title: landing.seoTitle,
            description: landing.metaDescription,
          }),
          {
            '@type': 'Service',
            name: landing.serviceName,
            serviceType: landing.serviceType,
            description: landing.metaDescription,
            url: `${CANONICAL_BASE_URL}${landing.slug}`,
            areaServed: {
              '@type': 'Country',
              name: 'India',
            },
            provider: {
              '@type': 'Organization',
              '@id': `${CANONICAL_BASE_URL}/#organization`,
              name: 'Naadferry Music Distribution',
              url: `${CANONICAL_BASE_URL}/`,
            },
          },
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Services', path: '/services' },
            { name: landing.serviceName, path: landing.slug },
          ]),
          {
            '@type': 'FAQPage',
            mainEntity: landing.faqs.map((faq) => ({
              '@type': 'Question',
              name: faq.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: faq.answer,
              },
            })),
          },
        ],
      },
    };
  }

  // Individual Blog Article Route (/blogs/:slug)
  if (cleanPath.startsWith('/blogs/')) {
    const slug = cleanPath.replace(/^\/blogs\//, '').split('/')[0];
    const article = BLOGS_DATA.find((a) => a.slug === slug);
    if (article) {
      const articlePath = `/blogs/${article.slug}`;
      const title = `${article.title.slice(0, 48)} | Naadferry`;
      const description = article.excerpt.slice(0, 158);
      return {
        title,
        description,
        canonicalPath: articlePath,
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({
              path: articlePath,
              title,
              description,
            }),
            {
              '@type': 'Article',
              headline: article.title,
              description: article.excerpt,
              author: {
                '@type': 'Organization',
                name: article.author,
              },
              publisher: {
                '@type': 'Organization',
                '@id': `${CANONICAL_BASE_URL}/#organization`,
                name: 'Naadferry Music Distribution',
                logo: {
                  '@type': 'ImageObject',
                  url: OFFICIAL_LOGO_URL,
                  width: 512,
                  height: 512,
                },
              },
              mainEntityOfPage: `${CANONICAL_BASE_URL}${articlePath}`,
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Blogs', path: '/blogs' },
              { name: article.title, path: articlePath },
            ]),
          ],
        },
      };
    }
  }

  if (cleanPath.startsWith('/link/')) {
    return {
      title: 'Listen Now | Naadferry Music Distribution',
      description: 'Stream official releases distributed by Naadferry Music Distribution across Spotify, Apple Music, YouTube Music, and more.',
      canonicalPath: cleanPath,
      structuredData: null,
    };
  }

  switch (cleanPath) {
    case '/services': {
      const title = 'Music Distribution Services | Naadferry';
      const description = 'Global streaming delivery, free ISRC & UPC codes, catalog management, and transparent INR royalty reporting by Naadferry Music Distribution.';
      return {
        title,
        description,
        canonicalPath: '/services',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({ path: '/services', title, description }),
            {
              '@type': 'Service',
              name: 'Naadferry Music Distribution Services',
              serviceType: 'Digital Music Distribution & Label Administration',
              areaServed: 'Worldwide',
              provider: {
                '@type': 'Organization',
                '@id': `${CANONICAL_BASE_URL}/#organization`,
                name: 'Naadferry Music Distribution',
              },
              url: `${CANONICAL_BASE_URL}/services`,
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Services', path: '/services' },
            ]),
          ],
        },
      };
    }
    case '/pricing': {
      const title = 'Pricing Plans (INR) | Naadferry Music Distribution';
      const description = 'Compare ₹20 single, ₹50 EP/album, monthly, and annual music distribution plans with direct INR payouts on Naadferry Music Distribution.';
      return {
        title,
        description,
        canonicalPath: '/pricing',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({ path: '/pricing', title, description }),
            {
              '@type': 'Service',
              name: 'Naadferry Music Distribution Pricing Plans',
              serviceType: 'Digital Music Distribution',
              provider: {
                '@type': 'Organization',
                '@id': `${CANONICAL_BASE_URL}/#organization`,
                name: 'Naadferry Music Distribution',
              },
              url: `${CANONICAL_BASE_URL}/pricing`,
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Pricing', path: '/pricing' },
            ]),
          ],
        },
      };
    }
    case '/blogs': {
      const title = 'Music Distribution Guides | Naadferry';
      const description = 'Original guides on Spotify & YouTube distribution, Indian royalty payouts, mastering QC, and ISRC/UPC codes from Naadferry Music Distribution.';
      return {
        title,
        description,
        canonicalPath: '/blogs',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({
              path: '/blogs',
              title,
              description,
              type: 'CollectionPage',
            }),
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Blogs', path: '/blogs' },
            ]),
          ],
        },
      };
    }
    case '/about': {
      const title = 'About Naadferry Music Distribution';
      const description = 'Learn how Naadferry Music Distribution empowers independent Indian artists and labels with 100% copyright retention and clear INR payouts.';
      return {
        title,
        description,
        canonicalPath: '/about',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({
              path: '/about',
              title,
              description,
              type: 'AboutPage',
            }),
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'About', path: '/about' },
            ]),
          ],
        },
      };
    }
    case '/contact': {
      const title = 'Contact Us | Naadferry Music Distribution';
      const description = 'Contact Naadferry Music Distribution at support@naadferry.online or browse our departmental email directory for release support, label onboarding, royalty questions, and copyright inquiries.';
      return {
        title,
        description,
        canonicalPath: '/contact',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({
              path: '/contact',
              title,
              description,
              type: 'ContactPage',
            }),
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Contact', path: '/contact' },
            ]),
          ],
        },
      };
    }
    case '/terms': {
      const title = 'Terms & Conditions | Naadferry Music Distribution';
      const description = 'Review the Terms and Conditions for music distribution and artist accounts on Naadferry Music Distribution.';
      return {
        title,
        description,
        canonicalPath: '/terms',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({ path: '/terms', title, description }),
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Terms & Conditions', path: '/terms' },
            ]),
          ],
        },
      };
    }
    case '/privacy-policy':
    case '/privacy': {
      const title = 'Privacy Policy | Naadferry Music Distribution';
      const description = 'Read the official Privacy Policy explaining how Naadferry Music Distribution collects, uses, and protects user information.';
      return {
        title,
        description,
        // Consolidate duplicate /privacy alias to canonical /privacy-policy
        canonicalPath: '/privacy-policy',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({ path: '/privacy-policy', title, description }),
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Privacy Policy', path: '/privacy-policy' },
            ]),
          ],
        },
      };
    }
    case '/refund-policy': {
      const title = 'Refund Policy | Naadferry Music Distribution';
      const description = 'Understand release fee and subscription refund policies for Naadferry Music Distribution plans.';
      return {
        title,
        description,
        canonicalPath: '/refund-policy',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({ path: '/refund-policy', title, description }),
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Refund Policy', path: '/refund-policy' },
            ]),
          ],
        },
      };
    }
    case '/cancellation-policy': {
      const title = 'Cancellation Policy | Naadferry Music Distribution';
      const description = 'Learn how subscription cancellations and catalog retention work at Naadferry Music Distribution.';
      return {
        title,
        description,
        canonicalPath: '/cancellation-policy',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({ path: '/cancellation-policy', title, description }),
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Cancellation Policy', path: '/cancellation-policy' },
            ]),
          ],
        },
      };
    }
    case '/distribution-agreement': {
      const title = 'Distribution Agreement | Naadferry';
      const description = 'Read the non-exclusive Naadferry Music Distribution agreement confirming 100% artist master copyright ownership.';
      return {
        title,
        description,
        canonicalPath: '/distribution-agreement',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({ path: '/distribution-agreement', title, description }),
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Distribution Agreement', path: '/distribution-agreement' },
            ]),
          ],
        },
      };
    }
    case '/music-distribution-agreement': {
      const title = 'Music Distribution Agreement | Naadferry';
      const description =
        'Read the Naadferry Music Distribution Agreement, including distribution rights, artist responsibilities, royalties, payments, release policies and legal terms.';
      return {
        title,
        description,
        canonicalPath: '/music-distribution-agreement',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({ path: '/music-distribution-agreement', title, description }),
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Music Distribution Agreement', path: '/music-distribution-agreement' },
            ]),
          ],
        },
      };
    }
    case '/':
    default: {
      const title = 'Naadferry Music Distribution – Digital Music Distribution';
      const description = 'Distribute music globally from India with Naadferry Music Distribution. INR plans from ₹20, free ISRC & UPC codes, and IMPS/UPI royalty payouts.';
      return {
        title,
        description,
        canonicalPath: '/',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildWebPageSchema({ path: '/', title, description }),
            {
              '@type': 'FAQPage',
              mainEntity: FAQS_DATA.slice(0, 6).map((faq) => ({
                '@type': 'Question',
                name: faq.question,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: faq.answer,
                },
              })),
            },
          ],
        },
      };
    }
  }
}

function upsertMetaTag(attribute: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attribute}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonicalLink(url: string | null) {
  let canonicalEl = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!url) {
    if (canonicalEl) {
      canonicalEl.remove();
    }
    return;
  }
  if (!canonicalEl) {
    canonicalEl = document.createElement('link');
    canonicalEl.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalEl);
  }
  canonicalEl.setAttribute('href', url);
}

function setRouteStructuredData(data: Record<string, unknown> | null | undefined) {
  const existing = document.head.querySelector('script[data-seo-ld="route"]');
  if (!data) {
    if (existing) existing.remove();
    return;
  }
  const scriptEl = (existing as HTMLScriptElement | null) || document.createElement('script');
  scriptEl.type = 'application/ld+json';
  scriptEl.setAttribute('data-seo-ld', 'route');
  scriptEl.textContent = JSON.stringify(data);
  if (!existing) {
    document.head.appendChild(scriptEl);
  }
}

export const SeoHead: React.FC = () => {
  const { path } = useRouter();

  useEffect(() => {
    const cleanPath = normalizePath(path);
    const seo = getSeoForPath(cleanPath);
    const targetPath = seo.canonicalPath || cleanPath;
    const canonicalUrl = seo.noindex
      ? null
      : `${CANONICAL_BASE_URL}${targetPath === '/' ? '/' : targetPath}`;

    document.title = seo.title;
    upsertMetaTag('name', 'description', seo.description);
    upsertMetaTag('name', 'robots', seo.noindex ? 'noindex, nofollow' : 'index, follow');
    upsertMetaTag('name', 'googlebot', seo.noindex ? 'noindex, nofollow' : 'index, follow');

    upsertMetaTag('property', 'og:site_name', 'Naadferry Music Distribution');
    upsertMetaTag('property', 'og:locale', 'en_IN');
    upsertMetaTag('property', 'og:title', seo.title);
    upsertMetaTag('property', 'og:description', seo.description);
    upsertMetaTag('property', 'og:url', canonicalUrl || `${CANONICAL_BASE_URL}/`);
    upsertMetaTag('property', 'og:image', OFFICIAL_LOGO_URL);
    upsertMetaTag('property', 'og:image:alt', 'Naadferry Music Distribution Official Logo');

    upsertMetaTag('name', 'twitter:url', canonicalUrl || `${CANONICAL_BASE_URL}/`);
    upsertMetaTag('name', 'twitter:title', seo.title);
    upsertMetaTag('name', 'twitter:description', seo.description);
    upsertMetaTag('name', 'twitter:image', OFFICIAL_LOGO_URL);
    upsertMetaTag('name', 'twitter:image:alt', 'Naadferry Music Distribution Official Logo');

    setCanonicalLink(canonicalUrl);
    setRouteStructuredData(seo.structuredData);
  }, [path]);

  return null;
};
