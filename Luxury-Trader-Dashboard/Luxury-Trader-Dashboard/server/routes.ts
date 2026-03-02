import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertUserSchema, insertTransactionSchema, insertWithdrawalSchema } from "@shared/schema";
import { api } from "@shared/routes";
import { z } from "zod";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  // Auth Middleware
  app.use(session({
    store: storage.sessionStore,
    secret: process.env.SESSION_SECRET || "secret",
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 30 * 24 * 60 * 60 * 1000 } // 30 days
  }));

  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(new LocalStrategy(async (username, password, done) => {
    try {
      const user = await storage.getUserByUsername(username);
      if (!user) return done(null, false, { message: "Incorrect username." });
      if (!await comparePasswords(password, user.password)) return done(null, false, { message: "Incorrect password." });
      return done(null, user);
    } catch (err) {
      return done(err);
    }
  }));

  passport.serializeUser((user: any, done) => done(null, user.id));
  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (err) {
      done(err);
    }
  });

  const isAdmin = (req: any, res: any, next: any) => {
    if (req.isAuthenticated() && req.user.role === 'admin') return next();
    res.status(403).json({ message: "Forbidden" });
  };

  const isClient = (req: any, res: any, next: any) => {
    if (req.isAuthenticated()) return next();
    res.status(401).json({ message: "Unauthorized" });
  };

  // Auth Routes
  app.post(api.auth.login.path, passport.authenticate("local"), (req, res) => {
    res.json(req.user);
  });

  app.post(api.auth.logout.path, (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.sendStatus(200);
    });
  });

  app.get(api.auth.me.path, (req, res) => {
    if (req.isAuthenticated()) res.json(req.user);
    else res.status(401).send();
  });

  // Users Routes
  app.get(api.users.list.path, isAdmin, async (req, res) => {
    const users = await storage.getAllUsers();
    res.json(users);
  });

  app.post(api.users.create.path, isAdmin, async (req, res) => {
    try {
      const data = api.users.create.input.parse(req.body);
      // Check if user exists
      const existing = await storage.getUserByUsername(data.username);
      if (existing) return res.status(400).json({ message: "Username already exists" });
      
      const hashedPassword = await hashPassword(data.password);
      const user = await storage.createUser({ ...data, password: hashedPassword });
      res.status(201).json(user);
    } catch (e) {
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.patch(api.users.update.path, isAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const data = api.users.update.input.parse(req.body);
      
      const updateData: any = { ...data };
      if (data.password) {
        updateData.password = await hashPassword(data.password);
      } else {
        delete updateData.password;
      }
      
      // Handle dashboardNote if present in req.body (adding to schema if not already there)
      if ('dashboardNote' in req.body) {
        updateData.dashboardNote = req.body.dashboardNote;
      }
      
      const user = await storage.updateUser(id, updateData);
      res.json(user);
    } catch (err) {
      res.status(400).json({ message: "Update failed" });
    }
  });

  // Transactions Routes
  app.get(api.transactions.list.path, isClient, async (req: any, res) => {
    let userId: number | undefined = req.user.id;
    if (req.user.role === 'admin') {
      if (req.query.userId) {
        userId = parseInt(req.query.userId as string);
      } else {
        userId = undefined;
      }
    }
    
    try {
      const txs = await storage.getTransactions(userId);
      res.json(txs);
    } catch (err) {
      console.error("Error fetching transactions:", err);
      res.status(500).json({ message: "Failed to fetch transactions" });
    }
  });

  app.post(api.transactions.create.path, isAdmin, async (req, res) => {
    try {
      const data = api.transactions.create.input.extend({
        amount: z.coerce.string()
      }).parse(req.body);
      const date = new Date(data.date);
      const tx = await storage.createTransaction({ ...data, date });
      res.status(201).json(tx);
    } catch (e) {
      if (e instanceof z.ZodError) {
        return res.status(400).json({ message: e.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch(api.transactions.update.path, isAdmin, async (req, res) => {
      const id = parseInt(req.params.id);
      const data = api.transactions.update.input.parse(req.body);
      const updateData: any = { ...data };
      if (data.date) updateData.date = new Date(data.date);
      const tx = await storage.updateTransaction(id, updateData);
      res.json(tx);
  });
  
  app.delete(api.transactions.delete.path, isAdmin, async (req, res) => {
      const id = parseInt(req.params.id);
      await storage.deleteTransaction(id);
      res.sendStatus(200);
  });

  // Withdrawals Routes
  app.get(api.withdrawals.list.path, isClient, async (req: any, res) => {
    let userId = req.user.id;
    if (req.user.role === 'admin' && req.query.userId) {
        userId = parseInt(req.query.userId as string);
    } else if (req.user.role === 'admin' && !req.query.userId) {
        userId = undefined; 
    }
    const ws = await storage.getWithdrawals(userId);
    res.json(ws);
  });

  app.post(api.withdrawals.request.path, isClient, async (req: any, res) => {
    const data = api.withdrawals.request.input.parse(req.body);
    const stats = await storage.getStats(req.user.id);
    
    if (data.amount > stats.availableProfit) {
        return res.status(400).json({ message: "Insufficient profit balance" });
    }

    const w = await storage.createWithdrawal({
        userId: req.user.id,
        amount: data.amount.toString(), 
        walletAddress: data.walletAddress,
    });
    res.status(201).json(w);
  });

  app.patch(api.withdrawals.process.path, isAdmin, async (req, res) => {
      const id = parseInt(req.params.id);
      const { status } = api.withdrawals.process.input.parse(req.body);
      const w = await storage.updateWithdrawalStatus(id, status);
      res.json(w);
  });

  // Stats
  app.get(api.stats.get.path, isClient, async (req: any, res) => {
      let userId = req.user.id;
      if (req.user.role === 'admin' && req.query.userId) {
          userId = parseInt(req.query.userId as string);
      }
      const stats = await storage.getStats(userId);
      res.json(stats);
  });

  // Seed Admin User
  const seedAdmin = async () => {
    const admin = await storage.getUserByUsername("admin");
    if (!admin) {
        const hashedPassword = await hashPassword("admin123");
        await storage.createUser({
            username: "admin",
            password: hashedPassword,
            role: "admin",
            name: "Administrator",
            walletAddress: ""
        });
        console.log("Admin user created: admin / admin123");
    }
  };
  seedAdmin();

  app.patch("/api/admin/profile", isAdmin, async (req, res) => {
    try {
      const { username, password } = req.body;
      const updateData: any = {};
      if (username) updateData.username = username;
      if (password) updateData.password = await hashPassword(password);
      
      const user = await storage.updateUser(req.user!.id, updateData);
      res.json(user);
    } catch (err) {
      res.status(400).send(err instanceof Error ? err.message : "Update failed");
    }
  });

  return httpServer;
}
