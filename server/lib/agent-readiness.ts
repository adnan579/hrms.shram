/**
 * Agent-Readiness & Structured Discovery Utilities for Shramkart (shramkart.com)
 *
 * Implements:
 * - Rich Schema.org JSON-LD (@graph with Organization, EmploymentAgency/LocalBusiness, WebSite, WebApplication, FAQPage)
 * - /llms.txt generation following the llms.txt standard
 * - Markdown content negotiation (Accept: text/markdown) for low-token agent ingestion
 * - SEP-1649 MCP Server Card (/.well-known/mcp/server-card.json)
 */

export function resolveSiteOrigin(
  hostHeader?: string | null,
  protoHeader?: string | null,
): string {
  const host = (hostHeader ?? '').trim().replace(/\/$/, '');
  const isLocal =
    host.startsWith('localhost') || host.startsWith('127.0.0.1');
  if (host && !isLocal) {
    const proto = protoHeader?.trim() || 'https';
    return `${proto}://${host}`;
  }
  const configured = process.env.APP_URL?.trim().replace(/\/$/, '');
  if (configured) return configured;
  if (host) {
    const proto = protoHeader?.trim() || 'http';
    return `${proto}://${host}`;
  }
  return 'https://shramkart.com';
}

export function getPublicContactDetails() {
  const email =
    (
      process.env.NEXT_PUBLIC_GRIEVANCE_EMAIL ??
      process.env.VITE_GRIEVANCE_EMAIL ??
      ''
    ).trim() || 'grievance@shramkart.com';
  const telephone =
    (
      process.env.NEXT_PUBLIC_HELPLINE ??
      process.env.VITE_HELPLINE ??
      ''
    ).trim() || '+91-1800-120-7472';
  const officerName =
    (
      process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME ??
      process.env.VITE_GRIEVANCE_OFFICER_NAME ??
      ''
    ).trim() || 'DPDP Grievance Officer, Shramkart India';
  const address =
    (
      process.env.NEXT_PUBLIC_COMPANY_ADDRESS ??
      process.env.VITE_COMPANY_ADDRESS ??
      ''
    ).trim() || 'Chakan MIDC Phase II, Pune, Maharashtra 410501, India';

  return { email, telephone, officerName, address };
}

export const EXTERNAL_SAME_AS_PROFILES = [
  'https://www.linkedin.com/company/shramkart',
  'https://x.com/shramkart',
  'https://github.com/adnan579/hrms.shram',
  'https://hrms.shramkart.com',
];

