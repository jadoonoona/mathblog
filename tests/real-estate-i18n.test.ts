import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  createTranslator,
  translateModelError,
  messages,
} from "../src/lib/real-estate-i18n.ts";
import { controlGroups, financeMoneyScale, localiseFinanceField } from "../src/lib/real-estate-controls.ts";

test("every assumption label and non-symbol unit has a Korean translation without changing financial scales", () => {
  const ko = createTranslator("ko"),
    en = createTranslator("en");
  for (const group of controlGroups) {
    assert.notEqual(ko(group.title), group.title);
    for (const field of group.fields) {
      assert.notEqual(ko(field.label), field.label, field.key);
      assert.equal(en(field.label), field.label);
      if (field.unit && !["%"].includes(field.unit))
        assert.notEqual(ko(field.unit), field.unit);
    }
  }
  assert.equal(ko("KRW bn"), "억원");
  assert.equal(
    controlGroups[0].fields.find((f) => f.key === "land_cost")?.scale,
    1e9,
  );
});
test("static dashboard copy and accessibility labels are translated, including complete methodology paragraphs", () => {
  const component = readFileSync(
    new URL("../src/components/RealEstateFinance.astro", import.meta.url),
    "utf8",
  );
  const keys = [...component.matchAll(/t\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(keys.length > 70);
  for (const key of keys)
    assert.ok(messages[key], `Missing Korean copy: ${key}`);
  assert.ok(component.includes("data-lang={lang}"));
  assert.match(
    createTranslator("ko")(
      "All calculations use KRW and annual periods. Acquisition, base-facility financing fees and a non-interest-bearing reserve occur at time zero. Construction spending and cash flows are recorded at year-end. Construction interest uses opening balances plus half of that year's new draw; previously capitalised interest accrues in subsequent years. Delay years incur interest without new development expenditure.",
    ),
    /공사 기간 이자/,
  );
});
test("validation warnings, demo provenance and risk messages are Korean while raw English engine errors remain available", () => {
  assert.equal(
    translateModelError("vacancy: must be between 0 and 100%", "ko"),
    "안정화 공실률: 0~100% 범위로 입력해 주세요.",
  );
  assert.equal(
    translateModelError("vacancy: must be between 0 and 100%", "en"),
    "vacancy: must be between 0 and 100%",
  );
  assert.match(
    translateModelError(
      "Simulation cancelled because assumptions changed",
      "ko",
    ),
    /가정이 변경/,
  );
  assert.match(
    translateModelError("Missing or invalid macroeconomic benchmark", "ko"),
    /기준금리/,
  );
  const message = createTranslator("ko")(
    "Correct project assumptions before adding scenarios",
  );
  assert.equal(translateModelError(message, "ko"), message);
  assert.match(
    createTranslator("ko")("SYNTHETIC DEMO — not Bank of Korea observations"),
    /실제 관측 자료가 아닙니다/,
  );
});
test("Korean Finance and header language navigation reach the matching dashboard routes", () => {
  const koPage = readFileSync(
    new URL(
      "../src/pages/ko/projects/real-estate-finance.astro",
      import.meta.url,
    ),
    "utf8",
  );
  const enPage = readFileSync(
    new URL("../src/pages/projects/real-estate-finance.astro", import.meta.url),
    "utf8",
  );
  assert.ok(koPage.includes('lang="ko"'));
  assert.ok(enPage.includes('lang="en"'));
  assert.ok(koPage.includes("RealEstateFinance"));
  assert.ok(enPage.includes("RealEstateFinance"));
  const links = readFileSync(
    new URL("../src/components/LanguageSwitcher.astro", import.meta.url),
    "utf8",
  );
  assert.match(
    links,
    /isRealEstateFinance \? `\$\{base\}projects\/real-estate-finance\//,
  );
  assert.match(
    links,
    /isRealEstateFinance \? `\$\{base\}ko\/projects\/real-estate-finance\//,
  );
  const listing = readFileSync(
    new URL("../src/data/home-ko.ts", import.meta.url),
    "utf8",
  );
  assert.ok(listing.includes("link: 'ko/projects/real-estate-finance/'"));
});

test("local monetary controls round-trip to canonical won", () => {
  const fields = controlGroups.flatMap(group => group.fields);
  assert.equal(91_460_000_000 / financeMoneyScale("ko"), 914.6);
  assert.equal(91_460_000_000 / financeMoneyScale("en"), 91.46);
  for (const [key, won, expected] of [["land_cost", 28e9, 280], ["monthly_rent", 150_000, 15]] as const) {
    const field = fields.find(value => value.key === key)!;
    const korean = localiseFinanceField(field, "ko");
    assert.equal(won / korean.scale, expected);
    assert.equal(expected * korean.scale, won);
    assert.equal(localiseFinanceField(field, "en"), field);
  }
});
