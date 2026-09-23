import { BellRing } from "lucide-react";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, SectionHeading } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { notificationRepository } from "@/db/repositories/platform.repository";
import { authService } from "@/services/auth/auth.service";
import { formatRelative } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifications · FairHire" };

export default async function NotificationsPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  const items = await notificationRepository.list(session.sub, 40);

  return (
    <div>
      <SectionHeading title="Notifications" description="Account, application and interview activity." />
      {items.length === 0 ? (
        <EmptyState icon={<BellRing className="h-5 w-5" />} title="Nothing yet" description="Activity across your workspace will appear here." />
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
                <div className="min-w-0">
                  <p className="font-medium">{item.title}</p>
                  <p className="text-sm text-[var(--muted-foreground)]">{item.message}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={item.read ? "default" : "primary"}>{item.type.toLowerCase()}</Badge>
                  <span className="text-xs text-[var(--muted-foreground)]">{formatRelative(item.createdAt.toISOString())}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
