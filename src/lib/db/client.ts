import { PrismaClient } from '@prisma/client';

// Singleton instance for Prisma Client
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

/**
 * Database client that mimics Supabase's API for easier migration
 * 
 * Usage:
 * const { data, error } = await db
 *   .from('profiles')
 *   .select('*')
 *   .eq('user_id', userId)
 *   .single();
 */
export const db = {
  /**
   * Query a table (mimics Supabase .from())
   */
  from: (table: string) => {
    return new TableQueryBuilder(table);
  },

  /**
   * Raw SQL query
   */
  raw: (query: string, params?: any[]) => {
    return prisma.$queryRawUnsafe(query, ...(params || []));
  },

  /**
   * Execute a transaction
   */
  transaction: async <T>(callback: (tx: PrismaClient) => Promise<T>) => {
    return prisma.$transaction(callback);
  },
};

class TableQueryBuilder {
  private table: string;
  private query: any = {};
  private filters: any[] = [];
  private selectFields: string[] | null = null;
  private limitValue: number | null = null;
  private offsetValue: number | null = null;
  private orderBy: any = null;

  constructor(table: string) {
    this.table = table;
  }

  /**
   * Select specific fields
   */
  select(fields: string | string[] | any) {
    if (typeof fields === 'string') {
      this.selectFields = [fields];
    } else if (Array.isArray(fields)) {
      this.selectFields = fields;
    } else {
      this.selectFields = Object.keys(fields);
    }
    return this;
  }

  /**
   * Add a where clause (eq = equals)
   */
  eq(column: string, value: any) {
    this.filters.push({ column, operator: 'equals', value });
    return this;
  }

  /**
   * Add a not-equals clause
   */
  neq(column: string, value: any) {
    this.filters.push({ column, operator: 'not', value });
    return this;
  }

  /**
   * Add a greater-than clause
   */
  gt(column: string, value: any) {
    this.filters.push({ column, operator: 'gt', value });
    return this;
  }

  /**
   * Add a greater-than-or-equal clause
   */
  gte(column: string, value: any) {
    this.filters.push({ column, operator: 'gte', value });
    return this;
  }

  /**
   * Add a less-than clause
   */
  lt(column: string, value: any) {
    this.filters.push({ column, operator: 'lt', value });
    return this;
  }

  /**
   * Add a less-than-or-equal clause
   */
  lte(column: string, value: any) {
    this.filters.push({ column, operator: 'lte', value });
    return this;
  }

  /**
   * Add an IN clause
   */
  in(column: string, values: any[]) {
    this.filters.push({ column, operator: 'in', value: values });
    return this;
  }

  /**
   * Add a LIKE clause
   */
  like(column: string, pattern: string) {
    this.filters.push({ column, operator: 'contains', value: pattern });
    return this;
  }

  /**
   * Add an ILIKE clause (case-insensitive)
   */
  ilike(column: string, pattern: string) {
    this.filters.push({ column, operator: 'contains', value: pattern });
    return this;
  }

  /**
   * Add an OR clause
   */
  or(conditions: any[]) {
    this.filters.push({ operator: 'OR', conditions });
    return this;
  }

  /**
   * Order results
   */
  order(column: string, direction: 'asc' | 'desc' = 'asc') {
    this.orderBy = { [column]: direction };
    return this;
  }

  /**
   * Limit results
   */
  limit(count: number) {
    this.limitValue = count;
    return this;
  }

  /**
   * Offset results
   */
  offset(count: number) {
    this.offsetValue = count;
    return this;
  }

  /**
   * Execute query and return single result
   */
  async single() {
    const result = await this.execute(true);
    if (result.length === 0) {
      return { data: null, error: { message: 'No rows found' } };
    }
    if (result.length > 1) {
      return { data: result[0], error: null };
    }
    return { data: result[0], error: null };
  }

  /**
   * Execute query and return single or null
   */
  async maybeSingle() {
    const result = await this.execute(true);
    if (result.length === 0) {
      return { data: null, error: null };
    }
    if (result.length > 1) {
      return { data: result[0], error: { message: 'Multiple rows found' } };
    }
    return { data: result[0], error: null };
  }

  /**
   * Execute query and return all results
   */
  async execute(throwOnMultiple = false): Promise<any[]> {
    const prismaModel = (prisma as any)[this.table];
    if (!prismaModel) {
      throw new Error(`Table ${this.table} not found`);
    }

    const where = this.buildWhereClause();
    const select = this.selectFields ? this.buildSelectClause() : undefined;

    const query: any = { where };
    if (select) query.select = select;
    if (this.limitValue) query.take = this.limitValue;
    if (this.offsetValue) query.skip = this.offsetValue;
    if (this.orderBy) query.orderBy = this.orderBy;

    return prismaModel.findMany(query);
  }

  async findMany() {
    const result = await this.execute();
    return { data: result, error: null };
  }

  /**
   * Insert a record
   */
  async insert(values: any) {
    const prismaModel = (prisma as any)[this.table];
    if (!prismaModel) {
      throw new Error(`Table ${this.table} not found`);
    }

    const data = Array.isArray(values) ? values : values;
    const result = await prismaModel.createMany({
      data,
      skipDuplicates: true,
    });

    return { data: result, error: null };
  }

  /**
   * Insert a single record and return it
   */
  async insertOne(values: any) {
    const prismaModel = (prisma as any)[this.table];
    if (!prismaModel) {
      throw new Error(`Table ${this.table} not found`);
    }

    const result = await prismaModel.create({
      data: values,
    });

    return { data: result, error: null };
  }

  /**
   * Update records
   */
  async update(values: any) {
    const prismaModel = (prisma as any)[this.table];
    if (!prismaModel) {
      throw new Error(`Table ${this.table} not found`);
    }

    const where = this.buildWhereClause();
    const result = await prismaModel.updateMany({
      where,
      data: values,
    });

    return { data: result, error: null };
  }

  /**
   * Delete records
   */
  async delete() {
    const prismaModel = (prisma as any)[this.table];
    if (!prismaModel) {
      throw new Error(`Table ${this.table} not found`);
    }

    const where = this.buildWhereClause();
    const result = await prismaModel.deleteMany({
      where,
    });

    return { data: result, error: null };
  }

  /**
   * Build Prisma where clause from filters
   */
  private buildWhereClause(): any {
    const where: any = {};

    for (const filter of this.filters) {
      if (filter.operator === 'OR') {
        where.OR = filter.conditions.map((c: any) => this.buildCondition(c));
      } else {
        Object.assign(where, this.buildCondition(filter));
      }
    }

    return where;
  }

  /**
   * Build a single condition
   */
  private buildCondition(filter: any): any {
    const { column, operator, value } = filter;

    switch (operator) {
      case 'equals':
        return { [column]: value };
      case 'not':
        return { [column]: { not: value } };
      case 'gt':
        return { [column]: { gt: value } };
      case 'gte':
        return { [column]: { gte: value } };
      case 'lt':
        return { [column]: { lt: value } };
      case 'lte':
        return { [column]: { lte: value } };
      case 'in':
        return { [column]: { in: value } };
      case 'contains':
        return { [column]: { contains: value, mode: 'insensitive' } };
      default:
        return { [column]: value };
    }
  }

  /**
   * Build Prisma select clause from fields
   */
  private buildSelectClause(): any {
    if (!this.selectFields || this.selectFields.length === 0) {
      return undefined;
    }

    const select: any = {};
    for (const field of this.selectFields) {
      select[field] = true;
    }
    return select;
  }
}

export default prisma;