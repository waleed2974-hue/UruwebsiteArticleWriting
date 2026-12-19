import en from "@/messages/en.json";
import ur from "@/messages/ur.json";
import type { Lang } from "./lang";

export * from "./lang";
export type Messages = typeof en;

const all: Record<Lang, Messages> = { ur, en };
export const getMessages = (l: Lang): Messages => all[l];
