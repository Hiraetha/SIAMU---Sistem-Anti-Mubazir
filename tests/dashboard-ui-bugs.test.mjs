import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const dashboardPath = resolve(process.cwd(), "src/pages/DashboardPage.tsx");
const source = readFileSync(dashboardPath, "utf8");

test("HPP table sticky header has z-index >= 10 and tbody avoids transform stacking-context overlap", () => {
  const theadMatch = source.match(/<thead[^>]*className="([^"]+)"/);
  assert.ok(theadMatch, "Expected <thead> with className in DashboardPage.tsx");
  const theadClasses = theadMatch[1];

  assert.match(
    theadClasses,
    /\bsticky\b/,
    "Expected sticky positioning on <thead>"
  );
  assert.match(
    theadClasses,
    /\bz-(?:10|20|30)\b/,
    "Expected explicit z-index (z-10+) on sticky <thead> so scrolled rows never overlap header text"
  );
  assert.match(
    theadClasses,
    /\bbg-mint-card\b/,
    "Expected opaque bg-mint-card on sticky <thead>"
  );

  const tbodyMatch = source.match(/<tbody[\s\S]*?className="([^"]+)"/);
  assert.ok(tbodyMatch, "Expected <tbody> with className in DashboardPage.tsx");
  assert.doesNotMatch(
    tbodyMatch[1],
    /\bdash-fade\b/,
    "<tbody> must not use .dash-fade (translate3d creates a stacking context that paints rows over sticky <thead>)"
  );
});

test("HPP table scroll container provides right padding clearance between Subtotal and scrollbar", () => {
  const scrollContainerMatch = source.match(
    /\{\/\* Compact 3-Column Breakdown Table \*\/\}\s*<div className="([^"]+)">/
  );
  assert.ok(
    scrollContainerMatch,
    "Expected scrollable wrapper div for Compact 3-Column Breakdown Table"
  );
  const classes = scrollContainerMatch[1];

  assert.match(
    classes,
    /\bpr-(?:3|3\.5|4)\b/,
    "Expected right padding (pr-3 or pr-4) on table scroll container so scrollbar does not crowd Subtotal values"
  );
});

test("HPP table does not duplicate operational cost row already present in rincianHpp", () => {
  assert.doesNotMatch(
    source,
    /Gas, Minyak &amp; Kemasan/,
    "Operational cost row is already included inside recipe.rincianHpp and must not be duplicated"
  );
});

test("Column 01 pagination has clear breathing room below the 4th stock item card", () => {
  const paginationMatch = source.match(
    /\{\/\* Compact Pagination Bar \(‹ 1 \/ N ›\) \*\/\}\s*<div className="([^"]+)">/
  );
  assert.ok(
    paginationMatch,
    "Expected Compact Pagination Bar container in DashboardPage.tsx"
  );
  const paginationClasses = paginationMatch[1];

  assert.match(
    paginationClasses,
    /\bpt-(?:3|3\.5|4)\b/,
    "Expected generous top padding (pt-3+) inside pagination bar"
  );
  assert.match(
    paginationClasses,
    /\bmt-(?:2|3|4)\b/,
    "Expected explicit top margin (mt-2+) separating pagination divider from stock item cards"
  );

  const stockListMatch = source.match(
    /key=\{`\$\{stockMode\}-\$\{currentPage\}-\$\{stockSearch\}`\}\s*className="([^"]+)"/
  );
  assert.ok(stockListMatch, "Expected paginated stock list container");
  assert.match(
    stockListMatch[1],
    /\bpb-(?:1|1\.5|2)\b/,
    "Expected bottom padding (pb-1+) on stock list so the 4th card never touches the pagination divider"
  );
  assert.match(
    stockListMatch[1],
    /\boverflow-y-auto\b/,
    "Expected overflow-y-auto on stock list container so pagination bar is never pushed off-screen on shorter browser viewports"
  );
});
