import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowUp, Bookmark, BookmarkCheck, RotateCcw } from "lucide-react";
import { ExamDetailsForm } from "./components/ExamDetailsForm";
import { MarkdownMessage } from "./components/MarkdownMessage";
import { SavedPlansSection } from "./components/SavedPlansSection";
import {
  ExamFormValues,
  Message,
  SavedPlan,
  buildFirstUserMessage,
  createEmptyFormValues,
  formatExamDate,
  formatExamTime,
  formatHoursNumber,
  loadSavedPlans,
  persistSavedPlans,
  suggestPlanTitle,
} from "./utils/savedPlans";

const SUGGESTIONS = [
  { label: "I missed a day", starter: "I missed a day." },
  { label: "Change my hours per day", starter: "I need to change my hours per day." },
  { label: "Change my exam date", starter: "I need to change my exam date." },
] as const;

function formatTodayDate(date = new Date()): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function containsPlanTable(text: string): boolean {
  return /\|[^\n]+\|\r?\n\|[\s:|-]+\|/.test(text);
}

type ActiveView = "form" | "results" | "saved";

export default function App() {
  const [formValues, setFormValues] = useState<ExamFormValues>(() => createEmptyFormValues());
  const [submittedDetails, setSubmittedDetails] = useState<ExamFormValues | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [todayLabel, setTodayLabel] = useState(() => formatTodayDate());
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>(() => loadSavedPlans());
  const [activeView, setActiveView] = useState<ActiveView>("form");
  const [lastNonSavedView, setLastNonSavedView] = useState<"form" | "results">("form");
  const [savingMessage, setSavingMessage] = useState<Message | null>(null);
  const [saveTitle, setSaveTitle] = useState("");
  const [pendingOpenPlan, setPendingOpenPlan] = useState<SavedPlan | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cancelResetButtonRef = useRef<HTMLButtonElement>(null);
  const saveTitleInputRef = useRef<HTMLInputElement>(null);
  const cancelOpenButtonRef = useRef<HTMLButtonElement>(null);

  const hasActiveSession = messages.length > 0;

  const savedMessageIds = useMemo(
    () => new Set(savedPlans.map((p) => p.sourceMessageId).filter(Boolean)),
    [savedPlans],
  );

  // When submittedDetails is present, messages[0] is the formatted form prompt shown in the summary card.
  const displayedMessages = useMemo(
    () => (submittedDetails && messages[0]?.role === "user" ? messages.slice(1) : messages),
    [messages, submittedDetails],
  );

  useEffect(() => {
    persistSavedPlans(savedPlans);
  }, [savedPlans]);

  // Keep today's date fresh if the tab stays open across midnight
  useEffect(() => {
    const interval = setInterval(() => {
      const next = formatTodayDate();
      setTodayLabel((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  // Scroll smoothly when new follow-up messages arrive in results view
  useEffect(() => {
    if (activeView !== "results") return;
    if (displayedMessages.length <= 1 && !errorMessage) return;
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeView, displayedMessages.length, isLoading, errorMessage]);

  // Auto-resize follow-up textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input]);

  // Handle Escape key for reset, save, and open confirmation modals
  useEffect(() => {
    if (!showResetConfirm && !savingMessage && !pendingOpenPlan) return;
    if (showResetConfirm) {
      cancelResetButtonRef.current?.focus();
    } else if (savingMessage) {
      saveTitleInputRef.current?.focus();
      saveTitleInputRef.current?.select();
    } else if (pendingOpenPlan) {
      cancelOpenButtonRef.current?.focus();
    }
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowResetConfirm(false);
        setSavingMessage(null);
        setPendingOpenPlan(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showResetConfirm, savingMessage, pendingOpenPlan]);

  async function requestReply(conversation: Message[]) {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const currentDate = formatTodayDate();
      setTodayLabel(currentDate);

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: conversation.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          currentDate,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || "Something went wrong. Please try again.");
      }

      if (!data.reply || typeof data.reply !== "string") {
        throw new Error("Something went wrong. Please try again.");
      }

      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: data.reply,
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Something went wrong. Please try again.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }

  function handleBuildPlan(validValues: ExamFormValues) {
    const clonedDetails: ExamFormValues = {
      ...validValues,
      courseName: validValues.courseName.trim(),
      topics: validValues.topics.map((t) => ({ ...t, name: t.name.trim() })),
    };

    const firstMessage: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: buildFirstUserMessage(clonedDetails),
    };

    setFormValues(clonedDetails);
    setSubmittedDetails(clonedDetails);
    setMessages([firstMessage]);
    setInput("");
    setErrorMessage(null);
    setActiveView("results");
    setLastNonSavedView("results");
    window.scrollTo({ top: 0, behavior: "auto" });
    void requestReply([firstMessage]);
  }

  function sendFollowUpMessage(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setErrorMessage(null);
    void requestReply(nextMessages);
  }

  function handleFollowUpSubmit(e: FormEvent) {
    e.preventDefault();
    sendFollowUpMessage(input);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      sendFollowUpMessage(input);
    }
  }

  function handleRetry() {
    if (isLoading || messages.length === 0) return;
    void requestReply(messages);
  }

  function handleSuggestionClick(starter: string) {
    setInput(starter);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(starter.length, starter.length);
      }
    });
  }

  function handleEditDetails() {
    if (submittedDetails) {
      setFormValues(submittedDetails);
    }
    setActiveView("form");
    setLastNonSavedView("form");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function handleToggleSavedView() {
    if (activeView === "saved") {
      setActiveView(lastNonSavedView);
    } else {
      setLastNonSavedView(activeView);
      setActiveView("saved");
    }
  }

  function confirmNewPlan() {
    setShowResetConfirm(false);
    setFormValues(createEmptyFormValues());
    setSubmittedDetails(null);
    setMessages([]);
    setInput("");
    setErrorMessage(null);
    setIsLoading(false);
    setActiveView("form");
    setLastNonSavedView("form");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function handleStartSavePlan(message: Message) {
    setSaveTitle(suggestPlanTitle(messages, submittedDetails));
    setSavingMessage(message);
  }

  function handleConfirmSavePlan(e: FormEvent) {
    e.preventDefault();
    if (!savingMessage) return;
    const trimmedTitle = saveTitle.trim() || suggestPlanTitle(messages, submittedDetails);
    const msgIndex = messages.findIndex((m) => m.id === savingMessage.id);
    const snapshot = msgIndex >= 0 ? messages.slice(0, msgIndex + 1) : [...messages];

    const newPlan: SavedPlan = {
      id: `plan-${Date.now()}`,
      title: trimmedTitle,
      savedAt: new Date().toISOString(),
      planContent: savingMessage.content,
      messages: snapshot,
      sourceMessageId: savingMessage.id,
      formDetails: submittedDetails ?? undefined,
    };

    setSavedPlans((prev) => [newPlan, ...prev]);
    setSavingMessage(null);
    setSaveTitle("");
  }

  function handleDeleteSavedPlan(id: string) {
    setSavedPlans((prev) => prev.filter((p) => p.id !== id));
  }

  function loadPlanIntoResults(plan: SavedPlan) {
    setMessages(plan.messages);
    if (plan.formDetails) {
      setFormValues(plan.formDetails);
      setSubmittedDetails(plan.formDetails);
    } else {
      setSubmittedDetails(null);
    }
    setInput("");
    setErrorMessage(null);
    setIsLoading(false);
    setPendingOpenPlan(null);
    setActiveView("results");
    setLastNonSavedView("results");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function handleRequestOpenInChat(plan: SavedPlan) {
    const isSameConversation =
      plan.sourceMessageId && messages.some((m) => m.id === plan.sourceMessageId);
    if (hasActiveSession && !isSameConversation) {
      setPendingOpenPlan(plan);
      return;
    }
    loadPlanIntoResults(plan);
  }

  const formattedHoursLabel = submittedDetails
    ? `${formatHoursNumber(submittedDetails.hoursPerDay)} ${
        Number(submittedDetails.hoursPerDay) === 1 ? "hour" : "hours"
      }/day`
    : "";

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 flex flex-col">
      {/* Centered single-column shell */}
      <div className="flex-1 w-full max-w-3xl mx-auto bg-white sm:border-x sm:border-slate-200/80 flex flex-col min-h-dvh">
        {/* Header */}
        <header className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold tracking-tight text-slate-900 leading-tight">
              Study Planner
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 truncate">{todayLabel}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleSavedView}
              aria-pressed={activeView === "saved"}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer ${
                activeView === "saved"
                  ? "bg-blue-50 text-blue-700 border-blue-200"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Bookmark className="h-4 w-4" aria-hidden="true" />
              <span>{savedPlans.length > 0 ? `Saved (${savedPlans.length})` : "Saved"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
            >
              New plan
            </button>
          </div>
        </header>

        {activeView === "saved" ? (
          <SavedPlansSection
            plans={savedPlans}
            onBackToChat={() => setActiveView(lastNonSavedView)}
            onOpenInChat={handleRequestOpenInChat}
            onDeletePlan={handleDeleteSavedPlan}
          />
        ) : activeView === "form" ? (
          <ExamDetailsForm
            values={formValues}
            onChange={setFormValues}
            onSubmit={handleBuildPlan}
            isSubmitting={isLoading}
            canReturnToPlan={hasActiveSession}
            onReturnToPlan={() => {
              setActiveView("results");
              setLastNonSavedView("results");
            }}
          />
        ) : (
          <main className="flex-1 px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
            {/* Summary card */}
            {submittedDetails && (
              <section
                aria-label="Exam details summary"
                className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-900 truncate">
                    {submittedDetails.courseName}
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
                    {formatExamDate(submittedDetails.examDate)} at{" "}
                    {formatExamTime(submittedDetails.examTime)}
                    <span className="mx-1.5 text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    {formattedHoursLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleEditDetails}
                  className="self-start sm:self-center text-sm font-medium text-blue-700 hover:text-blue-800 underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded cursor-pointer"
                >
                  Edit details
                </button>
              </section>
            )}

            {/* Plan & follow-up conversation */}
            <div className="flex-1 space-y-5" aria-live="polite">
              {displayedMessages.map((message, index) => {
                if (message.role === "user") {
                  return (
                    <div key={message.id} className="flex justify-end">
                      <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tr-sm bg-blue-700 px-4 py-3 sm:px-5 sm:py-3.5 text-[15px] leading-relaxed text-white whitespace-pre-wrap break-words">
                        {message.content}
                      </div>
                    </div>
                  );
                }

                const hasTable = containsPlanTable(message.content);
                const isAlreadySaved = savedMessageIds.has(message.id);
                const isInitialReply = index === 0 && submittedDetails !== null;
                return (
                  <div key={message.id} className="flex justify-start">
                    <div
                      className={`${
                        hasTable || isInitialReply
                          ? "w-full"
                          : "max-w-[92%] sm:max-w-[85%]"
                      } rounded-2xl rounded-tl-sm bg-slate-100 px-4 py-3.5 sm:px-5 sm:py-4`}
                    >
                      <MarkdownMessage content={message.content} />
                      {hasTable && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex items-center justify-end">
                          {isAlreadySaved ? (
                            <button
                              type="button"
                              onClick={() => {
                                setLastNonSavedView("results");
                                setActiveView("saved");
                              }}
                              className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-medium text-blue-700 hover:text-blue-800 transition-colors py-1 px-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                            >
                              <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Saved · View in Saved plans</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleStartSavePlan(message)}
                              className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-medium text-slate-700 hover:text-blue-700 transition-colors py-1 px-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                            >
                              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Save plan</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {isLoading && (
                <div className="flex justify-start">
                  <div
                    className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm bg-slate-100 px-4 py-2.5 text-sm text-slate-600"
                    role="status"
                    aria-label="Planning"
                  >
                    <span>Planning...</span>
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-slate-400" />
                      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-slate-400" />
                      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-slate-400" />
                    </span>
                  </div>
                </div>
              )}

              {errorMessage && !isLoading && (
                <div className="flex justify-start">
                  <div
                    className="max-w-[92%] sm:max-w-[85%] rounded-2xl rounded-tl-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 flex flex-wrap items-center gap-3"
                    role="alert"
                  >
                    <span className="inline-flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
                      <span>{errorMessage}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleRetry}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-red-700 border border-red-300 hover:bg-red-100/60 transition-colors min-h-[36px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Follow-up box below the plan */}
            <section
              aria-labelledby="followup-heading"
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
            >
              <h3 id="followup-heading" className="text-sm font-semibold text-slate-900">
                Need to change something?
              </h3>

              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Quick update suggestions"
              >
                {SUGGESTIONS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleSuggestionClick(item.starter)}
                    disabled={isLoading}
                    className="px-3 py-1.5 text-xs sm:text-[13px] font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 min-h-[34px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleFollowUpSubmit} className="flex items-end gap-2.5">
                <label htmlFor="followup-input" className="sr-only">
                  Need to change something?
                </label>
                <textarea
                  id="followup-input"
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="e.g. I missed Tuesday, or reply to a question..."
                  rows={1}
                  className="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20 min-h-[44px] max-h-[144px]"
                />
                <button
                  type="submit"
                  disabled={isLoading || input.trim().length === 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                >
                  <span>Send</span>
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </section>
          </main>
        )}
      </div>

      {/* Save plan dialog */}
      {savingMessage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
          onClick={() => setSavingMessage(null)}
        >
          <form
            onSubmit={handleConfirmSavePlan}
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-dialog-title"
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-lg border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="save-dialog-title" className="text-base font-semibold text-slate-900">
              Save study plan
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Give this plan a name so you can find it easily later.
            </p>
            <label htmlFor="save-plan-name" className="sr-only">
              Plan name
            </label>
            <input
              id="save-plan-name"
              ref={saveTitleInputRef}
              type="text"
              value={saveTitle}
              onChange={(e) => setSaveTitle(e.target.value)}
              placeholder="e.g. Organic Chemistry Midterm"
              maxLength={80}
              className="mt-3.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20 min-h-[40px]"
            />
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSavingMessage(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
              >
                Save plan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm replacing active plan with a saved plan */}
      {pendingOpenPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
          onClick={() => setPendingOpenPlan(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="open-plan-dialog-title"
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-lg border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <p
              id="open-plan-dialog-title"
              className="text-[15px] font-medium text-slate-900 leading-relaxed"
            >
              Open &ldquo;{pendingOpenPlan.title}&rdquo;? This will replace your current plan.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                ref={cancelOpenButtonRef}
                type="button"
                onClick={() => setPendingOpenPlan(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => loadPlanIntoResults(pendingOpenPlan)}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
              >
                Open plan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation dialog for New plan */}
      {showResetConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
          onClick={() => setShowResetConfirm(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-dialog-title"
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-lg border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <p
              id="reset-dialog-title"
              className="text-[15px] font-medium text-slate-900 leading-relaxed"
            >
              Start over? This will clear your current plan.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                ref={cancelResetButtonRef}
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmNewPlan}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
              >
                Start over
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
