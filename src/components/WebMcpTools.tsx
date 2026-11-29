'use client';

import { useEffect } from 'react';

interface ModelContextToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => Promise<unknown>;
}

interface NavigatorWithModelContext extends Navigator {
  modelContext?: {
    registerTool?: (tool: ModelContextToolDefinition) => void;
    provideContext?: (ctx: { tools: ModelContextToolDefinition[] }) => void;
  };
}

export function registerShramkartWebMcpTools(): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  const nav = navigator as NavigatorWithModelContext;
  if (!nav.modelContext) return;

  const tools: ModelContextToolDefinition[] = [
    {
      name: 'search_manufacturing_jobs',
      description:
        'Search verified Indian manufacturing and ITI technician jobs on Shramkart by industrial hub, city, state, or listing type.',
      inputSchema: {
        type: 'object',
        properties: {
          hub: {
            type: 'string',
            description:
              'Industrial hub, city, or state (e.g., Pune, Chakan, Sanand, Chennai, Maharashtra, Gujarat).',
          },
          mode: {
            type: 'string',
            enum: ['jobs', 'iti', 'drives'],
            description:
              'Listing mode: "jobs" for all verified jobs, "iti" for ITI certificate roles, or "drives" for campus hiring drives.',
          },
        },
        additionalProperties: false,
      },
      execute: async (args) => {
        const params = new URLSearchParams();
        if (typeof args.hub === 'string' && args.hub.trim()) {
          params.set('hub', args.hub.trim());
        }
        if (typeof args.mode === 'string' && args.mode.trim()) {
          params.set('mode', args.mode.trim());
        }
        const res = await fetch(
          `/api/jobs${params.toString() ? `?${params.toString()}` : ''}`,
          { headers: { Accept: 'application/json' } },
        );
        return res.json();
      },
    },
    {
      name: 'calculate_take_home_salary',
      description:
        'Calculate 2026 Indian Labour Code compliant monthly take-home salary, 50% basic wage floor, EPF (12%), ESIC (0.75%), and 2x overtime pay.',
      inputSchema: {
        type: 'object',
        properties: {
          grossMonthlySalary: {
            type: 'number',
            description: 'Monthly gross salary in INR (e.g., 21000).',
          },
          overtimeHours: {
            type: 'number',
            description: 'Monthly overtime hours worked (paid at 2x statutory rate).',
          },
        },
        required: ['grossMonthlySalary'],
        additionalProperties: false,
      },
      execute: async (args) => {
        const gross = Math.max(0, Number(args.grossMonthlySalary ?? 21000));
        const otHours = Math.max(0, Number(args.overtimeHours ?? 0));
        const basicWage = Math.round(gross * 0.55);
        const epfBase = Math.min(basicWage, 15000);
        const employeeEpf = Math.round(epfBase * 0.12);
        const employeeEsic = gross <= 21000 ? Math.ceil(gross * 0.0075) : 0;
        const hourlyRate = gross / (26 * 8);
        const overtimePay = Math.round(otHours * hourlyRate * 2);
        return {
          grossMonthlySalaryInr: gross,
          basicWage55PercentInr: basicWage,
          employeeEpf12PercentInr: employeeEpf,
          employeeEsic0_75PercentInr: employeeEsic,
          overtimeHours: otHours,
          overtimePay2xInr: overtimePay,
          netTakeHomeMonthlyInr:
            gross - employeeEpf - employeeEsic + overtimePay,
        };
      },
    },
    {
      name: 'get_platform_overview',
      description:
        'Return Shramkart marketplace overview, verification standards, contact information, and navigation URLs.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      execute: async () => ({
        name: 'Shramkart',
        url: window.location.origin,
        workerCostInr: 0,
        factoryVerification: 'Mandatory GSTIN check before job publication',
        pages: {
          home: '/',
          jobs: '/jobs',
          employers: '/employers',
          about: '/about',
          privacy: '/privacy',
          terms: '/terms',
          llmsTxt: '/llms.txt',
          mcpServerCard: '/.well-known/mcp/server-card.json',
        },
      }),
    },
  ];

  if (typeof nav.modelContext.registerTool === 'function') {
    for (const tool of tools) {
      try {
        nav.modelContext.registerTool(tool);
      } catch {
        // Ignore duplicate tool registration errors
      }
    }
  } else if (typeof nav.modelContext.provideContext === 'function') {
    try {
      nav.modelContext.provideContext({ tools });
    } catch {
      // Ignore context errors
    }
  }
}

export function WebMcpTools() {
  useEffect(() => {
    registerShramkartWebMcpTools();
  }, []);
  return null;
}