export function buildShramkartJsonLd(baseUrl = 'https://shramkart.com') {
  const cleanBase = baseUrl.replace(/\/$/, '') || 'https://shramkart.com';
  const contact = getPublicContactDetails();

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${cleanBase}/#organization`,
        name: 'Shramkart',
        legalName: 'Shramkart India',
        url: `${cleanBase}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${cleanBase}/icon.svg`,
        },
        description:
          'Direct Hands for Indian Industry. Zero Middlemen. 100% Fair Pay. Two-way blue and grey-collar workforce marketplace connecting verified Indian manufacturing plants directly with ITI technicians, machine operators, and factory workers.',
        email: contact.email,
        telephone: contact.telephone,
        address: {
          '@type': 'PostalAddress',
          streetAddress: contact.address,
          addressLocality: 'Pune',
          addressRegion: 'Maharashtra',
          postalCode: '410501',
          addressCountry: 'IN',
        },
        contactPoint: [
          {
            '@type': 'ContactPoint',
            contactType: 'customer support',
            email: contact.email,
            telephone: contact.telephone,
            areaServed: 'IN',
            availableLanguage: ['en', 'hi', 'mr', 'ta', 'gu'],
          },
          {
            '@type': 'ContactPoint',
            contactType: 'grievance officer',
            name: contact.officerName,
            email: contact.email,
            telephone: contact.telephone,
            areaServed: 'IN',
            availableLanguage: ['en', 'hi'],
          },
        ],
        sameAs: EXTERNAL_SAME_AS_PROFILES,
      },
      {
        '@type': ['EmploymentAgency', 'LocalBusiness'],
        '@id': `${cleanBase}/#localbusiness`,
        name: 'Shramkart Industrial Workforce Marketplace',
        url: `${cleanBase}/`,
        image: `${cleanBase}/icon.svg`,
        telephone: contact.telephone,
        email: contact.email,
        priceRange: '₹0 for workers',
        address: {
          '@type': 'PostalAddress',
          streetAddress: contact.address,
          addressLocality: 'Pune',
          addressRegion: 'Maharashtra',
          postalCode: '410501',
          addressCountry: 'IN',
        },
        areaServed: {
          '@type': 'Country',
          name: 'India',
        },
        parentOrganization: {
          '@id': `${cleanBase}/#organization`,
        },
        sameAs: EXTERNAL_SAME_AS_PROFILES,
      },
      {
        '@type': 'WebSite',
        '@id': `${cleanBase}/#website`,
        url: `${cleanBase}/`,
        name: 'Shramkart — Direct Hands for Indian Industry',
        description:
          'Verified manufacturing jobs, ITI technician hiring, take-home salary transparency, and 2026 Indian Labour Code compliant workforce management.',
        publisher: {
          '@id': `${cleanBase}/#organization`,
        },
        inLanguage: ['en-IN', 'hi-IN', 'mr-IN', 'ta-IN', 'gu-IN'],
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${cleanBase}/jobs?hub={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'WebApplication',
        '@id': `${cleanBase}/#webapp`,
        name: 'Shramkart & HRSHRAM',
        url: `${cleanBase}/`,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'All',
        description:
          'Direct blue-collar & ITI technician recruitment marketplace with integrated 2026 Indian Labour Code HRMS and payroll engine.',
        provider: {
          '@id': `${cleanBase}/#organization`,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'INR',
          description:
            '100% free job applications and digital offer letters for workers; free job postings for GSTIN-verified factories.',
        },
      },
      {
        '@type': 'FAQPage',
        '@id': `${cleanBase}/#faq`,
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Does it cost anything for workers?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. Registering, applying and accepting offers are 100% free. Nobody on Shramkart is allowed to ask a worker for money.',
            },
          },
          {
            '@type': 'Question',
            name: 'Do I need an ITI certificate?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. Helper, packer and loader jobs do not need one. If you have an ITI/NCVT certificate, add it and our team checks it, which helps factories trust your profile.',
            },
          },
          {
            '@type': 'Question',
            name: 'How do I know a factory is real?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'A factory’s jobs are shown only after our team verifies its GSTIN. Jobs from unchecked factories stay hidden.',
            },
          },
          {
            '@type': 'Question',
            name: 'Someone asked me for a fee. What do I do?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Do not pay. Use the Report Unfair Fee Demand tool on Shramkart and our compliance team will investigate immediately. You can report without logging in.',
            },
          },
          {
            '@type': 'Question',
            name: 'What does it cost a factory?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Posting jobs is free. Contacting a worker directly uses one credit. Newly verified factories receive welcome credits.',
            },
          },
        ],
      },
    ],
  };
}

