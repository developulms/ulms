import test from "node:test";
import assert from "node:assert/strict";
import {
  isCalendarList, isTimetable, isTimetableList, isTimetableSlot,
  formatTimetableTime, parseTimetableTime, splitTimetableIds
} from "./timetable-workspace-contract.mjs";

const slot = { id: "slot-1", dayOfWeek: 1, startMinute: 540, endMinute: 600, roomId: "room-1", staffIds: ["staff-1"], cohortIds: ["cohort-1"] };
const timetable = { _id: "timetable:tenant:calendar:TERM1", calendarId: "calendar", termCode: "TERM1", timezone: "Europe/Amsterdam", status: "draft", updatedAt: "2026-12-21T12:00:00.000Z", slots: [slot] };

test("validates calendar lists and nested academic terms", () => {
  assert.equal(isCalendarList([{ _id: "calendar", name: "2026/27", timezone: "Europe/Amsterdam", status: "published", terms: [{ code: "TERM1", name: "Term 1", status: "active" }] }]), true);
  assert.equal(isCalendarList([{ _id: "calendar", name: "2026/27", timezone: "UTC", status: "published", terms: [{ code: 1 }] }]), false);
});

test("validates timetable documents and nested slots", () => {
  assert.equal(isTimetable(timetable), true);
  assert.equal(isTimetableList([timetable]), true);
  assert.equal(isTimetable({ ...timetable, slots: [{ ...slot, dayOfWeek: 8 }] }), false);
  assert.equal(isTimetable({ ...timetable, slots: [{ ...slot, endMinute: 540 }] }), false);
  assert.equal(isTimetableSlot({ ...slot, staffIds: "staff-1" }), false);
});

test("formats and parses bounded minute-of-day values", () => {
  assert.equal(formatTimetableTime(540), "09:00");
  assert.equal(formatTimetableTime(1440), "24:00");
  assert.equal(formatTimetableTime(-1), "");
  assert.equal(parseTimetableTime("09:30"), 570);
  assert.equal(parseTimetableTime("24:00"), 1440);
  assert.equal(parseTimetableTime("24:01"), -1);
  assert.equal(parseTimetableTime("9:30"), -1);
});

test("splits resource identifiers without empty entries", () => {
  assert.deepEqual(splitTimetableIds("staff-1, staff-2,, staff-3 "), ["staff-1", "staff-2", "staff-3"]);
});
