import { useAuth } from "@/hooks/use-auth";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { LogOut, LayoutDashboard, Users, Wallet, ArrowRightLeft, User, Settings, Menu } from "lucide-react";
import { motion } from "framer-motion";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useState } from "react";

interface LayoutShellProps {
  children: React.ReactNode;
}

export function LayoutShell({ children }: LayoutShellProps) {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
  };

  const navItemClass = (path: string) => `
    flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200
    ${location === path 
      ? "bg-primary/10 text-primary border border-primary/20 font-medium shadow-sm" 
      : "text-muted-foreground hover:bg-secondary hover:text-foreground"}
  `;

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-6 border-b border-border/50">
        <h1 className="text-xl font-bold text-primary text-center leading-relaxed font-display tracking-wide">
          ॐ श्री श्याम देवाय नमः Trader
        </h1>
      </div>

      <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
        {user?.role === "admin" ? (
          <>
            <Link href="/admin">
              <div className={navItemClass("/admin")} onClick={() => setOpen(false)}>
                <Users className="w-5 h-5" />
                <span>Clients</span>
              </div>
            </Link>
            <Link href="/admin/withdrawals">
              <div className={navItemClass("/admin/withdrawals")} onClick={() => setOpen(false)}>
                <ArrowRightLeft className="w-5 h-5" />
                <span>Withdrawals</span>
              </div>
            </Link>
          </>
        ) : (
          <>
            <Link href="/dashboard">
              <div className={navItemClass("/dashboard")} onClick={() => setOpen(false)}>
                <LayoutDashboard className="w-5 h-5" />
                <span>Overview</span>
              </div>
            </Link>
            <Link href="/wallet">
              <div className={navItemClass("/wallet")} onClick={() => setOpen(false)}>
                <Wallet className="w-5 h-5" />
                <span>Wallet & Withdrawal</span>
              </div>
            </Link>
          </>
        )}
      </nav>

      <div className="p-4 border-t border-border/50">
        <div className="flex items-center gap-3 mb-6 px-2">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
            {user?.username.charAt(0).toUpperCase()}
          </div>
          <div className="overflow-hidden">
            <p className="font-medium truncate">{user?.name}</p>
            <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
          </div>
        </div>
        <Button 
          variant="outline" 
          className="w-full justify-start text-muted-foreground hover:text-destructive border-border/50 hover:bg-destructive/10 hover:border-destructive/20"
          onClick={handleLogout}
        >
          <LogOut className="w-4 h-4 mr-2" />
          Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 w-full border-b border-border/50 bg-card/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 md:px-8 h-16 flex items-center justify-between max-w-7xl">
          <div className="flex items-center gap-4">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="hover:bg-primary/10">
                  <Menu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-72 bg-card border-r border-border/50">
                <SidebarContent />
              </SheetContent>
            </Sheet>
          </div>
          
          <h1 className="absolute left-1/2 -translate-x-1/2 text-xl md:text-2xl font-bold text-primary text-center leading-relaxed font-display tracking-wide whitespace-nowrap">
            ॐ श्री श्याम देवाय नमः Trader
          </h1>

          <div className="w-10" /> {/* Spacer to keep title centered */}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-background to-background">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="container mx-auto p-4 md:p-8 lg:p-12 max-w-7xl"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
