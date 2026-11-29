import { type NextRequest, NextResponse } from 'next/server';
import {
  buildMcpServerCard,
  getPublicContactDetails,
  resolveSiteOrigin,
  SHRAMKART_MCP_TOOLS,
} from '../../../server/lib/agent-readiness';
import { publicJobList } from '../../../server/services/publicJobs';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization',
};

export function OPTIONS(): NextResponse {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function GET(request: NextRequest): NextResponse {
  const baseUrl = resolveSiteOrigin(
    request.headers.get('x-forwarded-host') ?? request.headers.get('host'),
    request.headers.get('x-forwarded-proto'),
  );
  return NextResponse.json(buildMcpServerCard(baseUrl), {
    status: 200,
    headers: CORS_HEADERS,
  });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const baseUrl = resolveSiteOrigin(
    request.headers.get('x-forwarded-host') ?? request.headers.get('host'),
    request.headers.get('x-forwarded-proto'),
  );
  try {
    const body = (await request.json()) as {
      jsonrpc?: string;
      id?: string | number | null;
      method?: string;
      params?: Record<string, unknown>;
    };
    const id = body.id ?? null;
    const method = body.method ?? '';

    if (method === 'initialize') {
      return NextResponse.json(
        {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2025-06-18',
            capabilities: {
              tools: { listChanged: false },
              resources: { subscribe: false, listChanged: false },
              prompts: { listChanged: false },
            },
            serverInfo: {
              name: 'shramkart-mcp',
              version: '1.0.0',
            },
          },
        },
        { headers: CORS_HEADERS },
      );
    }

    if (method === 'tools/list') {
      return NextResponse.json(
        {
          jsonrpc: '2.0',
          id,
          result: { tools: SHRAMKART_MCP_TOOLS },
        },
        { headers: CORS_HEADERS },
      );
    }

    if (method === 'tools/call') {
      const toolName = String(body.params?.name ?? '');
      const args = (body.params?.arguments ?? {}) as Record<string, unknown>;

      if (toolName === 'search_manufacturing_jobs') {
        const hub = typeof args.hub === 'string' ? args.hub.trim() : undefined;
        const mode = typeof args.mode === 'string' ? args.mode : 'jobs';
        let jobs: Awaited<ReturnType<typeof publicJobList>> = [];
        try {
          jobs = await publicJobList(hub, mode === 'iti');
        } catch {
          jobs = [];
        }
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(
                    {
                      count: jobs.length,
                      browseUrl: `${baseUrl}/jobs${hub ? `?hub=${encodeURIComponent(hub)}` : ''}`,
                      jobs: jobs.slice(0, 15).map((j) => ({
                        id: j.id,
                        title: j.title,
                        companyName: j.companyName,
                        industrialHub: j.industrialHub,
                        state: j.state,
                        takeHomeSalaryInr: j.takeHomeSalary,
                        overtimeHourlyRateInr: j.overtimeHourlyRate,
                        vacanciesLeft: j.vacanciesLeft,
                        url: `${baseUrl}/jobs/${encodeURIComponent(j.id)}`,
                      })),
                    },
                    null,
                    2,
                  ),
                },
              ],
            },
          },
          { headers: CORS_HEADERS },
        );
      }

      if (toolName === 'calculate_take_home_salary') {
        const gross = Math.max(0, Number(args.grossMonthlySalary ?? 21000));
        const otHours = Math.max(0, Number(args.overtimeHours ?? 0));
        // 2026 Code on Wages: Basic + DA must be >= 50% of gross remuneration
        const basicWage = Math.round(gross * 0.55);
        const epfBase = Math.min(basicWage, 15000);
        const employeeEpf = Math.round(epfBase * 0.12);
        const employeeEsic = gross <= 21000 ? Math.ceil(gross * 0.0075) : 0;
        const hourlyNormalRate = gross / (26 * 8);
        const overtimePay = Math.round(otHours * hourlyNormalRate * 2);
        const netTakeHome = gross - employeeEpf - employeeEsic + overtimePay;

        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(
                    {
                      grossMonthlySalaryInr: gross,
                      basicWage55PercentInr: basicWage,
                      employeeEpf12PercentInr: employeeEpf,
                      employeeEsic0_75PercentInr: employeeEsic,
                      overtimeHours: otHours,
                      overtimePay2xInr: overtimePay,
                      netTakeHomeMonthlyInr: netTakeHome,
                      complianceStandard: '2026 Indian Code on Wages & OSH Code',
                    },
                    null,
                    2,
                  ),
                },
              ],
            },
          },
          { headers: CORS_HEADERS },
        );
      }

      if (toolName === 'get_platform_overview') {
        const contact = getPublicContactDetails();
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(
                    {
                      name: 'Shramkart',
                      tagline: 'Direct Hands for Indian Industry. Zero Middlemen. 100% Fair Pay.',
                      url: `${baseUrl}/`,
                      hrmsUrl: 'https://hrms.shramkart.com',
                      workerFeeInr: 0,
                      supportedLanguages: ['en', 'hi', 'mr', 'ta', 'gu'],
                      contact,
                    },
                    null,
                    2,
                  ),
                },
              ],
            },
          },
          { headers: CORS_HEADERS },
        );
      }

      return NextResponse.json(
        {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown tool: ${toolName}` },
        },
        { status: 400, headers: CORS_HEADERS },
      );
    }

    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      },
      { status: 404, headers: CORS_HEADERS },
    );
  } catch {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Invalid JSON-RPC payload' },
      },
      { status: 400, headers: CORS_HEADERS },
    );
  }
}
