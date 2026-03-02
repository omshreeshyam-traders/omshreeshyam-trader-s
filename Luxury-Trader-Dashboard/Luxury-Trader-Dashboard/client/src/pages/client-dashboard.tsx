import { useEffect, useMemo } from "react";
import { useStats, useTransactions, useWithdrawals, useRequestWithdrawal } from "@/hooks/use-data";
import { LayoutShell } from "@/components/layout-shell";
import { StatCard } from "@/components/stat-card";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Wallet, TrendingUp, History, ArrowDownLeft, Loader2, LineChart as LineChartIcon } from "lucide-react";
import { format, startOfDay } from "date-fns";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

import { useAuth } from "@/hooks/use-auth";

const withdrawalSchema = z.object({
  amount: z.coerce.number().positive("Amount must be positive"),
  walletAddress: z.string().min(10, "Invalid wallet address"),
});

export default function ClientDashboard() {
  const { user } = useAuth();
  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useStats();
  const { data: transactions, isLoading: transLoading, refetch: refetchTransactions } = useTransactions();
  const { data: withdrawals, isLoading: withLoading, refetch: refetchWithdrawals } = useWithdrawals();
  const requestWithdrawal = useRequestWithdrawal();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    refetchStats();
    refetchTransactions();
    refetchWithdrawals();
  }, []);

  const chartData = useMemo(() => {
    if (!transactions) return [];
    
    // Group transactions by date and calculate cumulative profit
    const sortedTxs = [...transactions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    
    let cumulativeProfit = 0;
    const historyMap = new Map();
    
    sortedTxs.forEach(tx => {
      if (tx.type === 'profit') {
        cumulativeProfit += Number(tx.amount);
      }
      const dateKey = format(new Date(tx.date), "MMM d");
      historyMap.set(dateKey, cumulativeProfit);
    });
    
    return Array.from(historyMap.entries()).map(([date, profit]) => ({
      date,
      profit
    }));
  }, [transactions]);

  const form = useForm<z.infer<typeof withdrawalSchema>>({
    resolver: zodResolver(withdrawalSchema),
    defaultValues: {
      amount: 0,
      walletAddress: "",
    },
  });

  const onSubmit = async (values: z.infer<typeof withdrawalSchema>) => {
    if (!stats || values.amount > stats.availableProfit) {
      form.setError("amount", { message: "Insufficient profit balance" });
      return;
    }

    try {
      await requestWithdrawal.mutateAsync(values);
      toast({
        title: "Request Submitted",
        description: "Your withdrawal request has been sent for approval.",
      });
      setOpen(false);
      form.reset();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to request withdrawal",
        variant: "destructive",
      });
    }
  };

  const isLoading = statsLoading || transLoading || withLoading;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-primary">
        <Loader2 className="h-10 w-10 animate-spin" />
      </div>
    );
  }

  return (
    <LayoutShell>
      <div className="space-y-8">
        <div>
          <h2 className="text-3xl font-bold font-display tracking-tight text-foreground">Dashboard Overview</h2>
          <p className="text-muted-foreground mt-2">Welcome back to your portfolio.</p>
        </div>

        {user?.dashboardNote && (
          <Card className="border-primary/30 bg-primary/5 border-l-4 border-l-primary">
            <CardContent className="py-4 flex items-start gap-3">
              <div className="mt-1">
                <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              </div>
              <div className="text-sm text-foreground">
                <span className="font-bold text-primary mr-2">Admin Note:</span>
                {user.dashboardNote}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Stats Grid */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title="Total Capital"
            value={`₹${stats?.totalCapital.toLocaleString()}`}
            icon={Wallet}
            variant="gold"
          />
          <StatCard
            title="Total Profit"
            value={`₹${stats?.totalProfit.toLocaleString()}`}
            icon={TrendingUp}
            trend="Generating returns"
          />
          <StatCard
            title="Available for Withdrawal"
            value={`₹${stats?.availableProfit.toLocaleString()}`}
            icon={ArrowDownLeft}
          />
        </div>

        {/* Profit Performance Chart */}
        <Card className="border-border/50 bg-card overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <div className="flex items-center gap-2">
              <LineChartIcon className="w-5 h-5 text-primary" />
              <CardTitle className="text-xl font-display">Profit Performance</CardTitle>
            </div>
            <div className="text-sm font-medium text-primary">
              Live returns
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="profitGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="date" 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => `₹${value.toLocaleString()}`}
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }}
                    itemStyle={{ color: 'hsl(var(--primary))' }}
                    formatter={(value: any) => [`₹${value.toLocaleString()}`, "Cumulative Profit"]}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="profit" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill="url(#profitGradient)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-8 lg:grid-cols-3">
          {/* Recent Capital History */}
          <Card className="lg:col-span-2 border-border/50 bg-card">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="font-display tracking-wide">Capital & Profit History</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border border-border/50 overflow-hidden">
                <Table>
                  <TableHeader className="bg-secondary/50">
                    <TableRow className="hover:bg-transparent border-border/50">
                      <TableHead className="text-primary">Date</TableHead>
                      <TableHead className="text-primary">Type</TableHead>
                      <TableHead className="text-primary">Description</TableHead>
                      <TableHead className="text-right text-primary">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions?.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                          No transactions found
                        </TableCell>
                      </TableRow>
                    ) : (
                      transactions?.map((tx) => (
                        <TableRow key={tx.id} className="border-border/50 hover:bg-secondary/30 transition-colors">
                          <TableCell className="font-medium text-foreground">
                            {format(new Date(tx.date), "MMM d, yyyy")}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={
                              tx.type === 'capital' 
                                ? "border-blue-500/30 text-blue-400 bg-blue-500/10" 
                                : "border-green-500/30 text-green-400 bg-green-500/10"
                            }>
                              {tx.type.toUpperCase()}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {tx.description || "-"}
                          </TableCell>
                          <TableCell className="text-right font-mono font-medium">
                            <span className={tx.type === 'profit' ? "text-green-400" : "text-foreground"}>
                              {tx.type === 'profit' ? '+' : ''}₹{Number(tx.amount).toLocaleString()}
                            </span>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Withdrawal Section */}
          <div className="space-y-6">
            <Card className="border-primary/20 bg-gradient-to-b from-card to-primary/5">
              <CardHeader>
                <CardTitle className="font-display">Request Withdrawal</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 rounded-lg bg-background/50 border border-border/50 flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Available Profit</span>
                  <span className="font-mono font-bold text-primary">₹{stats?.availableProfit.toLocaleString()}</span>
                </div>
                
                <Dialog open={open} onOpenChange={setOpen}>
                  <DialogTrigger asChild>
                    <Button className="w-full h-12 text-lg bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/20">
                      Withdraw Funds
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md bg-card border-border/50">
                    <DialogHeader>
                      <DialogTitle className="font-display text-2xl">Withdraw Profit</DialogTitle>
                      <DialogDescription>
                        Enter amount to withdraw. Max: ₹{stats?.availableProfit.toLocaleString()}
                      </DialogDescription>
                    </DialogHeader>
                    
                    <Form {...form}>
                      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
                        <FormField
                          control={form.control}
                          name="amount"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Amount (₹)</FormLabel>
                              <FormControl>
                                <Input 
                                  type="number" 
                                  placeholder="0.00" 
                                  {...field} 
                                  className="h-12 bg-secondary/50"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="walletAddress"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Wallet Address (USDT/Bank)</FormLabel>
                              <FormControl>
                                <Input 
                                  placeholder="Enter address..." 
                                  {...field} 
                                  className="h-12 bg-secondary/50"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <div className="flex justify-end pt-4">
                          <Button 
                            type="submit" 
                            className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                            disabled={requestWithdrawal.isPending}
                          >
                            {requestWithdrawal.isPending ? "Processing..." : "Confirm Request"}
                          </Button>
                        </div>
                      </form>
                    </Form>
                  </DialogContent>
                </Dialog>
              </CardContent>
            </Card>

            <Card className="border-border/50 bg-card">
              <CardHeader>
                <CardTitle className="text-lg font-display flex items-center gap-2">
                  <History className="w-5 h-5 text-muted-foreground" />
                  Recent Withdrawals
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {withdrawals?.slice(0, 5).map((w) => (
                    <div key={w.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/20 border border-border/30">
                      <div>
                        <p className="font-medium">₹{Number(w.amount).toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">{format(new Date(w.requestedAt!), "MMM d")}</p>
                      </div>
                      <Badge variant="outline" className={
                        w.status === 'approved' ? "text-green-400 border-green-500/30" :
                        w.status === 'rejected' ? "text-red-400 border-red-500/30" :
                        "text-yellow-400 border-yellow-500/30"
                      }>
                        {w.status}
                      </Badge>
                    </div>
                  ))}
                  {withdrawals?.length === 0 && (
                    <p className="text-center text-sm text-muted-foreground py-4">No requests yet</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </LayoutShell>
  );
}
