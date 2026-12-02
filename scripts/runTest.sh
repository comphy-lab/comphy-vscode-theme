#!/bin/bash
set -e

echo "Running Theme Tests"
echo "=================="
echo ""

echo "1. Running contrast tests..."
node test/test-contrast.js

echo ""
echo "2. Running theme validation..."
node test/validate-themes.js

echo ""
echo "3. Running release gate tests..."
node --test test/release-gate.test.mjs

echo ""
echo "Test suite complete!"
