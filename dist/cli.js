#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const path_1 = require("path");
const glob_1 = require("glob");
const yaml_1 = require("yaml");
function lintFile(filePath) {
    const issues = [];
    const text = (0, fs_1.readFileSync)(filePath, 'utf-8');
    const lines = text.split('\n');
    let doc;
    try {
        doc = (0, yaml_1.parse)(text);
    }
    catch {
        return issues;
    }
    if (!doc)
        return issues;
    // Check unpinned actions
    lines.forEach((line, i) => {
        const match = line.match(/uses:\s*['"]?([^'"#\s]+)/);
        if (match) {
            const action = match[1];
            const ref = action.split('@')[1];
            if (ref && ref.length !== 40) {
                issues.push({ file: filePath, line: i + 1, severity: 'warning', code: 'WL001',
                    message: `Unpinned action: ${action}` });
            }
        }
    });
    // Check deprecated commands
    lines.forEach((line, i) => {
        if (line.includes('::set-output') || line.includes('::save-state') || line.includes('::set-env')) {
            issues.push({ file: filePath, line: i + 1, severity: 'warning', code: 'WL002',
                message: 'Deprecated GitHub command detected' });
        }
    });
    // Check pull_request_target
    if (doc?.on?.pull_request_target && text.includes('actions/checkout') && text.includes('head.sha')) {
        const triggerLine = lines.findIndex(l => l.includes('pull_request_target'));
        issues.push({ file: filePath, line: triggerLine + 1, severity: 'error', code: 'WL003',
            message: 'pull_request_target + checkout of PR head is exploitable' });
    }
    // Check broad permissions
    if (doc?.permissions === 'write-all') {
        const permLine = lines.findIndex(l => l.trim().startsWith('permissions'));
        issues.push({ file: filePath, line: permLine + 1, severity: 'info', code: 'WL004',
            message: 'Overly broad permissions. Apply least privilege.' });
    }
    // Check secret exposure
    lines.forEach((line, i) => {
        if (line.match(/echo\s.*\$\{\{.*secrets\./) && !line.includes('add-mask')) {
            issues.push({ file: filePath, line: i + 1, severity: 'error', code: 'WL005',
                message: 'Possible secret leak in logs' });
        }
    });
    return issues;
}
function main() {
    const cwd = process.cwd();
    const workflowDir = (0, path_1.resolve)(cwd, '.github/workflows');
    if (!(0, fs_1.existsSync)(workflowDir)) {
        console.log('No .github/workflows/ directory found.');
        process.exit(0);
    }
    const files = (0, glob_1.globSync)('**/*.{yml,yaml}', { cwd: workflowDir, absolute: true });
    if (files.length === 0) {
        console.log('No workflow files found.');
        process.exit(0);
    }
    let totalIssues = 0;
    let errors = 0;
    for (const file of files) {
        const issues = lintFile(file);
        totalIssues += issues.length;
        for (const issue of issues) {
            const relPath = (0, path_1.relative)(cwd, issue.file);
            const icon = issue.severity === 'error' ? '❌' : issue.severity === 'warning' ? '⚠️' : 'ℹ️';
            console.log(`${icon} ${relPath}:${issue.line} [${issue.code}] ${issue.message}`);
            if (issue.severity === 'error')
                errors++;
        }
    }
    console.log(`\n${files.length} files scanned. ${totalIssues} issues found (${errors} errors).`);
    process.exit(errors > 0 ? 1 : 0);
}
main();
