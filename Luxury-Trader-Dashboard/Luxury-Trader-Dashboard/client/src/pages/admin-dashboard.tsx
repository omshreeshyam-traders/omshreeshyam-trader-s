import { useEffect } from "react";
import { useUsers, useCreateUser, useCreateTransaction, useTransactions, useWithdrawals, useProcessWithdrawal, useDeleteTransaction, useUpdateTransaction } from "@/hooks/use-data";
import { LayoutShell } from "@/components/layout-shell";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Plus, UserPlus, Coins, Search, TrendingUp, Calendar as CalendarIcon, History, CheckCircle, XCircle, Edit2, Trash2, Settings } from "lucide-react";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

// --- Schemas ---
const createUserSchema = z.object({
  name: z.string().min(2, "Name required"),
  username: z.string().min(3, "Username required"),
  password: z.string().min(6, "Password min 6 chars"),
});

const updateAdminSchema = z.object({
  username: z.string().min(3, "Username required").optional(),
  password: z.string().min(6, "Password min 6 chars").optional(),
}).refine(data => data.username || data.password, {
  message: "Provide at least one field to update",
});

const addTransactionSchema = z.object({
  userId: z.coerce.number(),
  amount: z.coerce.number().positive(),
  type: z.enum(["capital", "profit"]),
  description: z.string().optional(),
  date: z.date(),
});