export function buildLlmsTxt(baseUrl = 'https://shramkart.com'): string {
  const cleanBase = baseUrl.replace(/\/$/, '') || 'https://shramkart.com';
  const contact = getPublicContactDetails();

  return [
    '# Shramkart — Direct Hands for Indian Industry',
    '',
    '> Shramkart is a two-way blue and grey-collar workforce marketplace in India connecting GSTIN-verified manufacturing units directly with ITI/NCVT technicians, CNC/VMC operators, welders, fitters, electricians, and factory helpers—with zero middlemen, 100% transparent take-home pay, DPDP Act 2023 privacy controls, and an integrated 2026 Indian Labour Code HRMS & payroll suite (HRSHRAM).',
    '',
    '## Key Principles',
    '',
    '- **100% Free for Workers**: Workers never pay registration, placement, or commission fees. Any fee demand can be reported anonymously.',
    '- **Verified Factories Only**: Employer job postings go live only after GSTIN verification.',
    '- **Transparent In-Hand Pay**: Every listing publishes monthly take-home salary, gross salary, overtime hourly rate (2x statutory rate), shift pattern, and facility perks (hostel, mess, bus transport).',
    '- **Multilingual & Voice-First**: Available in English (`en`), Hindi (`hi`), Marathi (`mr`), Tamil (`ta`), and Gujarati (`gu`).',
    '- **DPDP Act 2023 Compliant**: Explicit consent ledger, right to data export, right to erasure, and grievance redressal.',
    '',
    '## Core Pages',
    '',
    `- [Home](${cleanBase}/): Dual-lane entry point for job seekers and factory employers, live statistics, salary comparison, and FAQs.`,
    `- [Manufacturing Jobs Feed](${cleanBase}/jobs): Browse verified factory openings, ITI certificate roles (\`?mode=iti\`), and campus hiring drives (\`?mode=drives\`) filtered by industrial hub or state.`,
    `- [For Employers & Factories](${cleanBase}/employers): Direct factory hiring overview, GSTIN verification workflow, and candidate directory pitch.`,
    `- [About Shramkart](${cleanBase}/about): Mission, anti-middleman charter, verification standards, and platform transparency.`,
    `- [Privacy Policy](${cleanBase}/privacy): Digital Personal Data Protection Act (DPDP 2023) privacy notice, data retention, and worker rights.`,
    `- [Terms of Use](${cleanBase}/terms): Platform terms for workers and verified manufacturing employers.`,
    `- [HRSHRAM Enterprise HRMS & Payroll](https://hrms.shramkart.com): Multi-plant attendance, geofenced QR gate kiosk, AES-256-GCM PII vault, and 2026 Indian Labour Code statutory payroll (EPFO ECR, ESIC, PT, LWF, OSH Form VIII, Tally XML).`,
    '',
    '## Agent & Machine Interfaces',
    '',
    `- [Sitemap XML](${cleanBase}/sitemap.xml): Canonical list of public pages and active job listings with \`<lastmod>\` timestamps.`,
    `- [MCP Server Card (SEP-1649)](${cleanBase}/.well-known/mcp/server-card.json): Model Context Protocol discovery document describing available tools and endpoints.`,
    `- [MCP JSON-RPC Endpoint](${cleanBase}/api/mcp): Streamable HTTP Model Context Protocol endpoint for querying jobs and calculating 2026 Labour Code take-home pay.`,
    `- [Public Jobs API](${cleanBase}/api/jobs): JSON endpoint returning active verified manufacturing job listings.`,
    `- [Health Check](${cleanBase}/api/health): System status endpoint.`,
    '',
    '## Contact & Grievance Redressal',
    '',
    `- **Grievance Officer**: ${contact.officerName}`,
    `- **Email**: ${contact.email}`,
    `- **Helpline**: ${contact.telephone}`,
    `- **Address**: ${contact.address}`,
    '',
  ].join('\n');
}

