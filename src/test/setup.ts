import "@testing-library/jest-dom/vitest";
import "fake-indexeddb/auto";
import "./matchers";
import { configure } from "@testing-library/react";
import { registerTable } from "../i18n/core";
import { hi } from "../i18n/hi";
import { ta } from "../i18n/ta";
import { te } from "../i18n/te";

// The engine does real astronomy inside these tests; on a busy machine the default one-second wait is too short.
configure({ asyncUtilTimeout: 5000 });

// In the app each language's table is fetched on first use; tests have all three from the start.
registerTable("hi", hi);
registerTable("ta", ta);
registerTable("te", te);
