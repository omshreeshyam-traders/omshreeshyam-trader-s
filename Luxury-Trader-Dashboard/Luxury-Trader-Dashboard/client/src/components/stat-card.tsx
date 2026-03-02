import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  trend?: string;
  className?: string;
  variant?: "default" | "gold";
}

export function StatCard({ title, value, icon: Icon, trend, className, variant = "default" }: StatCardProps) {
  return (
    <Card className={cn(
      "border-border/50 shadow-lg relative overflow-hidden transition-all duration-300 hover:translate-y-[-2px] hover:shadow-xl",
      variant === "gold" ? "bg-gradient-to-br from-card to-primary/5 border-primary/20" : "bg-card",
      className
    )}>
      <div className="absolute top-0 right-0 p-3 opacity-10">
        <Icon className="w-24 h-24" />
      </div>
      
      <CardContent className="p-6 relative z-10">
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
          <div className={cn(
            "p-2 rounded-lg",
            variant === "gold" ? "bg-primary/20 text-primary" : "bg-secondary text-primary"
          )}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
        
        <div className="space-y-1">
          <h3 className="text-2xl md:text-3xl font-bold font-display tracking-tight text-foreground">
            {value}
          </h3>
          {trend && (
            <p className="text-sm text-green-500 flex items-center gap-1 font-medium">
              {trend}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
