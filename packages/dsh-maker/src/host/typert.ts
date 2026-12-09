import { z } from 'zod';

const status = z.object({
  configuration: z.enum(['ready', 'missing', 'invalid']),
  configured: z.boolean(),
  writable: z.boolean(),
  source: z.enum(['environment', 'dsh-record', 'maker-cli', 'none']),
  environmentVariable: z.enum(['MAKER_PAT', 'PAT']).optional(),
  scheduledExpiresAt: z.string().nullable(),
  lastCheckedAt: z.string().nullable(),
  actualStatus: z.enum([
    'unknown', 'unconfigured', 'valid', 'expired', 'invalid', 'forbidden',
    'network-error', 'service-error', 'protocol-error',
  ]),
  check: z.object({ checkedAt: z.string(), status: z.string(), code: z.string() }).nullable(),
  officialCli: z.object({
    bridgeAvailable: z.boolean(),
    configured: z.boolean().nullable(),
    sync: z.string(),
  }),
}).strict();

function descriptor(name, parameters = []) {
  return {
    id: `@local/dsh-maker#makerAuth/${name}`,
    service: 'makerAuth',
    namespace: 'makerAuth',
    method: name,
    description: `Maker Token authentication: ${name}`,
    invocation: { kind: 'direct' },
    parameters: parameters.map((parameter) => ({
      ...parameter,
      wire: parameter.name,
      source: 'json',
      strictCodec: parameter.codec,
    })),
    result: {
      mode: 'strict',
      typeSymbol: `@local/dsh-maker#makerAuth/${name}:result`,
      create: () => status,
    },
  };
}

const saveInput = {
  name: 'input',
  codec: {
    mode: 'strict',
    typeSymbol: '@local/dsh-maker#makerAuth/saveToken:input',
    create: () => z.object({
      token: z.string().min(1).max(16384),
      expiresAt: z.string().datetime().optional(),
    }).strict(),
  },
};

export const invocations = [
  descriptor('getStatus'),
  descriptor('saveToken', [saveInput]),
  descriptor('clearToken'),
  descriptor('checkNow'),
];

export default {
  package: '@local/dsh-maker',
  face: 'host',
  schemas: [],
  invocations,
  model: { services: [], events: [], objects: [] },
};
