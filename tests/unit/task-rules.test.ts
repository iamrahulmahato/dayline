import { describe, expect, it } from "vitest";
import { applyTaskRules, TaskRuleError, type TaskState } from "@/lib/server/task-rules";

const NOW = new Date("2026-12-14T10:00:00Z");
const at = (iso: string) => new Date(iso);

function open(fields: Partial<TaskState> = {}): TaskState {
  return {
    status: "open",
    due_on: "2026-12-14",
    due_at: null,
    top_rank: null,
    remind_at: null,
    nag_count: 0,
    completed_at: null,
    ...fields,
  };
}

describe("task rules", () => {
  it("arms a reminder for a new task with a future time, minus the lead time", () => {
    const state = applyTaskRules(null, open({ due_at: at("2026-12-14T12:00:00Z") }), { now: NOW, leadMinutes: 10 });
    expect(state.remind_at?.toISOString()).toBe("2026-12-14T11:50:00.000Z");
    expect(state.nag_count).toBe(0);
  });

  it("doesn't arm a reminder for a time that has passed", () => {
    const state = applyTaskRules(null, open({ due_at: at("2026-12-14T09:00:00Z") }), { now: NOW, leadMinutes: 0 });
    expect(state.remind_at).toBeNull();
  });

  it("finishing a task stamps it, frees its Top 3 place, and stops its reminder", () => {
    const before = open({ due_at: at("2026-12-14T12:00:00Z"), remind_at: at("2026-12-14T12:00:00Z"), top_rank: 1 });
    const state = applyTaskRules(before, { ...before, status: "done" }, { now: NOW, leadMinutes: 0 });
    expect(state.completed_at).toEqual(NOW);
    expect(state.top_rank).toBeNull();
    expect(state.remind_at).toBeNull();
  });

  it("keeps the first completion time when a done task is saved again", () => {
    const done = open({ status: "done", completed_at: at("2026-12-14T08:00:00Z") });
    const state = applyTaskRules(done, { ...done }, { now: NOW, leadMinutes: 0 });
    expect(state.completed_at?.toISOString()).toBe("2026-12-14T08:00:00.000Z");
  });

  it("reopening clears the completion, resets the repeat count, and re-arms", () => {
    const done = open({ status: "done", completed_at: at("2026-12-14T08:00:00Z"), due_at: at("2026-12-14T15:00:00Z"), nag_count: 2 });
    const state = applyTaskRules(done, { ...done, status: "open" }, { now: NOW, leadMinutes: 0 });
    expect(state.completed_at).toBeNull();
    expect(state.nag_count).toBe(0);
    expect(state.remind_at?.toISOString()).toBe("2026-12-14T15:00:00.000Z");
  });

  it("a new time resets the repeat count and re-arms", () => {
    const before = open({ due_at: at("2026-12-14T09:30:00Z"), remind_at: at("2026-12-14T10:15:00Z"), nag_count: 2 });
    const state = applyTaskRules(before, { ...before, due_at: at("2026-12-14T13:00:00Z") }, { now: NOW, leadMinutes: 0 });
    expect(state.nag_count).toBe(0);
    expect(state.remind_at?.toISOString()).toBe("2026-12-14T13:00:00.000Z");
  });

  it("keeps a reminder time that was set on purpose (snooze)", () => {
    const before = open({ due_at: at("2026-12-14T09:30:00Z"), nag_count: 1 });
    const until = at("2026-12-14T11:00:00Z");
    const state = applyTaskRules(
      before,
      { ...before, due_at: until, remind_at: until },
      { now: NOW, leadMinutes: 30, remindAtGiven: true },
    );
    expect(state.remind_at).toEqual(until);
    expect(state.nag_count).toBe(0);
  });

  it("leaves a booked repeat alone when other fields change", () => {
    const before = open({ due_at: at("2026-12-14T09:30:00Z"), remind_at: at("2026-12-14T10:15:00Z"), nag_count: 1 });
    const state = applyTaskRules(before, { ...before }, { now: NOW, leadMinutes: 0 });
    expect(state.remind_at?.toISOString()).toBe("2026-12-14T10:15:00.000Z");
    expect(state.nag_count).toBe(1);
  });

  it("refuses a time without a day", () => {
    expect(() =>
      applyTaskRules(null, open({ due_on: null, due_at: at("2026-12-14T12:00:00Z") }), { now: NOW, leadMinutes: 0 }),
    ).toThrow(TaskRuleError);
  });
});
