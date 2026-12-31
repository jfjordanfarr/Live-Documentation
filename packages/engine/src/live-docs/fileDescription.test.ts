/**
 * Unit tests for cross-language file-level docstring and comment extraction.
 *
 * @module
 */

import * as fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

import { composeDescription } from "./compose";
import { extractFileDescription, extractTsFileDescription, supportsFileDescription } from "./fileDescription";

const REPO_ROOT = path.resolve(__dirname, "..", "..", "..", "..");

function parseTs(code: string, fileName = "sample.ts"): ts.SourceFile {
  return ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}

describe("file-level docstring extraction", () => {
  describe("TypeScript and JavaScript", () => {
    it("always extracts JSDoc blocks carrying explicit file-level tags, even directly above a declaration", () => {
      const withModule = `/**
 * Core utilities for widget rendering.
 *
 * @remarks
 * Shared between browser and CLI surfaces.
 *
 * @module
 */
export function renderWidget(): void {}
`;
      expect(extractTsFileDescription(parseTs(withModule))).toBe(
        "Core utilities for widget rendering.\n\nShared between browser and CLI surfaces."
      );

      const withFileTag = `/**
 * @file detailPanel.ts
 * @description Renders the detail panel sidebar.
 */
export interface Panel {}
`;
      expect(extractFileDescription(withFileTag, "detailPanel.ts")).toBe(
        "Renders the detail panel sidebar."
      );

      const withFileProse = `/**
 * @file Manages route normalization across adapters.
 */
export const VERSION = 1;
`;
      expect(extractFileDescription(withFileProse, "routes.ts")).toBe(
        "Manages route normalization across adapters."
      );

      const withFileOverview = `/**
 * @fileoverview Entry point for the CLI worker.
 * @packageDocumentation
 * @author Alice
 * @license MIT
 */
export class Worker {}
`;
      expect(extractFileDescription(withFileOverview, "worker.ts")).toBe(
        "Entry point for the CLI worker."
      );
    });

    it("preserves npm scoped package names inside file prose without misreading them as JSDoc tags", () => {
      const src = `/**
 * Bridge between the explorer and
 * @live-documentation/engine graph types.
 *
 * @module
 */
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
`;
      expect(extractFileDescription(src, "bridge.ts")).toBe(
        "Bridge between the explorer and\n@live-documentation/engine graph types."
      );
    });

    it("extracts leading comments above imports, re-exports, use strict, or separated by a blank line from declarations", () => {
      const aboveImport = `// Helper functions for path resolution.
// Handles Windows and POSIX separators.
import path from "node:path";
`;
      expect(extractFileDescription(aboveImport, "paths.ts")).toBe(
        "Helper functions for path resolution.\nHandles Windows and POSIX separators."
      );

      const aboveReExport = `/* Barrel for public graph primitives. */
export { deriveLiveDocGraph } from "./graph";
`;
      expect(extractFileDescription(aboveReExport, "index.ts")).toBe(
        "Barrel for public graph primitives."
      );

      const blankBeforeDecl = `/**
 * Public constants shared by layout passes.
 */

export const ROW_HEIGHT = 24;
`;
      expect(extractFileDescription(blankBeforeDecl, "constants.ts")).toBe(
        "Public constants shared by layout passes."
      );

      const afterUseStrict = `"use strict";

/**
 * Legacy CommonJS entry helper.
 */
module.exports = {};
`;
      expect(extractFileDescription(afterUseStrict, "legacy.cjs")).toBe(
        "Legacy CommonJS entry helper."
      );

      const shebang = `#!/usr/bin/env node
/**
 * Command-line runner for static bundle exports.
 */
import process from "node:process";
`;
      expect(extractFileDescription(shebang, "cli.mjs")).toBe(
        "Command-line runner for static bundle exports."
      );
    });

    it("excludes comments sitting directly on top-level declarations, even across eslint or @ts directives", () => {
      const declarations = [
        "/** Describes Foo. */\nexport class Foo {}",
        "/** Describes Bar. */\nexport interface Bar { id: string }",
        "/** Describes run. */\nexport function run() {}",
        "/** Describes Kind. */\nexport type Kind = 'a' | 'b';",
        "/** Describes Mode. */\nexport enum Mode { Fast }",
        "/** Describes LIMIT. */\nexport const LIMIT = 10;",
        "/** Describes ns. */\nnamespace ns { export const x = 1; }",
        "/** Describes default. */\nexport default function () {}"
      ];
      for (const sample of declarations) {
        expect(extractFileDescription(sample, "decl.ts"), sample).toBeUndefined();
      }

      const withInterveningDirective = `/**
 * Documentation for the exported function only.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function dynamicCall(x: any) { return x; }
`;
      expect(extractFileDescription(withInterveningDirective, "dir.ts")).toBeUndefined();

      const withTsExpectError = `/** Docs for constant only. */
// @ts-expect-error intentional override
export const VALUE: number = "x";
`;
      expect(extractFileDescription(withTsExpectError, "ts-err.ts")).toBeUndefined();

      const withLiveDocPragma = `// Live Documentation: .mdmd/layer-4/example.ts.mdmd.md

/** Docs for exported type only. */
export type SlugDialect = "github" | "gitlab";
`;
      expect(extractFileDescription(withLiveDocPragma, "pragma.ts")).toBeUndefined();

      // An earlier comment separated by a blank line IS still extracted even when the declaration has its own doc.
      const fileAndDecl = `/**
 * File-level summary for widgets.
 */

/** Summary for Widget only. */
export interface Widget { id: string; }
`;
      expect(extractFileDescription(fileAndDecl, "both.ts")).toBe(
        "File-level summary for widgets."
      );
    });

    it("matches concrete real-repository files accurately", () => {
      const readRepo = (rel: string): string => fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");

      const coreTypesDesc = extractFileDescription(readRepo("packages/engine/src/live-docs/coreTypes.ts"), "packages/engine/src/live-docs/coreTypes.ts");
      expect(coreTypesDesc).toBeDefined();
      expect(coreTypesDesc).toContain("Shared data shapes passed between source analyzers");
      expect(coreTypesDesc).toContain("SourceAnalysisResult");
      expect(coreTypesDesc).not.toContain("@module");
      expect(coreTypesDesc).not.toContain("@remarks");

      const readerSectionsDesc = extractFileDescription(readRepo("packages/explorer/src/client/reader-sections.ts"), "packages/explorer/src/client/reader-sections.ts");
      expect(readerSectionsDesc).toBeDefined();
      expect(readerSectionsDesc).toContain("A Live Doc's authored block in the reader's order.");

      const detailPanelDesc = extractFileDescription(readRepo("packages/explorer/src/client/detailPanel.ts"), "packages/explorer/src/client/detailPanel.ts");
      expect(detailPanelDesc).toBeDefined();
      expect(detailPanelDesc).toContain("Detail panel component for the Live Documentation Explorer.");
      expect(detailPanelDesc).not.toContain("@file");
      expect(detailPanelDesc).not.toContain("@description");

      // File-level JSDoc is separated from `export type ExplorerLinkKind`'s JSDoc — extract only the file docstring.
      const explorerTypesDesc = extractFileDescription(
        readRepo("packages/explorer/src/shared/types.ts"),
        "packages/explorer/src/shared/types.ts"
      );
      expect(explorerTypesDesc).toBeDefined();
      expect(explorerTypesDesc).toContain("Canonical graph payload types shared between bundle builders and Explorer");
      expect(explorerTypesDesc).not.toContain("Discriminant for the relationship kind");

      const liveConfigDesc = extractFileDescription(
        readRepo("packages/engine/src/config/liveDocumentationConfig.ts"),
        "packages/engine/src/config/liveDocumentationConfig.ts"
      );
      expect(liveConfigDesc).toBeDefined();
      expect(liveConfigDesc).toContain("Configuration schema, defaults, and byte parser");
      expect(liveConfigDesc).not.toContain("Live Documentation:");
    });
  });

  describe("Python", () => {
    it("prefers PEP 257 module docstrings over leading hash comments and dedents cleanly", () => {
      const py = `#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Leading comment that the module docstring overrides.

"""Database connection pool helpers.

    Opens pooled SQLite connections with WAL mode enabled
    and exposes transaction context managers.
"""

import sqlite3
`;
      expect(extractFileDescription(py, "pool.py")).toBe(
        "Database connection pool helpers.\n\nOpens pooled SQLite connections with WAL mode enabled\nand exposes transaction context managers."
      );

      const singleQuoted = `'''Raw regex helpers for log parsing.'''\nimport re\n`;
      expect(extractFileDescription(singleQuoted, "logs.py")).toBe("Raw regex helpers for log parsing.");

      const rawTriple = `r"""Parses C:\\Windows\\System32 paths cleanly."""\n`;
      expect(extractFileDescription(rawTriple, "win.py")).toBe("Parses C:\\Windows\\System32 paths cleanly.");
    });

    it("leaves out the rule that reStructuredText draws under a title, and a title that only repeats the module's name", () => {
      const models = `"""\nrequests.models\n~~~~~~~~~~~~~~~\n\nThis module contains the primary objects that power Requests.\n"""\n`;
      expect(extractFileDescription(models, "models.py")).toBe("This module contains the primary objects that power Requests.");
      const library = `"""\nRequests HTTP Library\n~~~~~~~~~~~~~~~~~~~~~\n\nAn HTTP library for human beings.\n"""\n`;
      expect(extractFileDescription(library, "__init__.py")).toBe("Requests HTTP Library\n\nAn HTTP library for human beings.");
      expect(extractFileDescription(`"""\nrequests.compat\n===============\n"""\n`, "compat.py")).toBe("requests.compat");
    });

    it("falls back to leading hash comments unless directly attached to def/class/decorator", () => {
      const aboveImport = `#!/usr/bin/env python3
# coding=utf-8
# Transforms raw telemetry CSV rows into normalized metrics.
import csv
`;
      expect(extractFileDescription(aboveImport, "metrics.py")).toBe(
        "Transforms raw telemetry CSV rows into normalized metrics."
      );

      const onDef = `# Helper for computing checksums.
def checksum(data: bytes) -> int:
    return sum(data)
`;
      expect(extractFileDescription(onDef, "hash.py")).toBeUndefined();

      const onDecorator = `# Cached loader.
@lru_cache
def load(): pass
`;
      expect(extractFileDescription(onDecorator, "cache.py")).toBeUndefined();

      const blankBeforeClass = `# Domain models for billing.

class Invoice:
    pass
`;
      expect(extractFileDescription(blankBeforeClass, "models.py")).toBe("Domain models for billing.");
    });
  });

  describe("PowerShell", () => {
    it("extracts script-level comment-based help before param() or statements and formats .SYNOPSIS and .DESCRIPTION", () => {
      const ps = `#Requires -Version 7.0
<#
.SYNOPSIS
    Deploys build artifacts to staging storage.

.DESCRIPTION
    Validates manifests, uploads compressed packages, and notifies
    the deployment webhook upon completion.

.PARAMETER Environment
    Target environment name.

.EXAMPLE
    ./deploy.ps1 -Environment staging
#>
[CmdletBinding()]
param(
    [string]$Environment = 'staging'
)
`;
      expect(extractFileDescription(ps, "deploy.ps1")).toBe(
        "Deploys build artifacts to staging storage.\n\nValidates manifests, uploads compressed packages, and notifies\nthe deployment webhook upon completion."
      );

      const lineScriptHeader = `#Requires -Modules Az.Accounts
# Rotates expired storage keys across configured subscriptions.
$subs = Get-AzSubscription
`;
      expect(extractFileDescription(lineScriptHeader, "rotate.ps1")).toBe(
        "Rotates expired storage keys across configured subscriptions."
      );
    });

    it("never steals function-attached comment-based help or help inside function bodies", () => {
      const attachedToFunction = `<#
.SYNOPSIS
Writes a deployment log entry to standard output.
.PARAMETER Message
The content to emit.
#>
function Write-DeploymentLog {
    param([string]$Message)
    Write-Output $Message
}
`;
      expect(extractFileDescription(attachedToFunction, "logging.ps1")).toBeUndefined();

      // One blank line before `function` is still function-attached help per PowerShell's Get-Help rules.
      const oneBlankLine = `<#
.SYNOPSIS
Function help with one blank line.
#>

function Invoke-Work {}
`;
      expect(extractFileDescription(oneBlankLine, "one-blank.ps1")).toBeUndefined();

      // Two blank lines before `function` IS script-level help.
      const twoBlankLines = `<#
.SYNOPSIS
Module-level script utilities for diagnostics.
#>


function Get-Diag {}
`;
      expect(extractFileDescription(twoBlankLines, "script-help.psm1")).toBe(
        "Module-level script utilities for diagnostics."
      );

      const insideFunction = `function Invoke-Work {
    <#
    .SYNOPSIS
    Inner function help that must never become file description.
    #>
    param()
}
`;
      expect(extractFileDescription(insideFunction, "inner.ps1")).toBeUndefined();

      // Real repository fixture check.
      const loggingFixture = fs.readFileSync(
        path.join(REPO_ROOT, "tests/integration/fixtures/powershell-compendium/workspace/scripts/common/logging.ps1"),
        "utf8"
      );
      expect(extractFileDescription(loggingFixture, "scripts/common/logging.ps1")).toBeUndefined();
    });
  });

  describe("Rust", () => {
    it("always extracts inner doc comments (//! and /*! ... */), even alongside inner attributes", () => {
      const innerLine = `#![allow(dead_code)]
//! Graph serialization primitives for compact binary packs.
//!
//! Uses LEB128 varints and front-coded path tables.

use std::io;
`;
      expect(extractFileDescription(innerLine, "pack.rs")).toBe(
        "Graph serialization primitives for compact binary packs.\n\nUses LEB128 varints and front-coded path tables."
      );

      const innerBlock = `/*!
 * Zero-copy frame reader for stored scans.
 */
pub struct FrameReader;
`;
      expect(extractFileDescription(innerBlock, "frame.rs")).toBe("Zero-copy frame reader for stored scans.");
    });

    it("never extracts outer doc comments (/// or /** */) and excludes attached plain comments", () => {
      expect(extractFileDescription("/// Outer doc on Widget.\npub struct Widget;\n", "widget.rs")).toBeUndefined();
      expect(extractFileDescription("/** Outer block doc. */\npub fn run() {}\n", "run.rs")).toBeUndefined();
      expect(extractFileDescription("// Attached plain comment.\npub fn run() {}\n", "plain.rs")).toBeUndefined();

      const unattachedPlain = `// Helper traits for deterministic ordering.

pub trait Ordered {}
`;
      expect(extractFileDescription(unattachedPlain, "ord.rs")).toBe("Helper traits for deterministic ordering.");
    });
  });

  describe("Go", () => {
    it("extracts package comments above package declarations while skipping build tags and license headers", () => {
      const go = `// Copyright 2026 ACME Corp. All rights reserved.
// Licensed under the Apache License, Version 2.0.

//go:build linux
// +build linux

// Package storage implements content-addressed blob persistence
// backed by local filesystem directories.
package storage

import "os"
`;
      expect(extractFileDescription(go, "storage.go")).toBe(
        "Package storage implements content-addressed blob persistence\nbacked by local filesystem directories."
      );

      const blockGo = `/*
Package metrics collects Prometheus counters for HTTP handlers.
*/
package metrics
`;
      expect(extractFileDescription(blockGo, "metrics.go")).toBe(
        "Package metrics collects Prometheus counters for HTTP handlers."
      );

      const afterPackageOnly = `package main

// Main entry function.
func main() {}
`;
      expect(extractFileDescription(afterPackageOnly, "main.go")).toBeUndefined();
    });
  });

  describe("C#, Java, C, C++, and CSS", () => {
    it("extracts unattached or preamble leading comments and explicit @file/@brief blocks, while excluding attached declarations and C# XML docs", () => {
      const csharpHeader = `// Coordinates payment retries and dead-letter notifications.
using System;

namespace Billing { public class RetryWorker {} }
`;
      expect(extractFileDescription(csharpHeader, "RetryWorker.cs")).toBe(
        "Coordinates payment retries and dead-letter notifications."
      );

      // C# XML doc comment directly on a class must NEVER be extracted.
      const csharpXmlDoc = `/// <summary>Represents a payment entity.</summary>
public class Payment {}
`;
      expect(extractFileDescription(csharpXmlDoc, "Payment.cs")).toBeUndefined();

      // Estate sample fixtures: unannotated files stay free of false file descriptions, while PaymentService.cs carries a real file-level header comment.
      for (const rel of [
        "tests/integration/programs/csharp/estate/PaymentService/Data/PaymentsContext.cs",
        "tests/integration/programs/csharp/estate/PaymentService/Data/Payment.cs"
      ]) {
        expect(extractFileDescription(fs.readFileSync(path.join(REPO_ROOT, rel), "utf8"), rel), rel).toBeUndefined();
      }
      expect(
        extractFileDescription(
          fs.readFileSync(path.join(REPO_ROOT, "tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs"), "utf8"),
          "tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs"
        )
      ).toContain("on-premises WCF payment service");

      const javaHeader = `/*
 * HTTP client configuration for outbound gateway calls.
 */
package com.example.gateway;
`;
      expect(extractFileDescription(javaHeader, "GatewayConfig.java")).toBe(
        "HTTP client configuration for outbound gateway calls."
      );

      const javaAttached = `/** Represents a user record. */
public class User {}
`;
      expect(extractFileDescription(javaAttached, "User.java")).toBeUndefined();

      const cDoxygen = `/**
 * @file ringbuf.c
 * @brief Lock-free single-producer ring buffer implementation.
 */
struct ring_buffer { int head; };
`;
      expect(extractFileDescription(cDoxygen, "ringbuf.c")).toBe(
        "Lock-free single-producer ring buffer implementation."
      );

      const cppBeforeInclude = `// Fast SIMD UTF-8 validation routines.
#include <cstdint>
`;
      expect(extractFileDescription(cppBeforeInclude, "utf8.cpp")).toBe("Fast SIMD UTF-8 validation routines.");

      const cssHeader = `/* Theme tokens for the Explorer dark and light palettes. */
@layer tokens;
`;
      expect(extractFileDescription(cssHeader, "tokens.css")).toBe(
        "Theme tokens for the Explorer dark and light palettes."
      );

      const cssAttachedSelector = `/* Primary button styling */
.btn-primary { color: white; }
`;
      expect(extractFileDescription(cssAttachedSelector, "button.css")).toBeUndefined();

      const cssSeparated = `/* Layout styles for the detail drawer. */

.detail-drawer { display: flex; }
`;
      expect(extractFileDescription(cssSeparated, "drawer.css")).toBe("Layout styles for the detail drawer.");
    });

    it("extracts descriptions past leading C# #: file-based directives, shebangs, #nullable/#pragma, Java shebangs, and C/C++ #pragma once without stealing declaration comments", () => {
      const csharpOracle = fs.readFileSync(path.join(REPO_ROOT, "scripts/oracle/csharp-compiler.cs"), "utf8");
      const csharpOracleDesc = extractFileDescription(csharpOracle, "scripts/oracle/csharp-compiler.cs");
      expect(csharpOracleDesc).toBeDefined();
      expect(csharpOracleDesc).toContain("The C# oracle for the C# reader");

      const sqlOracle = fs.readFileSync(path.join(REPO_ROOT, "scripts/oracle/sql-scriptdom.cs"), "utf8");
      const sqlOracleDesc = extractFileDescription(sqlOracle, "scripts/oracle/sql-scriptdom.cs");
      expect(sqlOracleDesc).toBeDefined();
      expect(sqlOracleDesc).toContain("The T-SQL oracle for the SQL reader");

      const csharpShebangAndDirectives = `#!/usr/bin/env dotnet
#:sdk Microsoft.NET.Sdk
#:package Newtonsoft.Json@13.0.3
#nullable enable
#pragma warning disable CS1591

// Runs nightly reconciliation against the staging ledger.
using System;
`;
      expect(extractFileDescription(csharpShebangAndDirectives, "reconcile.cs")).toBe(
        "Runs nightly reconciliation against the staging ledger."
      );

      // A comment directly on a declaration AFTER `#nullable enable` is still declaration-attached, never file prose.
      const csharpAttachedAfterNullable = `#nullable enable
// Represents one invoice line.
public class InvoiceLine {}
`;
      expect(extractFileDescription(csharpAttachedAfterNullable, "InvoiceLine.cs")).toBeUndefined();

      // A file comment ABOVE `#nullable enable` IS file prose even when followed by a class declaration.
      const csharpAboveNullable = `// Invoice domain model definitions.
#nullable enable
public class InvoiceLine {}
`;
      expect(extractFileDescription(csharpAboveNullable, "InvoiceLine.cs")).toBe(
        "Invoice domain model definitions."
      );

      // C/C++ `#pragma once` above a file comment before `#include` extracts the file comment.
      const cppAfterPragmaOnce = `#pragma once

// Lock-free SPSC queue header.
#include <atomic>
`;
      expect(extractFileDescription(cppAfterPragmaOnce, "queue.hpp")).toBe(
        "Lock-free SPSC queue header."
      );

      // C/C++ file comment ABOVE `#pragma once` stays extracted even when a struct follows immediately.
      const cppAbovePragmaOnce = `// Lock-free SPSC queue header.
#pragma once
struct Queue { int head; };
`;
      expect(extractFileDescription(cppAbovePragmaOnce, "queue.hpp")).toBe(
        "Lock-free SPSC queue header."
      );

      // C/C++ comment directly on a struct AFTER `#pragma once` is still declaration-attached.
      const cppAttachedAfterPragmaOnce = `#pragma once
// Queue node structure.
struct Queue { int head; };
`;
      expect(extractFileDescription(cppAttachedAfterPragmaOnce, "queue.hpp")).toBeUndefined();

      // Single-file Java script with shebang (JEP 330).
      const javaShebang = `#!/usr/bin/env java --source 21
// Verifies SQL migration checksums from the command line.
import java.nio.file.*;
`;
      expect(extractFileDescription(javaShebang, "CheckMigrations.java")).toBe(
        "Verifies SQL migration checksums from the command line."
      );
    });
  });

  describe("SQL, Ruby, and HTML/XML/ASP.NET/Config", () => {
    it("extracts SQL leading headers while stripping decorative banners and SSMS noise", () => {
      const sql = `-- =============================================
-- Object: dbo.PostPayment
-- Script Date: 2026-01-15 10:00:00
-- =============================================
-- Posts a payment row and updates the account balance atomically.
CREATE PROCEDURE dbo.PostPayment AS BEGIN SELECT 1; END;
`;
      expect(extractFileDescription(sql, "PostPayment.sql")).toBe(
        "Posts a payment row and updates the account balance atomically."
      );
    });

    it("extracts Ruby leading comments after shebang and frozen_string_literal unless attached to class/module/def", () => {
      const rb = `#!/usr/bin/env ruby
# frozen_string_literal: true

# Formats release notes from conventional commit trailers.
require "json"
`;
      expect(extractFileDescription(rb, "release.rb")).toBe(
        "Formats release notes from conventional commit trailers."
      );

      const rbAttached = `# frozen_string_literal: true
# Represents a billing ledger.
class Ledger
end
`;
      expect(extractFileDescription(rbAttached, "ledger.rb")).toBeUndefined();
    });

    it("extracts leading markup comments after XML/DOCTYPE/ASP.NET/Razor directives and stops at the first element", () => {
      const html = `<!DOCTYPE html>
<!-- Static Explorer entry page shell. -->
<html lang="en"><body></body></html>
`;
      expect(extractFileDescription(html, "index.html")).toBe("Static Explorer entry page shell.");

      const xmlConfig = `<?xml version="1.0" encoding="utf-8"?>
<!-- Production telemetry endpoints and connection strings. -->
<configuration><appSettings /></configuration>
`;
      expect(extractFileDescription(xmlConfig, "Web.config")).toBe(
        "Production telemetry endpoints and connection strings."
      );

      const aspx = `<%@ Page Language="C#" AutoEventWireup="true" %>
<%-- Renders the customer order summary page. --%>
<html></html>
`;
      expect(extractFileDescription(aspx, "Summary.aspx")).toBe("Renders the customer order summary page.");

      const razor = `@page "/orders"
@model OrdersModel
@* Displays recent customer orders with status filters. *@
<section></section>
`;
      expect(extractFileDescription(razor, "Orders.cshtml")).toBe(
        "Displays recent customer orders with status filters."
      );

      // Comments inside root elements must NOT be extracted.
      const innerOnly = `<?xml version="1.0"?>
<configuration>
  <!-- Inner element comment -->
  <appSettings />
</configuration>
`;
      expect(extractFileDescription(innerOnly, "App.config")).toBeUndefined();
    });
  });

  describe("license banners, directives, auto-generated headers, and unsupported files", () => {
    it("drops MIT, Apache, BSD, GPL, DNN, and SPDX-only license headers completely", () => {
      const licenses = [
        `/*
 * Copyright (c) 2024 Example Corp.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
 */
import x from "./x";
`,
        `// Licensed to the .NET Foundation under one or more agreements.
// The .NET Foundation licenses this file to you under the MIT license.
// See the LICENSE file in the project root for more information.
using System;
`,
        `// Copyright 2024 Authors. All rights reserved.
// Redistribution and use in source and binary forms, with or without modification,
// are permitted provided that the following conditions are met.
package app
`,
        `# SPDX-License-Identifier: Apache-2.0
# Copyright 2024 ACME
import os
`,
        `/*
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation.
 */
#include <stdio.h>
`
      ];
      const files = ["a.ts", "b.cs", "c.go", "d.py", "e.c"];
      licenses.forEach((src, i) => {
        expect(extractFileDescription(src, files[i]), files[i]).toBeUndefined();
      });
    });

    it("peels off a short copyright or SPDX header paragraph while keeping real description prose", () => {
      const mixed = `// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ACME
//
// Tokenizes markdown links while respecting inline code spans.
import fs from "node:fs";
`;
      expect(extractFileDescription(mixed, "links.ts")).toBe(
        "Tokenizes markdown links while respecting inline code spans."
      );
    });

    it("drops auto-generated file headers while keeping genuine prose mentioning auto-generated content", () => {
      const autoGen = `// <auto-generated/>
// This file was generated by protoc. Do not edit.
using System;
`;
      expect(extractFileDescription(autoGen, "Proto.g.cs")).toBeUndefined();

      const proseAboutGeneration = `/**
 * Maintains the auto-generated sections of Live Documentation files.
 * @module
 */
export function updateSections() {}
`;
      expect(extractFileDescription(proseAboutGeneration, "sections.ts")).toBe(
        "Maintains the auto-generated sections of Live Documentation files."
      );
    });

    it("returns undefined for JSON, unsupported extensions, and binary content", () => {
      expect(supportsFileDescription("package.json")).toBe(false);
      expect(supportsFileDescription("README.md")).toBe(false);
      expect(supportsFileDescription("logo.png")).toBe(false);

      expect(extractFileDescription("// not valid json\n{}", "config.json")).toBeUndefined();
      expect(extractFileDescription("/* comment */\nhello", "notes.txt")).toBeUndefined();
      expect(extractFileDescription("// Header\u0000binary", "binary.ts")).toBeUndefined();
    });
  });

  describe("composeDescription", () => {
    it("preserves source-relative Markdown links without rebasing while normalizing line endings and blank edges", () => {
      const raw =
        "  \r\nSee [Turn 11](../../../../../AI-Agent-Workspace/record.md#turn-11), " +
        "`[literal](../not-a-link.md)`, [web](https://example.com/a), and [here](#local).\r\n  ";
      expect(composeDescription(raw)).toBe(
        "See [Turn 11](../../../../../AI-Agent-Workspace/record.md#turn-11), " +
        "`[literal](../not-a-link.md)`, [web](https://example.com/a), and [here](#local)."
      );
      expect(composeDescription("   \n\t  ")).toBeUndefined();
    });
  });
});
