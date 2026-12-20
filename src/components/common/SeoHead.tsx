import React, { useEffect } from 'react';
import { useRouter } from '../../context/RouterContext';
import { SEO_LANDING_PAGES } from '../../data/seoLandingPagesData';
import { BLOGS_DATA } from '../../data/blogsData';
import { FAQS_DATA } from '../../data/faqsData';

const CANONICAL_BASE_URL = 'https://rudraatmamusicdistribution.online';

interface RouteSeoConfig {
  title: string;
  description: string;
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

function getSeoForPath(cleanPath: string): RouteSeoConfig {
  if (PRIVATE_EXACT_PATHS.has(cleanPath) || PRIVATE_PREFIXES.some((prefix) => cleanPath.startsWith(prefix))) {
    if (cleanPath.startsWith('/super-admin')) {
      return {
        title: 'Super Admin Portal | RUDRAATMAA Music Distribution',
        description: 'Restricted administrative console for RUDRAATMAA Music Distribution operations.',
        noindex: true,
        structuredData: null,
      };
    }
    if (cleanPath.startsWith('/admin')) {
      return {
        title: 'Admin Console | RUDRAATMAA Music Distribution',
        description: 'Restricted label administration portal for RUDRAATMAA Music Distribution.',
        noindex: true,
        structuredData: null,
      };
    }
    if (cleanPath.startsWith('/dashboard')) {
      return {
        title: 'Artist Dashboard | RUDRAATMAA Music Distribution',
        description: 'Manage music releases, royalties, smart links, and artist payouts in RUDRAATMAA Music Distribution.',
        noindex: true,
        structuredData: null,
      };
    }
    return {
      title: 'Account Portal | RUDRAATMAA Music Distribution',
      description: 'Secure account and checkout portal for RUDRAATMAA Music Distribution.',
      noindex: true,
      structuredData: null,
    };
  }

  // Dedicated SEO Landing Pages (Service + BreadcrumbList + FAQPage Schema)
  const landing = SEO_LANDING_PAGES[cleanPath];
  if (landing) {
    return {
      title: landing.seoTitle,
      description: landing.metaDescription,
      structuredData: {
        '@context': 'https://schema.org',
        '@graph': [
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
              name: 'RUDRAATMAA Music Distribution',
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
      return {
        title: `${article.title.slice(0, 48)} | RUDRAATMAA`,
        description: article.excerpt.slice(0, 158),
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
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
                name: 'RUDRAATMAA Music Distribution',
                logo: {
                  '@type': 'ImageObject',
                  url: `${CANONICAL_BASE_URL}/assets/aistudio/1797715536149_029539ef.png`,
                },
              },
              mainEntityOfPage: `${CANONICAL_BASE_URL}/blogs/${article.slug}`,
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Blogs', path: '/blogs' },
              { name: article.title, path: `/blogs/${article.slug}` },
            ]),
          ],
        },
      };
    }
  }

  if (cleanPath.startsWith('/link/')) {
    return {
      title: 'Listen Now – Smart Link | RUDRAATMAA Music Distribution',
      description: 'Stream official releases distributed by RUDRAATMAA Music Distribution across Spotify, Apple Music, YouTube Music, and more.',
      structuredData: null,
    };
  }

  switch (cleanPath) {
    case '/services':
      return {
        title: 'Distribution Services | RUDRAATMAA Music Distribution',
        description: 'Explore global streaming delivery, RUDRAATMAA Music Distribution label tools, free ISRC & UPC codes, and royalty reporting.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Service',
              name: 'RUDRAATMAA Music Distribution Services',
              serviceType: 'Music Distribution & Label Administration',
              areaServed: 'Worldwide',
              provider: {
                '@type': 'Organization',
                '@id': `${CANONICAL_BASE_URL}/#organization`,
                name: 'RUDRAATMAA Music Distribution',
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
    case '/pricing':
      return {
        title: 'Pricing Plans (INR) | RUDRAATMAA Music Distribution',
        description: 'Compare transparent ₹20 single, ₹50 EP/album, monthly, and annual plans with direct INR payouts on RUDRAATMAA Music Distribution.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Service',
              name: 'RUDRAATMAA Music Distribution Pricing Plans',
              serviceType: 'Digital Music Distribution',
              provider: {
                '@type': 'Organization',
                '@id': `${CANONICAL_BASE_URL}/#organization`,
                name: 'RUDRAATMAA Music Distribution',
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
    case '/blogs':
      return {
        title: 'Music Distribution Guides | RUDRAATMAA Music Distribution',
        description: 'Read original guides on Spotify & YouTube distribution, Indian royalty payouts, mastering QC, and ISRC/UPC codes from RUDRAATMAA Music Distribution.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'CollectionPage',
              name: 'RUDRAATMAA Music Distribution Knowledge Base',
              url: `${CANONICAL_BASE_URL}/blogs`,
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Blogs', path: '/blogs' },
            ]),
          ],
        },
      };
    case '/about':
      return {
        title: 'About RUDRAATMAA Music Distribution',
        description: 'Learn how RUDRAATMAA Music Distribution empowers Indian artists and independent record labels with 100% copyright retention and clear payouts.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'About', path: '/about' },
            ]),
          ],
        },
      };
    case '/contact':
      return {
        title: 'Contact Artist Desk | RUDRAATMAA Music Distribution',
        description: 'Reach the RUDRAATMAA Music Distribution desk for release support, Indian label onboarding, royalty inquiries, and metadata assistance.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Contact', path: '/contact' },
            ]),
          ],
        },
      };
    case '/signup':
      return {
        title: 'Artist Registration | RUDRAATMAA Music Distribution',
        description: 'Create your RUDRAATMAA Music Distribution artist or independent label account to release music to Spotify, Apple Music, YouTube Music, and more.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Artist Registration', path: '/signup' },
            ]),
          ],
        },
      };
    case '/login':
      return {
        title: 'Artist Login | RUDRAATMAA Music Distribution',
        description: 'Sign in to your RUDRAATMAA Music Distribution artist or label dashboard to manage releases, analytics, and royalty payouts.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Artist Login', path: '/login' },
            ]),
          ],
        },
      };
    case '/terms':
      return {
        title: 'Terms & Conditions | RUDRAATMAA Music Distribution',
        description: 'Review the Terms and Conditions for music distribution and artist accounts on RUDRAATMAA Music Distribution.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [buildBreadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Terms & Conditions', path: '/terms' }])],
        },
      };
    case '/privacy-policy':
    case '/privacy':
      return {
        title: 'Privacy Policy | RUDRAATMAA Music Distribution',
        description: 'RUDRAATMAA Music Distribution Privacy Policy effective September 2026.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [buildBreadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Privacy Policy', path: '/privacy-policy' }])],
        },
      };
    case '/refund-policy':
      return {
        title: 'Refund Policy | RUDRAATMAA Music Distribution',
        description: 'Understand release fee and subscription refund policies for RUDRAATMAA Music Distribution plans.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [buildBreadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Refund Policy', path: '/refund-policy' }])],
        },
      };
    case '/cancellation-policy':
      return {
        title: 'Cancellation Policy | RUDRAATMAA Music Distribution',
        description: 'Learn how subscription cancellations and catalog retention work at RUDRAATMAA Music Distribution.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [buildBreadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Cancellation Policy', path: '/cancellation-policy' }])],
        },
      };
    case '/distribution-agreement':
      return {
        title: 'Distribution Agreement | RUDRAATMAA Music Distribution',
        description: 'Read the non-exclusive RUDRAATMAA Music Distribution agreement confirming 100% artist master copyright ownership.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [buildBreadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Distribution Agreement', path: '/distribution-agreement' }])],
        },
      };
    case '/':
    default:
      return {
        title: 'RUDRAATMAA Music Distribution – Official Music Distribution & Artist Platform',
        description: 'Distribute music globally from India with RUDRAATMAA Music Distribution. Affordable INR plans from ₹20, free ISRC & UPC codes, and IMPS/UPI royalty payouts.',
        structuredData: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Service',
              name: 'RUDRAATMAA Music Distribution',
              serviceType: 'Online Music Distribution Platform',
              areaServed: {
                '@type': 'Country',
                name: 'India',
              },
              provider: {
                '@type': 'Organization',
                '@id': `${CANONICAL_BASE_URL}/#organization`,
                name: 'RUDRAATMAA Music Distribution',
              },
              url: `${CANONICAL_BASE_URL}/`,
            },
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
    const canonicalUrl = seo.noindex
      ? null
      : `${CANONICAL_BASE_URL}${cleanPath === '/' ? '/' : cleanPath}`;

    document.title = seo.title;
    upsertMetaTag('name', 'description', seo.description);
    upsertMetaTag('name', 'robots', seo.noindex ? 'noindex, nofollow' : 'index, follow');
    upsertMetaTag('name', 'googlebot', seo.noindex ? 'noindex, nofollow' : 'index, follow');

    upsertMetaTag('property', 'og:site_name', 'RUDRAATMAA Music Distribution');
    upsertMetaTag('property', 'og:title', seo.title);
    upsertMetaTag('property', 'og:description', seo.description);
    upsertMetaTag('property', 'og:url', canonicalUrl || `${CANONICAL_BASE_URL}/`);

    upsertMetaTag('name', 'twitter:title', seo.title);
    upsertMetaTag('name', 'twitter:description', seo.description);

    setCanonicalLink(canonicalUrl);
    setRouteStructuredData(seo.structuredData);
  }, [path]);

  return null;
};
