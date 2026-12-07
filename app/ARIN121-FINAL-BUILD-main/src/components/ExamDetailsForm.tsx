import { FormEvent, KeyboardEvent, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { ExamFormValues, TopicItem, isFutureDateString } from "../utils/savedPlans";

interface ExamDetailsFormProps {
  values: ExamFormValues;
  onChange: (next: ExamFormValues) => void;
  onSubmit: (validValues: ExamFormValues) => void;
  isSubmitting: boolean;
  canReturnToPlan?: boolean;
  onReturnToPlan?: () => void;
}

interface FormErrors {
  courseName?: string;
  examDate?: string;
  examTime?: string;
  hoursPerDay?: string;
  topics?: string;
}

export function ExamDetailsForm({
  values,
  onChange,
  onSubmit,
  isSubmitting,
  canReturnToPlan = false,
  onReturnToPlan,
}: ExamDetailsFormProps) {
  const [topicDraft, setTopicDraft] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const topicInputRef = useRef<HTMLInputElement>(null);

  function updateField<K extends keyof ExamFormValues>(field: K, value: ExamFormValues[K]) {
    onChange({ ...values, [field]: value });
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function handleAddTopic() {
    const trimmed = topicDraft.trim();
    if (!trimmed) {
      topicInputRef.current?.focus();
      return;
    }

    const newTopic: TopicItem = {
      id: `topic-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: trimmed,
      confidence: 3,
    };

    onChange({
      ...values,
      topics: [...values.topics, newTopic],
    });
    setTopicDraft("");
    if (errors.topics) {
      setErrors((prev) => ({ ...prev, topics: undefined }));
    }
    topicInputRef.current?.focus();
  }

  function handleTopicKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleAddTopic();
    }
  }

  function handleConfidenceChange(id: string, confidence: number) {
    onChange({
      ...values,
      topics: values.topics.map((topic) =>
        topic.id === id ? { ...topic, confidence } : topic,
      ),
    });
  }

  function handleRemoveTopic(id: string) {
    onChange({
      ...values,
      topics: values.topics.filter((topic) => topic.id !== id),
    });
  }

  function validate(current: ExamFormValues): FormErrors {
    const nextErrors: FormErrors = {};

    if (current.courseName.trim().length === 0) {
      nextErrors.courseName = "Enter a course name.";
    }

    if (!current.examDate) {
      nextErrors.examDate = "Select an exam date.";
    } else if (!isFutureDateString(current.examDate)) {
      nextErrors.examDate = "Choose a future date.";
    }

    if (!current.examTime) {
      nextErrors.examTime = "Select an exam start time.";
    }

    const trimmedHours = current.hoursPerDay.trim();
    const parsedHours = Number(trimmedHours);
    if (!trimmedHours || Number.isNaN(parsedHours) || parsedHours < 0.5 || parsedHours > 12) {
      nextErrors.hoursPerDay = "Enter 0.5 to 12 hours.";
    }

    if (current.topics.length === 0) {
      nextErrors.topics = "Add at least one topic.";
    }

    return nextErrors;
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validate(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    onSubmit(values);
  }

  return (
    <main className="flex-1 px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-7">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Build your study plan
        </h2>
        <p className="text-[15px] text-slate-600 mt-1.5 leading-relaxed">
          Enter your exam details and I&apos;ll build a day-by-day plan.
        </p>
      </div>

      <form onSubmit={handleFormSubmit} noValidate className="space-y-6">
        {/* Two-column exam metadata fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          <div>
            <label
              htmlFor="course-name"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Course name
            </label>
            <input
              id="course-name"
              type="text"
              value={values.courseName}
              onChange={(e) => updateField("courseName", e.target.value)}
              placeholder="e.g. Organic Chemistry"
              aria-invalid={Boolean(errors.courseName)}
              aria-describedby={errors.courseName ? "course-name-error" : undefined}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 min-h-[44px] transition-colors ${
                errors.courseName
                  ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
                  : "border-slate-300 focus:border-blue-700 focus:ring-blue-700/20"
              }`}
            />
            {errors.courseName && (
              <p id="course-name-error" className="mt-1.5 text-xs font-medium text-red-600">
                {errors.courseName}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="exam-date"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Exam date
            </label>
            <input
              id="exam-date"
              type="date"
              value={values.examDate}
              onChange={(e) => updateField("examDate", e.target.value)}
              aria-invalid={Boolean(errors.examDate)}
              aria-describedby={errors.examDate ? "exam-date-error" : undefined}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-[15px] text-slate-900 focus:outline-none focus:ring-2 min-h-[44px] tabular-nums transition-colors ${
                errors.examDate
                  ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
                  : "border-slate-300 focus:border-blue-700 focus:ring-blue-700/20"
              }`}
            />
            {errors.examDate && (
              <p id="exam-date-error" className="mt-1.5 text-xs font-medium text-red-600">
                {errors.examDate}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="exam-time"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Exam start time
            </label>
            <input
              id="exam-time"
              type="time"
              value={values.examTime}
              onChange={(e) => updateField("examTime", e.target.value)}
              aria-invalid={Boolean(errors.examTime)}
              aria-describedby={errors.examTime ? "exam-time-error" : undefined}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-[15px] text-slate-900 focus:outline-none focus:ring-2 min-h-[44px] tabular-nums transition-colors ${
                errors.examTime
                  ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
                  : "border-slate-300 focus:border-blue-700 focus:ring-blue-700/20"
              }`}
            />
            {errors.examTime && (
              <p id="exam-time-error" className="mt-1.5 text-xs font-medium text-red-600">
                {errors.examTime}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="hours-per-day"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Study hours per day
            </label>
            <input
              id="hours-per-day"
              type="number"
              min={0.5}
              max={12}
              step={0.5}
              value={values.hoursPerDay}
              onChange={(e) => updateField("hoursPerDay", e.target.value)}
              placeholder="e.g. 2.5"
              aria-invalid={Boolean(errors.hoursPerDay)}
              aria-describedby={errors.hoursPerDay ? "hours-per-day-error" : undefined}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 min-h-[44px] tabular-nums transition-colors ${
                errors.hoursPerDay
                  ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
                  : "border-slate-300 focus:border-blue-700 focus:ring-blue-700/20"
              }`}
            />
            {errors.hoursPerDay && (
              <p id="hours-per-day-error" className="mt-1.5 text-xs font-medium text-red-600">
                {errors.hoursPerDay}
              </p>
            )}
          </div>
        </div>

        {/* Topics section */}
        <div className="pt-2 border-t border-slate-200">
          <label
            htmlFor="topic-input"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Topic
          </label>
          <div className="flex items-stretch gap-2.5">
            <input
              id="topic-input"
              ref={topicInputRef}
              type="text"
              value={topicDraft}
              onChange={(e) => setTopicDraft(e.target.value)}
              onKeyDown={handleTopicKeyDown}
              placeholder="e.g. Reaction mechanisms"
              aria-invalid={Boolean(errors.topics)}
              aria-describedby={errors.topics ? "topics-error" : undefined}
              className={`flex-1 rounded-xl border bg-white px-3.5 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 min-h-[44px] transition-colors ${
                errors.topics
                  ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
                  : "border-slate-300 focus:border-blue-700 focus:ring-blue-700/20"
              }`}
            />
            <button
              type="button"
              onClick={handleAddTopic}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 hover:border-slate-400 transition-colors whitespace-nowrap shrink-0 min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add topic</span>
            </button>
          </div>
          {errors.topics && (
            <p id="topics-error" className="mt-1.5 text-xs font-medium text-red-600">
              {errors.topics}
            </p>
          )}

          {values.topics.length > 0 && (
            <ul className="mt-4 divide-y divide-slate-200 border-t border-b border-slate-200">
              {values.topics.map((topic) => (
                <li key={topic.id} className="py-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[15px] font-medium text-slate-900 break-words leading-snug pt-0.5">
                      {topic.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTopic(topic.id)}
                      aria-label={`Remove topic ${topic.name}`}
                      className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors shrink-0 min-h-[32px] min-w-[32px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div>
                    <div className="flex items-center gap-3">
                      <label htmlFor={`confidence-${topic.id}`} className="sr-only">
                        Confidence for {topic.name}
                      </label>
                      <input
                        id={`confidence-${topic.id}`}
                        type="range"
                        min={1}
                        max={5}
                        step={1}
                        value={topic.confidence}
                        onChange={(e) =>
                          handleConfidenceChange(topic.id, Number(e.target.value))
                        }
                        className="flex-1 h-2 rounded-lg bg-slate-200 accent-blue-700 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                      />
                      <span className="w-6 text-right text-sm font-bold text-slate-900 tabular-nums shrink-0">
                        {topic.confidence}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-500 pr-9">
                      <span>1 = very weak</span>
                      <span>5 = very strong</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Submit row */}
        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-6 py-3 text-[15px] font-semibold text-white hover:bg-blue-800 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap min-h-[46px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
          >
            Build my plan
          </button>

          {canReturnToPlan && onReturnToPlan && (
            <button
              type="button"
              onClick={onReturnToPlan}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors rounded-xl min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
            >
              Back to current plan
            </button>
          )}
        </div>
      </form>
    </main>
  );
}