export function buildPageMarkdown(
  pathname: string,
  baseUrl = 'https://shramkart.com',
): string {
  const cleanBase = baseUrl.replace(/\/$/, '') || 'https://shramkart.com';
  const contact = getPublicContactDetails();
  const normalizedPath = pathname.replace(/\/$/, '') || '/';

  if (normalizedPath === '/about') {
    return [
      '# About Shramkart — Direct Hands for Indian Industry',
      '',
      `Canonical URL: ${cleanBase}/about`,
      '',
      '## Mission',
      'Shramkart connects skilled ITI technicians, machine operators, and factory helpers directly with GSTIN-verified manufacturing plants across India. We eliminate labour contractor cuts, verbal wage promises, and unlawful placement fees.',
      '',
      '## How Verification Works',
      '1. **Factory GSTIN Verification**: Every employer is verified before any job listing is shown to workers.',
      '2. **Upfront Wage Breakdown**: Every job specifies monthly in-hand salary, gross pay, statutory EPF/ESIC deductions, overtime hourly rate, shift length, and hostel/mess facilities.',
      '3. **Written Digital Offer Letters**: Workers receive tamper-evident digital offer letters before relocating or joining.',
      '',
      '## Navigation & Legal Links',
      `- [Home](${cleanBase}/)`,
      `- [Browse Manufacturing Jobs](${cleanBase}/jobs)`,
      `- [Hire Factory Talent](${cleanBase}/employers)`,
      `- [Privacy Notice (DPDP Act 2023)](${cleanBase}/privacy)`,
      `- [Terms of Use](${cleanBase}/terms)`,
      '',
      '## Contact & Grievance Officer',
      `- Email: [${contact.email}](mailto:${contact.email})`,
      `- Helpline: [${contact.telephone}](tel:${contact.telephone.replace(/\s+/g, '')})`,
      `- Address: ${contact.address}`,
      '',
    ].join('\n');
  }

  if (normalizedPath === '/jobs') {
    return [
      '# Verified Manufacturing Jobs & ITI Campus Drives | Shramkart',
      '',
      `Canonical URL: ${cleanBase}/jobs`,
      '',
      'Browse active manufacturing jobs from GSTIN-verified factories across Indian industrial corridors (Chakan MIDC Pune, Sanand GIDC Ahmedabad, Sriperumbudur Chennai, Manesar Gurugram, Peenya Bengaluru, Pithampur Indore, Aurangabad, Nashik, and Coimbatore).',
      '',
      '## Query Parameters & Filters',
      `- \`GET ${cleanBase}/jobs?hub=<city_or_state>\`: Filter jobs by industrial hub, city, or state.`,
      `- \`GET ${cleanBase}/jobs?mode=iti\`: Filter roles requiring verified ITI / NCVT trade certificates.`,
      `- \`GET ${cleanBase}/jobs?mode=drives\`: List upcoming ITI campus recruitment drives.`,
      `- \`GET ${cleanBase}/api/jobs\`: Retrieve machine-readable JSON job listings.`,
      '',
      '## Navigation',
      `- [Home](${cleanBase}/)`,
      `- [About Shramkart](${cleanBase}/about)`,
      `- [For Employers](${cleanBase}/employers)`,
      `- [Privacy Policy](${cleanBase}/privacy)`,
      `- [Terms of Use](${cleanBase}/terms)`,
      '',
    ].join('\n');
  }

  if (normalizedPath === '/employers') {
    return [
      '# Hire Verified Factory Talent & ITI Technicians | Shramkart',
      '',
      `Canonical URL: ${cleanBase}/employers`,
      '',
      'Connect directly with NCVT/ITI certified fitters, turners, welders, electricians, CNC operators, and assembly helpers without contractor markups.',
      '',
      '## Employer Workflow',
      '1. **Register with GSTIN**: Our compliance team verifies your factory entity.',
      '2. **Post Jobs for Free**: Specify trade, openings, in-hand salary, overtime rate, and shift details.',
      '3. **Search Verified Talent Directory**: Filter candidates by trade, NCVT verification, relocation readiness, and expected wage.',
      '4. **Issue Written Offers & Bridge to HRSHRAM**: Convert accepted offers directly into active employees in HRSHRAM (`https://hrms.shramkart.com`) with 2026 Indian Labour Code payroll compliance.',
      '',
      '## Navigation & Contact',
      `- [Home](${cleanBase}/)`,
      `- [Browse Jobs](${cleanBase}/jobs)`,
      `- [About Shramkart](${cleanBase}/about)`,
      `- [Privacy Policy](${cleanBase}/privacy)`,
      `- [Terms of Use](${cleanBase}/terms)`,
      `- Support Email: [${contact.email}](mailto:${contact.email})`,
      '',
    ].join('\n');
  }

  if (normalizedPath === '/privacy') {
    return [
      '# Privacy Notice (DPDP Act 2023) | Shramkart',
      '',
      `Canonical URL: ${cleanBase}/privacy`,
      '',
      'Shramkart complies with the Digital Personal Data Protection Act, 2023 (India).',
      '',
      '- **Data Minimization**: We collect only phone number, trade/qualification, work location preference, and optional NCVT certificate details.',
      '- **Worker Control**: Workers can export their personal data (`/api/dpdp/export`), withdraw consent, nominate a representative, or request complete account erasure at any time.',
      `- **Grievance Officer**: ${contact.officerName} ([${contact.email}](mailto:${contact.email}), [${contact.telephone}](tel:${contact.telephone.replace(/\s+/g, '')})).`,
      '',
    ].join('\n');
  }

  if (normalizedPath === '/terms') {
    return [
      '# Terms & Conditions of Use | Shramkart',
      '',
      `Canonical URL: ${cleanBase}/terms`,
      '',
      '## Key Platform Rules',
      '1. **Zero Worker Fees**: Charging or demanding any fee from a job seeker is strictly prohibited and results in immediate account suspension.',
      '2. **Accurate Wage Disclosure**: Employers must honour the in-hand salary, overtime rate, and facility commitments stated in published listings and digital offer letters.',
      '3. **GSTIN Authenticity**: Employers must register with a valid, active GSTIN belonging to their manufacturing establishment.',
      '',
      `Contact: [${contact.email}](mailto:${contact.email}) | Helpline: [${contact.telephone}](tel:${contact.telephone.replace(/\s+/g, '')})`,
      '',
    ].join('\n');
  }

  // Default: Homepage `/`
  return [
    '# Shramkart — Direct Hands for Indian Industry. Zero Middlemen. 100% Fair Pay.',
    '',
    `Canonical URL: ${cleanBase}/`,
    '',
    '> Two-way blue and grey-collar workforce marketplace connecting verified Indian manufacturing units directly with ITI technicians, machine operators, and factory workers.',
    '',
    '## Platform Highlights',
    '- **Cost to Workers**: ₹0 (100% Free registration, job applications, and offer letters)',
    '- **Factory Verification**: Every employer is GSTIN-checked before jobs go live',
    '- **Wage Transparency**: Every job post displays monthly in-hand pay, gross pay, 2x overtime rate, shift hours, and hostel/mess facilities',
    '- **Supported Languages**: English, Hindi (हिंदी), Marathi (मराठी), Tamil (தமிழ்), Gujarati (ગુજરાતી)',
    '',
    '## How It Works for Workers',
    '1. **Register with your phone number**: Pick your trade and city. No resume and no fee.',
    '2. **See the pay before you apply**: Every job shows monthly in-hand pay, overtime rate, shift, and hostel.',
    '3. **Apply directly to the factory**: One tap. The factory sees you, not a contractor.',
    '4. **Get a written offer**: The digital offer letter states your in-hand pay. Accept it in the app.',
    '',
    '## How It Works for Factories',
    '1. **Register with your GSTIN**: Verified by our team before jobs go live.',
    '2. **Post what you need**: Trade, openings, in-hand pay, and shift. Posting is free.',
    '3. **Find and invite workers**: Search by trade and city, or review applicants.',
    '4. **Send offers and confirm joining**: Seamlessly bridge hired workers into HRSHRAM (`https://hrms.shramkart.com`) for 2026 Indian Labour Code payroll & compliance.',
    '',
    '## Frequently Asked Questions',
    '- **Does it cost anything for workers?** No. Registering, applying and accepting offers are free. Nobody on Shramkart is allowed to ask a worker for money.',
    '- **Do I need an ITI certificate?** No. Helper, packer and loader jobs do not need one. If you have an ITI certificate, add it and our team checks it.',
    '- **How do I know a factory is real?** A factory’s jobs are shown only after our team checks its GSTIN.',
    '- **Someone asked me for a fee. What do I do?** Do not pay. Report the fee demand on Shramkart and our team will review it immediately.',
    '- **What does it cost a factory?** Posting jobs is free. Contacting a worker directly uses one credit.',
    '',
    '## Key Links & Resources',
    `- [Browse Verified Manufacturing Jobs](${cleanBase}/jobs)`,
    `- [For Employers & Factories](${cleanBase}/employers)`,
    `- [About Shramkart](${cleanBase}/about)`,
    `- [Privacy Policy (DPDP Act 2023)](${cleanBase}/privacy)`,
    `- [Terms & Conditions of Use](${cleanBase}/terms)`,
    `- [LLMs.txt Summary](${cleanBase}/llms.txt)`,
    `- [MCP Server Card](${cleanBase}/.well-known/mcp/server-card.json)`,
    '',
    '## Contact & Grievance Redressal',
    `- **Grievance Officer**: ${contact.officerName}`,
    `- **Email**: [${contact.email}](mailto:${contact.email})`,
    `- **Helpline**: [${contact.telephone}](tel:${contact.telephone.replace(/\s+/g, '')})`,
    `- **Address**: ${contact.address}`,
    '',
  ].join('\n');
}

