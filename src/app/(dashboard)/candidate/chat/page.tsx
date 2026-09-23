import { redirect } from "next/navigation";
import { SectionHeading } from "@/components/ui/card";
import { ChatWorkspace } from "@/features/chat/components/chat-workspace";
import { authService } from "@/services/auth/auth.service";
import { chatService } from "@/services/chat/chat.service";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  const chats = await chatService.listChats(session.sub);

  return (
    <div>
      <SectionHeading title="AI assistant" description="Career, recruitment and computer science guidance with full conversation memory." />
      <ChatWorkspace
        initialChats={chats.map((chat) => ({ id: chat.id, title: chat.title, updatedAt: chat.updatedAt.toISOString() }))}
        userName={session.name}
      />
    </div>
  );
}
