import { useState } from "react";
import { ArrowLeft, Bookmark, ChevronRight, MessageSquare, Trash2 } from "lucide-react";
import { MarkdownMessage } from "./MarkdownMessage";
import { SavedPlan, formatSavedDate } from "../utils/savedPlans";

interface SavedPlansSectionProps {
  plans: SavedPlan[];
  onBackToChat: () => void;
  onOpenInChat: (plan: SavedPlan) => void;
  onDeletePlan: (id: string) => void;
}

export function SavedPlansSection({
  plans,
  onBackToChat,
  onOpenInChat,
  onDeletePlan,
}: SavedPlansSectionProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const selectedPlan = plans.find((p) => p.id === selectedId) ?? null;

  function handleConfirmDelete(id: string) {
    onDeletePlan(id);
    setPendingDeleteId(null);
    if (selectedId === id) {
      setSelectedId(null);
    }
  }

  if (selectedPlan) {
    return (
      <section
        className="flex-1 px-4 sm:px-6 py-6 sm:py-8 flex flex-col"
        aria-label={`Saved plan: ${selectedPlan.title}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              setPendingDeleteId(null);
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors min-h-[36px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded-md cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>All saved plans</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenInChat(selectedPlan)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              <span>Open in chat</span>
            </button>

            {pendingDeleteId === selectedPlan.id ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPendingDeleteId(null)}
                  className="px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmDelete(selectedPlan.id)}
                  className="px-3 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors whitespace-nowrap min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPendingDeleteId(selectedPlan.id)}
                aria-label={`Remove ${selectedPlan.title}`}
                className="inline-flex items-center justify-center px-3 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:text-red-700 hover:border-red-300 hover:bg-red-50/60 transition-colors min-h-[40px] min-w-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="pt-5 pb-4">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            {selectedPlan.title}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Saved {formatSavedDate(selectedPlan.savedAt)}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-100 px-4 py-4 sm:px-5 sm:py-5">
          <MarkdownMessage content={selectedPlan.planContent} />
        </div>
      </section>
    );
  }

  return (
    <section
      className="flex-1 px-4 sm:px-6 py-6 sm:py-8 flex flex-col"
      aria-label="Saved study plans"
    >
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            Saved plans
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {plans.length === 0
              ? "Stored in this browser"
              : `${plans.length} saved ${plans.length === 1 ? "plan" : "plans"} · Stored in this browser`}
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToChat}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to chat</span>
        </button>
      </div>

      {plans.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-16 px-4">
          <Bookmark className="h-8 w-8 text-slate-300 mb-3" aria-hidden="true" />
          <p className="text-[15px] font-medium text-slate-900">No saved plans yet</p>
          <p className="text-sm text-slate-500 mt-1.5 max-w-sm leading-relaxed">
            Once a study plan appears in chat, click Save plan underneath it to bookmark it here for later.
          </p>
          <button
            type="button"
            onClick={onBackToChat}
            className="mt-5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
          >
            Return to chat
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 mt-2">
          {plans.map((plan) => {
            const isConfirmingDelete = pendingDeleteId === plan.id;
            return (
              <li
                key={plan.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(plan.id);
                    setPendingDeleteId(null);
                  }}
                  className="group text-left min-w-0 flex-1 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[15px] font-semibold text-slate-900 group-hover:text-blue-700 transition-colors truncate">
                      {plan.title}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 text-slate-400 group-hover:text-blue-700 group-hover:translate-x-0.5 transition-all shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Saved {formatSavedDate(plan.savedAt)}
                  </p>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {isConfirmingDelete ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors min-h-[36px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirmDelete(plan.id)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors min-h-[36px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                      >
                        Remove
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setSelectedId(plan.id)}
                        className="px-3 py-1.5 text-xs sm:text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100/80 transition-colors whitespace-nowrap min-h-[36px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenInChat(plan)}
                        className="px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap min-h-[36px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                      >
                        Open in chat
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(plan.id)}
                        aria-label={`Remove ${plan.title}`}
                        className="inline-flex items-center justify-center p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors min-h-[36px] min-w-[36px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
