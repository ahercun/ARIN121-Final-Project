export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface TopicItem {
  id: string;
  name: string;
  confidence: number;
}

export interface ExamFormValues {
  courseName: string;
  examDate: string; // YYYY-MM-DD
  examTime: string; // HH:MM (24-hour)
  hoursPerDay: string;
  topics: TopicItem[];
}

export interface SavedPlan {
  id: string;
  title: string;
  savedAt: string;
  planContent: string;
  messages: Message[];
  sourceMessageId?: string;
  formDetails?: ExamFormValues;
}

export function createEmptyFormValues(): ExamFormValues {
  return {
    courseName: "",
    examDate: "",
    examTime: "",
    hoursPerDay: "",
    topics: [],
  };
}

export function isFutureDateString(dateStr: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const selected = new Date(year, month - 1, day);
  if (
    selected.getFullYear() !== year ||
    selected.getMonth() !== month - 1 ||
    selected.getDate() !== day
  ) {
    return false;
  }
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return selected.getTime() > todayStart.getTime();
}

export function formatExamDate(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatExamTime(timeStr: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(timeStr);
  if (!match) return timeStr;
  const hour24 = Number(match[1]);
  const minutes = match[2];
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minutes} ${period}`;
}

export function formatHoursNumber(hoursStr: string): string {
  const num = Number(hoursStr);
  if (Number.isNaN(num)) return hoursStr.trim();
  return Number.isInteger(num) ? String(num) : String(num);
}

export function buildFirstUserMessage(values: ExamFormValues): string {
  const course = values.courseName.trim();
  const formattedDate = formatExamDate(values.examDate);
  const formattedTime = formatExamTime(values.examTime);
  const formattedHours = formatHoursNumber(values.hoursPerDay);
  const topicLines = values.topics
    .map((topic) => `${topic.name.trim()}: ${topic.confidence}`)
    .join("\n");

  return `Course: ${course}. Exam date: ${formattedDate}. Exam start time: ${formattedTime}. Study hours per day: ${formattedHours}. Topics (confidence 1-5):\n${topicLines}`;
}

const STORAGE_KEY = "study-planner-saved-plans-v1";

export function loadSavedPlans(): SavedPlan[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is SavedPlan => {
      if (!item || typeof item !== "object") return false;
      const record = item as Record<string, unknown>;
      return (
        typeof record.id === "string" &&
        typeof record.title === "string" &&
        typeof record.savedAt === "string" &&
        typeof record.planContent === "string" &&
        Array.isArray(record.messages)
      );
    });
  } catch {
    return [];
  }
}

export function persistSavedPlans(plans: SavedPlan[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
  } catch {
    // Ignore storage quota or private-mode errors silently
  }
}

export function suggestPlanTitle(
  messages: Message[],
  formDetails?: ExamFormValues | null,
): string {
  const formCourse = formDetails?.courseName.trim();
  if (formCourse) {
    return formCourse.length <= 60
      ? formCourse
      : `${formCourse.slice(0, 57).trimEnd()}...`;
  }
  const firstUserMsg = messages.find((m) => m.role === "user");
  if (firstUserMsg) {
    const courseMatch = /^Course:\s*([^.\n]+)/i.exec(firstUserMsg.content.trim());
    const raw = courseMatch ? courseMatch[1] : firstUserMsg.content;
    const cleaned = raw
      .replace(/\s+/g, " ")
      .replace(/[.?!]+$/, "")
      .trim();
    if (cleaned.length > 0 && cleaned.length <= 60) {
      return cleaned;
    }
    if (cleaned.length > 60) {
      return `${cleaned.slice(0, 57).trimEnd()}...`;
    }
  }
  const dateStr = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date());
  return `Study plan · ${dateStr}`;
}

export function formatSavedDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