export const SHRAMKART_MCP_TOOLS = [
  {
    name: 'search_manufacturing_jobs',
    description:
      'Search verified Indian manufacturing and ITI technician jobs on Shramkart by industrial hub, city, state, or listing mode.',
    inputSchema: {
      type: 'object',
      properties: {
        hub: {
          type: 'string',
          description:
            'Industrial hub, city, or state (e.g., "Pune", "Chakan", "Sanand", "Chennai", "Maharashtra", "Gujarat").',
        },
        mode: {
          type: 'string',
          enum: ['jobs', 'iti', 'drives'],
          description:
            'Filter mode: "jobs" for all verified jobs, "iti" for ITI/NCVT certificate roles, or "drives" for campus hiring drives.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'calculate_take_home_salary',
    description:
      'Calculate 2026 Indian Labour Code compliant monthly take-home salary, 50% basic floor, EPF (12%), ESIC (0.75%), and 2x overtime pay for factory workers.',
    inputSchema: {
      type: 'object',
      properties: {
        grossMonthlySalary: {
          type: 'number',
          description: 'Monthly gross salary in INR (e.g., 21000).',
        },
        overtimeHours: {
          type: 'number',
          description: 'Monthly overtime hours worked (paid at 2x statutory wage rate).',
        },
      },
      required: ['grossMonthlySalary'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_platform_overview',
    description:
      'Get Shramkart platform overview, verification standards, contact details, and key URLs.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
];

export function buildMcpServerCard(baseUrl = 'https://shramkart.com') {
  const cleanBase = baseUrl.replace(/\/$/, '') || 'https://shramkart.com';
  const contact = getPublicContactDetails();
  const endpointUrl = `${cleanBase}/api/mcp`;

  return {
    schemaVersion: '1.0',
    protocolVersion: '2025-06-18',
    name: 'shramkart-mcp',
    title: 'Shramkart Industrial Workforce & 2026 Labour Code MCP Server',
    version: '1.0.0',
    description:
      'Model Context Protocol server for Shramkart (shramkart.com) providing verified Indian manufacturing job search, ITI campus drives lookup, and 2026 Indian Labour Code take-home salary calculations.',
    homepage: `${cleanBase}/`,
    documentationUrl: `${cleanBase}/llms.txt`,
    vendor: {
      name: 'Shramkart India',
      url: `${cleanBase}/`,
      email: contact.email,
    },
    endpoint: endpointUrl,
    url: endpointUrl,
    transport: {
      type: 'streamable-http',
      url: endpointUrl,
    },
    endpoints: [
      {
        type: 'streamable-http',
        url: endpointUrl,
        protocol: 'mcp',
      },
    ],
    authentication: {
      type: 'none',
      required: false,
    },
    capabilities: {
      tools: {
        listChanged: false,
      },
      resources: {
        subscribe: false,
        listChanged: false,
      },
      prompts: {
        listChanged: false,
      },
    },
    tools: SHRAMKART_MCP_TOOLS,
  };
}
