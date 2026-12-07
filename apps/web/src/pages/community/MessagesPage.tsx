import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ConversationDto, DirectMessageDto } from "@skillsphere/shared-types";
import { ChevronLeft, MessageSquare, Send } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/FormControls";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useRealtimeSocket } from "@/hooks/useRealtimeSocket";
import { ApiClientError } from "@/services/apiClient";
import {
  getConversationMessages,
  listConversations,
  markConversationRead,
  openConversation,
  sendConversationMessage,
} from "@/services/communityService";
import { useAuthStore } from "@/store/authStore";
import { formatDateTime } from "@/utils/dateTime";

export function MessagesPage() {
  const user = useAuthStore((state) => state.user);
  const [searchParams] = useSearchParams();

  const [conversations, setConversations] = useState<ConversationDto[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<DirectMessageDto[]>([]);
  const [composer, setComposer] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const threadScrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (threadScrollContainerRef.current) {
      threadScrollContainerRef.current.scrollTop = threadScrollContainerRef.current.scrollHeight;
    }
  }, [messages, activeId]);

  const loadConversations = useCallback(async () => {
    try {
      const list = await listConversations();
      setConversations(list);
      return list;
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Unable to load inbox.");
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  const selectConversation = useCallback(async (conversationId: string) => {
    setActiveId(conversationId);
    setError(null);
    try {
      const data = await getConversationMessages(conversationId);
      setMessages(data.messages);
      if (threadEndRef.current && window.innerWidth < 1024) {
        threadEndRef.current.scrollIntoView?.({ behavior: "smooth", block: "start" });
      }
      try {
        await markConversationRead(conversationId);
        setConversations((prev) =>
          prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)),
        );
      } catch {
        // Non-fatal if read status sync fails
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load conversation.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    const recipientId = searchParams.get("recipient");
    const courseId = searchParams.get("courseId");
    const requestedConvId = searchParams.get("conversation");

    const init = async () => {
      if (recipientId && recipientId !== user?.id) {
        try {
          const opened = await openConversation({
            recipientId,
            courseId: courseId ?? null,
          });
          if (!active) return;
          setActiveId(opened.conversation.id);
          setMessages(opened.messages);
        } catch (err) {
          if (active) {
            setError(
              err instanceof ApiClientError ? err.message : "Could not open direct message thread.",
            );
          }
        }
      }

      const list = await loadConversations();
      if (!active) return;
      const targetId = requestedConvId ?? (!recipientId ? list[0]?.id : null);
      if (targetId) {
        await selectConversation(targetId);
      }
    };

    void init();
    return () => {
      active = false;
    };
  }, [loadConversations, searchParams, selectConversation, user?.id]);

  useRealtimeSocket({
    onMessageNew: (payload) => {
      const data = payload as { message?: DirectMessageDto };
      const msg = data?.message;
      if (!msg) return;
      if (msg.conversationId === activeId) {
        setMessages((prev) =>
          prev.some((existing) => existing.id === msg.id) ? prev : [...prev, msg],
        );
      }
      void loadConversations();
    },
  });

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeId || !composer.trim() || isSending) return;
    setError(null);
    setIsSending(true);
    try {
      const sent = await sendConversationMessage(activeId, composer.trim());
      setComposer("");
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      await loadConversations();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to send message.");
    } finally {
      setIsSending(false);
    }
  };

  const activeConversation = conversations.find((c) => c.id === activeId) ?? null;

  return (
    <>
      <PageMeta
        title="Messages & Inbox"
        description="Direct messaging between learners and SkillSphere instructors."
      />

      <section className="border-b border-border-subtle bg-surface-card py-8">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Direct Messaging"
            eyebrowTone="violet"
            title="Messages Inbox"
            description="Private 1:1 threads with course instructors and learners."
          />
        </Container>
      </section>

      <section className="py-8">
        <Container>
          {error ? (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-4">
              <CardContent className="space-y-3">
                <h2 className="text-sm font-bold text-text-main">Conversations</h2>
                {isLoading ? (
                  <p className="text-xs text-text-secondary">Loading inbox...</p>
                ) : conversations.length === 0 ? (
                  <p className="text-xs text-text-secondary">
                    No direct messages yet. Visit any course detail page to message its instructor.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {conversations.map((conv) => {
                      const peer = conv.participants?.find((p) => p.userId !== user?.id);
                      const selected = conv.id === activeId;
                      return (
                        <li key={conv.id}>
                          <button
                            type="button"
                            onClick={() => void selectConversation(conv.id)}
                            className={`w-full rounded-xl border p-3 text-left transition ${
                              selected
                                ? "border-brand-primary bg-brand-primary/5"
                                : "border-border-subtle bg-surface-bg hover:bg-surface-card"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-semibold text-text-main">
                                {peer?.fullName ?? "Conversation"}
                              </span>
                              {conv.unreadCount > 0 ? (
                                <Badge tone="violet">{conv.unreadCount}</Badge>
                              ) : null}
                            </div>
                            {conv.courseTitle ? (
                              <p className="mt-0.5 truncate text-[11px] font-medium text-brand-primary">
                                {conv.courseTitle}
                              </p>
                            ) : null}
                            <p className="mt-1 truncate text-xs text-text-secondary">
                              {conv.lastMessagePreview || "No messages yet"}
                            </p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            <div ref={threadEndRef} className="lg:col-span-8">
              <Card>
                <CardContent className="space-y-4">
                  {!activeConversation ? (
                    <div className="flex min-h-[260px] flex-col items-center justify-center text-center text-sm text-text-secondary">
                      <MessageSquare className="mb-2 h-8 w-8 text-text-secondary/60" />
                      Select a conversation on the left to view messages.
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                        <div>
                          <h2 className="text-base font-bold text-text-main">
                            {activeConversation.participants?.find((p) => p.userId !== user?.id)
                              ?.fullName ?? "Direct Message"}
                          </h2>
                          {activeConversation.courseTitle ? (
                            <p className="text-xs text-text-secondary">
                              Course context: {activeConversation.courseTitle}
                            </p>
                          ) : null}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="lg:hidden"
                          onClick={() => window.scrollTo?.({ top: 0, behavior: "smooth" })}
                        >
                          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          Inbox
                        </Button>
                      </div>

                      <div
                        ref={threadScrollContainerRef}
                        className="max-h-96 space-y-2.5 overflow-y-auto rounded-xl border border-border-subtle bg-surface-bg p-4"
                      >
                        {messages.length === 0 ? (
                          <p className="text-xs text-text-secondary">
                            Send the first message below.
                          </p>
                        ) : (
                          messages.map((msg) => {
                            const isMine = msg.senderId === user?.id;
                            return (
                              <div
                                key={msg.id}
                                className={`max-w-lg rounded-xl px-3.5 py-2.5 text-sm ${
                                  isMine
                                    ? "ml-auto bg-brand-primary text-white"
                                    : "mr-auto border border-border-subtle bg-surface-card text-text-main"
                                }`}
                              >
                                <p className="whitespace-pre-line">{msg.body}</p>
                                <p
                                  className={`mt-1 text-[10px] ${
                                    isMine ? "text-white/80" : "text-text-secondary"
                                  }`}
                                >
                                  {msg.senderName ?? "User"} •{" "}
                                  {formatDateTime(msg.createdAt, {
                                    timeZone: user?.timezone,
                                    language: user?.preferredLanguage,
                                  })}
                                </p>
                              </div>
                            );
                          })
                        )}
                      </div>

                      <form onSubmit={handleSend} className="flex items-end gap-2">
                        <div className="flex-1">
                          <Input
                            label="Message"
                            placeholder="Write your reply..."
                            value={composer}
                            onChange={(e) => setComposer(e.target.value)}
                          />
                        </div>
                        <Button
                          type="submit"
                          variant="primary"
                          size="md"
                          disabled={isSending || !composer.trim()}
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          {isSending ? "Sending..." : "Send"}
                        </Button>
                      </form>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
