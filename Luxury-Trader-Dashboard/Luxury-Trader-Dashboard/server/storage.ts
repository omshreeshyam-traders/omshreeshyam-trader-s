import { users, transactions, withdrawals, type User, type InsertUser, type Transaction, type InsertTransaction, type Withdrawal, type InsertWithdrawal } from "@shared/schema";
import { db, pool } from "./db";
import { eq, sql, desc, and } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, updates: Partial<InsertUser>): Promise<User>;
  getAllUsers(): Promise<User[]>;

  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  getTransactions(userId?: number): Promise<(Transaction & { user?: { name: string } })[]>;
  updateTransaction(id: number, updates: Partial<InsertTransaction>): Promise<Transaction>;
  deleteTransaction(id: number): Promise<void>;

  createWithdrawal(withdrawal: InsertWithdrawal): Promise<Withdrawal>;
  getWithdrawals(userId?: number): Promise<(Withdrawal & { user?: { name: string } })[]>;
  updateWithdrawalStatus(id: number, status: "approved" | "rejected"): Promise<Withdrawal>;

  getStats(userId: number): Promise<{ totalCapital: number; totalProfit: number; availableProfit: number }>;
  
  sessionStore: session.Store;
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresSessionStore({
      pool,
      createTableIfMissing: true,
    });
  }

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: number, updates: Partial<InsertUser>): Promise<User> {
    const [user] = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
    return Promise.all(allUsers.map(async (user) => {
      const stats = await this.getStats(user.id);
      return {
        ...user,
        totalCapital: stats.totalCapital,
        totalProfit: stats.totalProfit,
      };
    }));
  }

  async createTransaction(transaction: InsertTransaction): Promise<Transaction> {
    const [tx] = await db.insert(transactions).values(transaction).returning();
    return tx;
  }

  async getTransactions(userId?: number): Promise<(Transaction & { user?: { name: string } })[]> {
    const whereClause = userId ? eq(transactions.userId, userId) : undefined;
    
    const results = await db.select({
      transaction: transactions,
      user: { name: users.name }
    })
    .from(transactions)
    .leftJoin(users, eq(transactions.userId, users.id))
    .where(whereClause)
    .orderBy(desc(transactions.date));

    return results.map(r => ({ ...r.transaction, user: r.user || undefined }));
  }

  async updateTransaction(id: number, updates: Partial<InsertTransaction>): Promise<Transaction> {
      const [tx] = await db.update(transactions).set(updates).where(eq(transactions.id, id)).returning();
      return tx;
  }

  async deleteTransaction(id: number): Promise<void> {
      await db.delete(transactions).where(eq(transactions.id, id));
  }

  async createWithdrawal(withdrawal: InsertWithdrawal): Promise<Withdrawal> {
    const [w] = await db.insert(withdrawals).values(withdrawal).returning();
    return w;
  }

  async getWithdrawals(userId?: number): Promise<(Withdrawal & { user?: { name: string } })[]> {
    const results = await db.select({
      withdrawal: withdrawals,
      user: { name: users.name }
    })
    .from(withdrawals)
    .leftJoin(users, eq(withdrawals.userId, users.id))
    .where(userId ? eq(withdrawals.userId, userId) : undefined)
    .orderBy(desc(withdrawals.requestedAt));

    return results.map(r => ({ ...r.withdrawal, user: r.user || undefined }));
  }

  async updateWithdrawalStatus(id: number, status: "approved" | "rejected"): Promise<Withdrawal> {
    const [w] = await db.update(withdrawals)
      .set({ status, processedAt: new Date() })
      .where(eq(withdrawals.id, id))
      .returning();
    return w;
  }

  async getStats(userId: number): Promise<{ totalCapital: number; totalProfit: number; availableProfit: number }> {
    const sumAmount = async (whereClause: any) => {
        const result = await db.select({ value: sql<string>`sum(${transactions.amount})` })
            .from(transactions)
            .where(whereClause);
        return Number(result[0]?.value || 0);
    };

    const totalCapital = await sumAmount(and(eq(transactions.userId, userId), eq(transactions.type, 'capital')));
    const totalProfit = await sumAmount(and(eq(transactions.userId, userId), eq(transactions.type, 'profit')));

    const withdrawalsResult = await db.select({ value: sql<string>`sum(${withdrawals.amount})` })
        .from(withdrawals)
        .where(and(eq(withdrawals.userId, userId), eq(withdrawals.status, 'approved')));
    
    const approvedWithdrawals = Number(withdrawalsResult[0]?.value || 0);
    const availableProfit = totalProfit - approvedWithdrawals;

    return { totalCapital, totalProfit, availableProfit };
  }
}

export const storage = new DatabaseStorage();
