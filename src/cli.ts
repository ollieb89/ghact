#!/usr/bin/env node
import { readFileSync, existsSync } from 'fs';
import { resolve, relative } from 'path';
import { globSync } from 'glob';
import { parse } from 'yaml';

interface Issue {
  file: string;
  line: number;
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
}

function lintFile(filePath: string): Issue[] {
  const issues: Issue[] = [];
  const text = readFileSync(filePath, 'utf-8');
  const lines = text.split('\n');
  let doc: any;
  try { doc = parse(text); } catch { return issues; }
  if (!doc) return issues;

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
  const workflowDir = resolve(cwd, '.github/workflows');
  
  if (!existsSync(workflowDir)) {
    console.log('No .github/workflows/ directory found.');
    process.exit(0);
  }

  const files = globSync('**/*.{yml,yaml}', { cwd: workflowDir, absolute: true });
  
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
      const relPath = relative(cwd, issue.file);
      const icon = issue.severity === 'error' ? '❌' : issue.severity === 'warning' ? '⚠️' : 'ℹ️';
      console.log(`${icon} ${relPath}:${issue.line} [${issue.code}] ${issue.message}`);
      if (issue.severity === 'error') errors++;
    }
  }

  console.log(`\n${files.length} files scanned. ${totalIssues} issues found (${errors} errors).`);
  process.exit(errors > 0 ? 1 : 0);
}

main();
