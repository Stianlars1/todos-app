import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Calendar days and instants are handled in one module (src/lib/date), so that
// a due date never passes through a time zone by accident.
const constructDate =
  "Do not construct Date outside src/lib/date. Use the date module, or Date.now() for a timestamp.";
const toIsoString =
  "Do not use toISOString outside src/lib/date: it converts to UTC and shifts calendar days.";
// Syntactic checks: an alias (`const D = Date`), a computed name (`Date["parse"]`)
// or Reflect.construct gets past them.
const dateRules = [
  { selector: "NewExpression[callee.name='Date']", message: constructDate },
  {
    selector: "NewExpression[callee.property.name='Date']",
    message: constructDate,
  },
  { selector: "CallExpression[callee.name='Date']", message: constructDate },
  {
    selector: "CallExpression[callee.property.name='Date']",
    message: constructDate,
  },
  {
    selector:
      "CallExpression[callee.object.name='Date'][callee.property.name='parse']",
    message: constructDate,
  },
  {
    selector:
      "CallExpression[callee.object.property.name='Date'][callee.property.name='parse']",
    message: constructDate,
  },
  {
    selector: "MemberExpression[property.name='toISOString']",
    message: toIsoString,
  },
  {
    selector: "MemberExpression[property.value='toISOString']",
    message: toIsoString,
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // A <button> without a type inside a form submits the form.
      "react/button-has-type": "error",
      "no-restricted-syntax": ["error", ...dateRules],
    },
  },
  {
    files: ["src/lib/date/**"],
    rules: {
      "no-restricted-syntax": "off",
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "test-results/**",
    "playwright-report/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
