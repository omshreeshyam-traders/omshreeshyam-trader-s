import { z } from 'zod';
import { insertUserSchema, insertTransactionSchema, insertWithdrawalSchema, users, transactions, withdrawals } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
  forbidden: z.object({
      message: z.string()
  })
};

export const api = {
  auth: {
    login: {
      method: 'POST' as const,
      path: '/api/login',
      input: z.object({
        username: z.string(),
        password: z.string(),
      }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: z.object({ message: z.string() }),
      },
    },
    logout: {
        method: 'POST' as const,
        path: '/api/logout',
        responses: {
            200: z.void()
        }
    },
    me: {
        method: 'GET' as const,
        path: '/api/user',
        responses: {
            200: z.custom<typeof users.$inferSelect>(),
            401: z.void()
        }
    }
  },
  users: {
    list: { 
      method: 'GET' as const,
      path: '/api/users',
      responses: {
        200: z.array(z.custom<typeof users.$inferSelect>()),
        403: errorSchemas.forbidden
      },
    },
    create: { 
      method: 'POST' as const,
      path: '/api/users',
      input: insertUserSchema,
      responses: {
        201: z.custom<typeof users.$inferSelect>(),
        400: errorSchemas.validation,
        403: errorSchemas.forbidden
      },
    },
    update: { 
        method: 'PATCH' as const,
        path: '/api/users/:id',
        input: insertUserSchema.partial(),
        responses: {
            200: z.custom<typeof users.$inferSelect>(),
            403: errorSchemas.forbidden,
            404: errorSchemas.notFound
        }
    }
  },
  transactions: {
    list: {
        method: 'GET' as const,
        path: '/api/transactions',
        input: z.object({ userId: z.coerce.number().optional() }).optional(),
        responses: {
            200: z.array(z.custom<typeof transactions.$inferSelect>()),
        }
    },
    create: { 
        method: 'POST' as const,
        path: '/api/transactions',
        input: insertTransactionSchema.extend({
            date: z.string().or(z.date())
        }),
        responses: {
            201: z.custom<typeof transactions.$inferSelect>(),
            400: errorSchemas.validation,
            403: errorSchemas.forbidden
        }
    },
    update: { 
        method: 'PATCH' as const,
        path: '/api/transactions/:id',
        input: insertTransactionSchema.partial().extend({
             date: z.string().or(z.date()).optional()
        }),
        responses: {
            200: z.custom<typeof transactions.$inferSelect>(),
            403: errorSchemas.forbidden,
            404: errorSchemas.notFound
        }
    },
    delete: { 
        method: 'DELETE' as const,
        path: '/api/transactions/:id',
        responses: {
            200: z.void(),
            403: errorSchemas.forbidden
        }
    }
  },
  withdrawals: {
      list: { 
          method: 'GET' as const,
          path: '/api/withdrawals',
          input: z.object({ userId: z.coerce.number().optional() }).optional(),
          responses: {
              200: z.array(z.custom<typeof withdrawals.$inferSelect>()),
          }
      },
      request: { 
          method: 'POST' as const,
          path: '/api/withdrawals',
          input: z.object({
              amount: z.coerce.number(),
              walletAddress: z.string()
          }),
          responses: {
              201: z.custom<typeof withdrawals.$inferSelect>(),
              400: errorSchemas.validation.or(z.object({ message: z.string() })),
          }
      },
      process: { 
          method: 'PATCH' as const,
          path: '/api/withdrawals/:id',
          input: z.object({
              status: z.enum(['approved', 'rejected'])
          }),
          responses: {
              200: z.custom<typeof withdrawals.$inferSelect>(),
              403: errorSchemas.forbidden,
              404: errorSchemas.notFound
          }
      }
  },
  stats: { 
      get: {
          method: 'GET' as const,
          path: '/api/stats',
          input: z.object({ userId: z.coerce.number().optional() }).optional(),
          responses: {
              200: z.object({
                  totalCapital: z.number(),
                  totalProfit: z.number(),
                  availableProfit: z.number()
              })
          }
      }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
