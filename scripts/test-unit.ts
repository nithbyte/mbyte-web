/**
 * Fast unit tests for pure helpers (no backend needed).
 * Run: npm run test:unit
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveReportPeriod } from "../src/services/reportService";
import { describeRequestError, shouldRetryQuery } from "../src/lib/query-client";
import { ApiError } from "../src/lib/api-client";

test("resolveReportPeriod uses the selected report date (1-12 month)", () => {
  assert.deepEqual(resolveReportPeriod("2026-03-15"), { year: 2026, month: 3 });
  assert.deepEqual(resolveReportPeriod("2025-12-01T10:00:00Z"), { year: 2025, month: 12 });
});

test("resolveReportPeriod defaults to the current month instead of a hard-coded one", () => {
  const now = new Date();
  assert.deepEqual(resolveReportPeriod(), { year: now.getFullYear(), month: now.getMonth() + 1 });
  assert.deepEqual(resolveReportPeriod("not-a-date"), { year: now.getFullYear(), month: now.getMonth() + 1 });
});

test("shouldRetryQuery does not retry client errors", () => {
  for (const status of [400, 401, 403, 404, 422]) {
    assert.equal(shouldRetryQuery(0, new ApiError("x", status)), false, `status ${status}`);
  }
});

test("shouldRetryQuery retries server/network errors once", () => {
  assert.equal(shouldRetryQuery(0, new ApiError("boom", 500)), true);
  assert.equal(shouldRetryQuery(1, new ApiError("boom", 500)), false);
  assert.equal(shouldRetryQuery(0, new ApiError("slow", 429)), true);
});

test("describeRequestError hides expired sessions and explains failures", () => {
  assert.equal(describeRequestError(new ApiError("Unauthorized", 401)), null);
  assert.match(describeRequestError(new ApiError("Forbidden", 403)) ?? "", /permission/i);
  assert.match(describeRequestError(new ApiError("Network Error", 500, "NETWORK_ERROR")) ?? "", /could not be reached/i);
  assert.equal(describeRequestError(new ApiError("Doctor code already exists", 409)), "Doctor code already exists");
});

test("service writes surface backend failures instead of faking success (mocks disabled)", async () => {
  assert.notEqual(process.env.NEXT_PUBLIC_ENABLE_MOCKS, "true", "run without NEXT_PUBLIC_ENABLE_MOCKS=true");
  const { fieldForceService } = await import("../src/services/fieldForceService");
  const { visitService } = await import("../src/services/visitService");
  const { apiClient } = await import("../src/lib/api-client");
  // Point the client at a closed port so every request fails fast.
  apiClient.axios.defaults.baseURL = "http://127.0.0.1:9";
  apiClient.axios.defaults.timeout = 2000;

  await assert.rejects(fieldForceService.updateMRTerritory("mr_1", "ter_1"));
  await assert.rejects(fieldForceService.getMRDetails("mr_1"));
  await assert.rejects(visitService.getVisitById("visit_1"));
});
