/**
 * A task's category, read from its title, so each row gets a picture and a
 * tile color: "Call the dentist" is a call, "Pay rent" is money. Pure, so it
 * runs the same on the server, in the browser, and in tests.
 */

export type Category =
  | "call"
  | "money"
  | "mail"
  | "food"
  | "shop"
  | "travel"
  | "health"
  | "event"
  | "study"
  | "home"
  | "work"
  | "task";

export type Tone = "peach" | "mint" | "sky" | "butter" | "lilac" | "rose";

// First match wins, so the order matters: "Book train tickets" is travel, not reading.
const RULES: [Category, RegExp][] = [
  ["call", /\b(call|calls|phone|ring|dial|facetime|whatsapp|zoom)\b/],
  ["money", /\b(pay|paid|bill|bills|rent|invoice|bank|tax|taxes|money|salary|fee|fees|budget|loan|emi|transfer|insurance|refund)\b/],
  ["food", /\b(coffee|tea|lunch|dinner|breakfast|brunch|eat|food|cook|cooking|bake|restaurant|cafe|snack|meal|pizza|groceries|grocery)\b/],
  ["shop", /\b(buy|shop|shopping|order|store|amazon|myntra|flipkart|market|pick up|pickup|dry cleaning)\b/],
  ["travel", /\b(drive|car|uber|ola|taxi|cab|train|flight|ticket|tickets|travel|trip|airport|bus|metro|passport|visa|hotel)\b/],
  ["health", /\b(doctor|dentist|gym|run|running|workout|yoga|walk|health|medicine|pill|pills|exercise|swim|meditate|sleep|hospital|clinic|therapy)\b/],
  ["event", /\b(birthday|party|gift|card|celebrate|wedding|anniversary)\b/],
  ["mail", /\b(e-?mail|mail|reply|message|text|send|dm|letter|inbox|post)\b/],
  ["study", /\b(read|reading|study|book|books|learn|course|homework|exam|class|lecture|notes|research)\b/],
  ["home", /\b(clean|cleaning|laundry|wash|plants?|water|fix|repair|home|house|dishes|garden|bike)\b/],
  ["work", /\b(meeting|report|work|project|deck|review|client|planning|plan|presentation|slides|draft|standup|interview|office|team|code|deploy)\b/],
];

export function categoryFor(title: string): Category {
  const text = title.toLowerCase();
  for (const [category, pattern] of RULES) if (pattern.test(text)) return category;
  return "task";
}

export const CATEGORY_TONE: Record<Category, Tone> = {
  call: "sky",
  money: "butter",
  mail: "lilac",
  food: "peach",
  shop: "rose",
  travel: "sky",
  health: "mint",
  event: "rose",
  study: "butter",
  home: "mint",
  work: "lilac",
  task: "peach",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  call: "Calls",
  money: "Money",
  mail: "Messages",
  food: "Food",
  shop: "Shopping",
  travel: "Travel",
  health: "Health",
  event: "Events",
  study: "Learning",
  home: "Home",
  work: "Work",
  task: "Other",
};
