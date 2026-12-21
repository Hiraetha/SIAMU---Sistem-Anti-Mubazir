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
  assert.match(
    stockListMatch[1],
    /\boverflow-x-hidden\b/,
    "Expected overflow-x-hidden on stock list container to prevent horizontal scrollbar clipping"
  );
});

test("Column 01 stock cards use concise Prioritas badge, uniform height, and truncated titles with full-name reveal", () => {
  assert.doesNotMatch(
    source,
    /Prioritas Anti-Limbah/,
    "Critical stock badge should be concise ('Prioritas') so it never clips horizontally"
  );
  assert.match(
    source,
    /label:\s*"Prioritas"/,
    "Expected concise 'Prioritas' badge label for critical stock items"
  );
  assert.match(
    source,
    /h-\[84px\] w-full shrink-0/,
    "Expected fixed uniform card height (h-[84px]) across all stock cards"
  );
  assert.match(
    source,
    /min-w-0 flex-1 truncate font-display/,
    "Expected single-line ellipsis truncation on stock item titles"
  );
  assert.match(
    source,
    /role="tooltip"/,
    "Expected hover/click full-title reveal tooltip inside stock card"
  );
});

test("Column 02 HPP table keeps generous minimum height via single-row selector and compact KPI summary", () => {
  const scrollContainerMatch = source.match(
    /\{\/\* Compact 3-Column Breakdown Table \*\/\}\s*<div className="([^"]+)">/
  );
  assert.ok(scrollContainerMatch, "Expected HPP table wrapper");
  assert.match(
    scrollContainerMatch[1],
    /min-h-\[140px\]/,
    "Expected min-h-[140px] on HPP table wrapper so ingredient rows never collapse on laptop screens"
  );
  assert.doesNotMatch(
    source,
    /aria-label="Pilih menu unggulan"/,
    "Multi-row duplicate featured recipe tabs should be consolidated into single-row selector"
  );
  assert.match(
    source,
    /<RecipeDropdown\b/,
    "Expected styled custom RecipeDropdown component instead of unstyled system <select>"
  );
});
