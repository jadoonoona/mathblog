/** Presentation-only translations; model inputs, formulas and export schemas stay shared. */
import koMessages from "../data/real-estate-finance-ko.json" with { type: "json" };
import { controlGroups } from "./real-estate-controls.ts";
export type FinanceLanguage = "en" | "ko";
export const messages: Record<string, string> = koMessages;
const translatedMessages = new Set(Object.values(messages));
export function createTranslator(lang: FinanceLanguage) {
  return (message: string): string =>
    lang === "ko" ? (messages[message] ?? message) : message;
}
export function translateModelError(
  message: string,
  lang: FinanceLanguage,
): string {
  if (lang === "en") return message;
  if (translatedMessages.has(message)) return message;
  const t = createTranslator(lang);
  if (messages[message]) return t(message);
  const match = message.match(/^([a-z_]+): (.+)$/);
  if (match) {
    const field = controlGroups
      .flatMap((g) => g.fields)
      .find((f) => f.key === match[1]);
    return `${field ? t(field.label) : "입력값"}: ${t(match[2])}`;
  }
  return "계산 결과를 표시할 수 없습니다. 입력값과 데이터 상태를 확인해 주세요.";
}