export default function AdminDashboard() {
  const queryClient = useQueryClient();
  const { data: users, isLoading: usersLoading, refetch: refetchUsers } = useUsers();
  const { data: transactions, isLoading: txLoading, refetch: refetchTransactions } = useTransactions(undefined);
  const { data: withdrawals, isLoading: withdrawalsLoading, refetch: refetchWithdrawals } = useWithdrawals();
  const createUser = useCreateUser();
  const createTransaction = useCreateTransaction();
  const updateTransaction = useUpdateTransaction();
  const deleteTransaction = useDeleteTransaction();
  const updateWithdrawal = useProcessWithdrawal();
  const { toast } = useToast();
  
  useEffect(() => {
    refetchUsers();
    refetchTransactions();
    refetchWithdrawals();
  }, []);

  const [searchTerm, setSearchTerm] = useState("");
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [editTxId, setEditTxId] = useState<number | null>(null);
  const [editUserId, setEditUserId] = useState<number | null>(null);

  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteUserId, setNoteUserId] = useState<number | null>(null);
  const [dashboardNote, setDashboardNote] = useState("");

  const handleSaveNote = async () => {
    if (!noteUserId) return;
    try {
      await apiRequest("PATCH", `/api/users/${noteUserId}`, { dashboardNote });
      toast({ title: "Success", description: "Dashboard note updated" });
      setNoteModalOpen(false);
      refetchUsers();
    } catch (err) {
      toast({ title: "Error", description: "Failed to update note", variant: "destructive" });
    }
  };
  const userForm = useForm<z.infer<typeof createUserSchema>>({
    resolver: zodResolver(createUserSchema),
  });

  const profileForm = useForm<z.infer<typeof updateAdminSchema>>({
    resolver: zodResolver(updateAdminSchema),
  });

  const txForm = useForm<z.infer<typeof addTransactionSchema>>({
    resolver: zodResolver(addTransactionSchema),
    defaultValues: {
      type: "capital",
      date: new Date(),
    }
  });

  // Handlers
  const onUserSubmit = async (values: z.infer<typeof createUserSchema>) => {
    try {
      if (editUserId) {
        await apiRequest("PATCH", `/api/users/${editUserId}`, values);
        toast({ title: "Success", description: "Client updated successfully" });
      } else {
        await createUser.mutateAsync({ ...values, role: "client" });
        toast({ title: "Success", description: "Client created successfully" });
      }
      setUserModalOpen(false);
      setEditUserId(null);
      userForm.reset();
      refetchUsers();
    } catch (err) {
      toast({ title: "Error", description: `Failed to ${editUserId ? 'update' : 'create'} client`, variant: "destructive" });
    }
  };

  const onTxSubmit = async (values: z.infer<typeof addTransactionSchema>) => {
    try {
      if (editTxId) {
        await updateTransaction.mutateAsync({
          id: editTxId,
          ...values,
          amount: values.amount.toString(),
          date: values.date.toISOString(),
        });
        toast({ title: "Success", description: "Transaction updated successfully" });
      } else {
        await createTransaction.mutateAsync({
          ...values,
          amount: values.amount.toString(),
          date: values.date.toISOString(),
        });
        toast({ title: "Success", description: "Transaction added successfully" });
      }
      setTxModalOpen(false);
      setEditTxId(null);
      txForm.reset();
    } catch (err) {
      toast({ title: "Error", description: "Failed to save transaction", variant: "destructive" });
    }
  };

  const handleDeleteTx = async (id: number) => {
    if (!confirm("Are you sure you want to delete this transaction?")) return;
    try {
      await deleteTransaction.mutateAsync(id);
      toast({ title: "Deleted", description: "Transaction removed" });
    } catch (err) {
      toast({ title: "Error", description: "Failed to delete transaction", variant: "destructive" });
    }
  };

  const handleWithdrawalAction = async (id: number, status: "approved" | "rejected") => {
    try {
      await updateWithdrawal.mutateAsync({ id, status });
      toast({ title: "Success", description: `Withdrawal ${status}` });
    } catch (err) {
      toast({ title: "Error", description: "Failed to process withdrawal", variant: "destructive" });
    }
  };

  const updateProfileMutation = useMutation({
    mutationFn: async (values: z.infer<typeof updateAdminSchema>) => {
      const res = await apiRequest("PATCH", "/api/admin/profile", values);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Profile updated. Please login again if you changed password." });
      setProfileModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  });

  const onProfileSubmit = (values: z.infer<typeof updateAdminSchema>) => {
    updateProfileMutation.mutate(values);
  };

  const filteredUsers = users?.filter(u => 
    u.role === "client" && 
    (u.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
     u.username.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <LayoutShell>
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-3xl font-bold font-display text-foreground">Admin Control</h2>
            <p className="text-muted-foreground">Manage users, transactions, and withdrawals.</p>
          </div>
          
          <div className="flex flex-wrap gap-3 w-full md:w-auto">
            <Dialog open={profileModalOpen} onOpenChange={setProfileModalOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="flex-1 md:flex-none border-primary/30 text-primary hover:bg-primary/10">
                  <Settings className="w-4 h-4 mr-2" />
                  Admin Profile
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-card border-border/50">
                <DialogHeader>
                  <DialogTitle>Update Admin Profile</DialogTitle>
                </DialogHeader>
                <Form {...profileForm}>
                  <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-4">
                    <FormField
                      control={profileForm.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>New Username</FormLabel>
                          <FormControl><Input {...field} className="bg-secondary/50" placeholder="Leave blank to keep current" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={profileForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>New Password</FormLabel>
                          <FormControl><Input type="password" {...field} className="bg-secondary/50" placeholder="Leave blank to keep current" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <DialogFooter>
                      <Button type="submit" className="bg-primary text-primary-foreground" disabled={updateProfileMutation.isPending}>
                        Update Profile
                      </Button>
                    </DialogFooter>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>

            <Dialog open={userModalOpen} onOpenChange={(open) => {
              setUserModalOpen(open);
              if (!open) {
                setEditUserId(null);
                userForm.reset({ name: "", username: "", password: "" });
              }
            }}>
              <DialogTrigger asChild>
                <Button className="bg-primary text-primary-foreground hover:bg-primary/90 flex-1 md:flex-none">
                  <UserPlus className="w-4 h-4 mr-2" />
                  Add Client
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-card border-border/50">
                <DialogHeader>
                  <DialogTitle>{editUserId ? "Edit Client" : "Add New Client"}</DialogTitle>
                </DialogHeader>
                <Form {...userForm}>
                  <form onSubmit={userForm.handleSubmit(onUserSubmit)} className="space-y-4">
                    <FormField
                      control={userForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name</FormLabel>
                          <FormControl><Input {...field} className="bg-secondary/50" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={userForm.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Username / Email</FormLabel>
                          <FormControl><Input {...field} className="bg-secondary/50" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={userForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Password</FormLabel>
                          <FormControl><Input type="password" {...field} className="bg-secondary/50" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <DialogFooter>
                      <Button type="submit" className="bg-primary text-primary-foreground">{editUserId ? "Update Client" : "Create Client"}</Button>
                    </DialogFooter>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>

            <Dialog open={txModalOpen} onOpenChange={(open) => {
              setTxModalOpen(open);
              if (!open) {
                setEditTxId(null);
                txForm.reset({
                  userId: undefined,
                  amount: undefined,
                  type: "capital",
                  description: "",
                  date: new Date(),
                });
              }
            }}>
              <DialogTrigger asChild>
                <Button variant="outline" className="flex-1 md:flex-none border-primary/30 text-primary hover:bg-primary/10">
                  <Coins className="w-4 h-4 mr-2" />
                  Add Funds
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-card border-border/50">
                <DialogHeader>
                  <DialogTitle>{editTxId ? "Edit Transaction" : "Add Capital or Profit"}</DialogTitle>
                </DialogHeader>
                <Form {...txForm}>
                  <form onSubmit={txForm.handleSubmit(onTxSubmit)} className="space-y-4">
                    <FormField
                      control={txForm.control}
                      name="userId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Select Client</FormLabel>
                          <Select onValueChange={(val) => field.onChange(Number(val))} value={field.value?.toString() || ""}>
                            <FormControl>
                              <SelectTrigger className="bg-secondary/50">
                                <SelectValue placeholder="Select a client" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="bg-card border-border/50">
                              {users?.filter(u => u.role === "client").map(u => (
                                <SelectItem key={u.id} value={u.id.toString()}>{u.name} ({u.username})</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={txForm.control}
                        name="type"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Type</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ""}>
                              <FormControl>
                                <SelectTrigger className="bg-secondary/50">
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="bg-card border-border/50">
                                <SelectItem value="capital">Capital</SelectItem>
                                <SelectItem value="profit">Profit</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={txForm.control}
                        name="amount"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Amount (₹)</FormLabel>
                            <FormControl>
                              <Input type="number" {...field} className="bg-secondary/50" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={txForm.control}
                      name="date"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <FormLabel>Transaction Date</FormLabel>
                          <Popover>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button
                                  variant={"outline"}
                                  className={cn(
                                    "w-full pl-3 text-left font-normal bg-secondary/50 border-input",
                                    !field.value && "text-muted-foreground"
                                  )}
                                >
                                  {field.value ? (
                                    format(field.value, "PPP")
                                  ) : (
                                    <span>Pick a date</span>
                                  )}
                                  <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0 bg-card border-border/50" align="start">
                              <Calendar
                                mode="single"
                                selected={field.value}
                                onSelect={field.onChange}
                                disabled={(date) =>
                                  date > new Date() || date < new Date("1900-01-01")
                                }
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={txForm.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Description (Optional)</FormLabel>
                          <FormControl>
                            <Input {...field} className="bg-secondary/50" placeholder="e.g. Monthly Return" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <DialogFooter>
                      <Button type="submit" className="bg-primary text-primary-foreground">
                        {editTxId ? "Update Transaction" : "Confirm Transaction"}
                      </Button>
                    </DialogFooter>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <Tabs defaultValue="clients" className="w-full">
          <TabsList className="bg-secondary/50 p-1 mb-6">
            <TabsTrigger value="clients" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Clients</TabsTrigger>
            <TabsTrigger value="transactions" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Profit & Capital History</TabsTrigger>
            <TabsTrigger value="withdrawals" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Withdrawals</TabsTrigger>
          </TabsList>

          <TabsContent value="clients">
            <Card className="border-border/50 bg-card">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>All Clients</CardTitle>
                  <div className="relative w-64">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search clients..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-9 bg-secondary/30"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/50 hover:bg-transparent">
                      <TableHead>Client Name</TableHead>
                      <TableHead>Username</TableHead>
                      <TableHead className="text-right">Total Capital</TableHead>
                      <TableHead className="text-right">Total Profit</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers?.map((user) => (
                      <TableRow key={user.id} className="border-border/50 hover:bg-secondary/20">
                        <TableCell className="font-medium text-foreground">{user.name}</TableCell>
                        <TableCell className="text-muted-foreground">{user.username}</TableCell>
                        <TableCell className="text-right font-mono text-foreground">
                          ₹{Number(user.totalCapital || 0).toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right font-mono text-primary font-bold">
                          ₹{Number(user.totalProfit || 0).toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="text-muted-foreground hover:text-primary"
                              onClick={() => {
                                setNoteUserId(user.id);
                                setDashboardNote(user.dashboardNote || "");
                                setNoteModalOpen(true);
                              }}
                              data-testid={`button-edit-note-${user.id}`}
                            >
                              <Settings className="w-4 h-4" />
                            </Button>
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="text-muted-foreground hover:text-primary"
                              onClick={() => {
                                setEditUserId(user.id);
                                userForm.reset({
                                  name: user.name,
                                  username: user.username,
                                  password: "" // Keep password blank unless changing
                                });
                                setUserModalOpen(true);
                              }}
                              data-testid={`button-edit-user-${user.id}`}
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="text-primary hover:text-primary hover:bg-primary/10"
                              onClick={() => {
                                txForm.setValue("userId", user.id);
                                setTxModalOpen(true);
                              }}
                            >
                              <Plus className="w-4 h-4 mr-1" />
                              Add Funds
                            </Button>
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="text-muted-foreground hover:text-primary"
                              onClick={() => {
                                // Switch to transactions tab and search for this user (or just filter)
                                // For now, let's just make sure they know where to go or add a quick view
                                toast({ title: "View History", description: "Switch to 'Transactions' tab to see and edit full history." });
                              }}
                            >
                              <History className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredUsers?.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">No clients found</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="transactions">
            <Card className="border-border/50 bg-card">
              <CardHeader>
                <CardTitle>Profit & Capital History</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/50 hover:bg-transparent">
                      <TableHead>Client</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions?.map((tx: any) => (
                      <TableRow key={tx.id} className="border-border/50 hover:bg-secondary/20">
                        <TableCell className="font-medium text-foreground">{tx.user?.name || `User #${tx.userId}`}</TableCell>
                        <TableCell className="text-muted-foreground">{format(new Date(tx.date), "MMM d, yyyy")}</TableCell>
                        <TableCell>
                          <span className={cn(
                            "px-2 py-0.5 rounded text-xs font-medium uppercase tracking-wider",
                            tx.type === "capital" ? "bg-primary/10 text-primary" : "bg-green-500/10 text-green-500"
                          )}>
                            {tx.type}
                          </span>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{tx.description || "-"}</TableCell>
                        <TableCell className="text-right font-medium text-foreground">₹{Number(tx.amount).toLocaleString()}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="h-8 w-8 p-0 text-muted-foreground hover:text-primary"
                              onClick={() => {
                                setEditTxId(tx.id);
                                txForm.reset({
                                  userId: tx.userId,
                                  amount: Number(tx.amount),
                                  type: tx.type,
                                  description: tx.description || "",
                                  date: new Date(tx.date),
                                });
                                setTxModalOpen(true);
                              }}
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="h-8 w-8 p-0 text-muted-foreground hover:text-red-500"
                              onClick={() => handleDeleteTx(tx.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {(!transactions || transactions.length === 0) && (
                      <TableRow>
                        <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No transactions found</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="withdrawals">
            <Card className="border-border/50 bg-card">
              <CardHeader>
                <CardTitle>Withdrawal Requests</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/50 hover:bg-transparent">
                      <TableHead>Client</TableHead>
                      <TableHead>Requested</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {withdrawals?.map((w: any) => (
                      <TableRow key={w.id} className="border-border/50 hover:bg-secondary/20">
                        <TableCell className="font-medium text-foreground">{w.user?.name || `User #${w.userId}`}</TableCell>
                        <TableCell className="text-muted-foreground">{format(new Date(w.requestedAt), "MMM d, h:mm a")}</TableCell>
                        <TableCell className="font-medium text-foreground">₹{Number(w.amount).toLocaleString()}</TableCell>
                        <TableCell>
                          <span className={cn(
                            "px-2 py-0.5 rounded text-xs font-medium uppercase tracking-wider",
                            w.status === "pending" ? "bg-yellow-500/10 text-yellow-500" :
                            w.status === "approved" ? "bg-green-500/10 text-green-500" : "bg-red-500/10 text-red-500"
                          )}>
                            {w.status}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          {w.status === "pending" && (
                            <div className="flex justify-end gap-2">
                              <Button 
                                size="sm" 
                                variant="ghost" 
                                className="h-8 w-8 p-0 text-green-500 hover:text-green-600 hover:bg-green-500/10"
                                onClick={() => handleWithdrawalAction(w.id, "approved")}
                              >
                                <CheckCircle className="h-4 w-4" />
                              </Button>
                              <Button 
                                size="sm" 
                                variant="ghost" 
                                className="h-8 w-8 p-0 text-red-500 hover:text-red-600 hover:bg-red-500/10"
                                onClick={() => handleWithdrawalAction(w.id, "rejected")}
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {(!withdrawals || withdrawals.length === 0) && (
                      <TableRow>
                        <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No withdrawal requests found</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Note Modal */}
        <Dialog open={noteModalOpen} onOpenChange={setNoteModalOpen}>
          <DialogContent className="bg-card border-border/50">
            <DialogHeader>
              <DialogTitle>Client Dashboard Note</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Note Content</Label>
                <Input 
                  value={dashboardNote} 
                  onChange={(e) => setDashboardNote(e.target.value)}
                  placeholder="Enter a note for the client..."
                  className="bg-secondary/50"
                />
              </div>
              <DialogFooter>
                <Button onClick={handleSaveNote} className="bg-primary text-primary-foreground">
                  Save Note
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </LayoutShell>
  );
}
