import { useWithdrawals, useProcessWithdrawal } from "@/hooks/use-data";
import { LayoutShell } from "@/components/layout-shell";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Check, X, Loader2 } from "lucide-react";
import { format } from "date-fns";

export default function AdminWithdrawals() {
  const { data: withdrawals, isLoading } = useWithdrawals();
  const processWithdrawal = useProcessWithdrawal();
  const { toast } = useToast();

  const handleProcess = async (id: number, status: 'approved' | 'rejected') => {
    try {
      await processWithdrawal.mutateAsync({ id, status });
      toast({ title: "Success", description: `Withdrawal ${status}` });
    } catch (err) {
      toast({ title: "Error", description: "Failed to process request", variant: "destructive" });
    }
  };

  const pendingWithdrawals = withdrawals?.filter(w => w.status === 'pending') || [];
  const pastWithdrawals = withdrawals?.filter(w => w.status !== 'pending') || [];

  return (
    <LayoutShell>
      <div className="space-y-8">
        <div>
          <h2 className="text-3xl font-bold font-display text-foreground">Withdrawal Requests</h2>
          <p className="text-muted-foreground">Review and process client withdrawal requests.</p>
        </div>

        {/* Pending Requests */}
        <Card className="border-border/50 bg-card border-l-4 border-l-primary">
          <CardHeader>
            <CardTitle className="text-primary">Pending Requests ({pendingWithdrawals.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead>Client ID</TableHead>
                  <TableHead>Date Requested</TableHead>
                  <TableHead>Wallet Address</TableHead>
                  <TableHead className="text-right">Amount (₹)</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingWithdrawals.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No pending requests</TableCell>
                  </TableRow>
                ) : (
                  pendingWithdrawals.map((w) => (
                    <TableRow key={w.id} className="border-border/50 bg-secondary/10">
                      <TableCell>User #{w.userId}</TableCell>
                      <TableCell>{w.requestedAt ? format(new Date(w.requestedAt), "MMM d, HH:mm") : "-"}</TableCell>
                      <TableCell className="font-mono text-xs">{w.walletAddress}</TableCell>
                      <TableCell className="text-right font-bold text-lg">₹{Number(w.amount).toLocaleString()}</TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="border-green-500/50 text-green-500 hover:bg-green-500/20"
                          onClick={() => handleProcess(w.id, 'approved')}
                          disabled={processWithdrawal.isPending}
                        >
                          <Check className="w-4 h-4 mr-1" /> Approve
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="border-red-500/50 text-red-500 hover:bg-red-500/20"
                          onClick={() => handleProcess(w.id, 'rejected')}
                          disabled={processWithdrawal.isPending}
                        >
                          <X className="w-4 h-4 mr-1" /> Reject
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* History */}
        <Card className="border-border/50 bg-card">
          <CardHeader>
            <CardTitle>History</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead>Client ID</TableHead>
                  <TableHead>Date Processed</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount (₹)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pastWithdrawals.map((w) => (
                  <TableRow key={w.id} className="border-border/50 hover:bg-secondary/20">
                    <TableCell>User #{w.userId}</TableCell>
                    <TableCell>{w.processedAt ? format(new Date(w.processedAt), "MMM d, yyyy") : "-"}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={
                        w.status === 'approved' ? "text-green-400 border-green-500/30" : "text-red-400 border-red-500/30"
                      }>
                        {w.status.toUpperCase()}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">₹{Number(w.amount).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </LayoutShell>
  );
}
