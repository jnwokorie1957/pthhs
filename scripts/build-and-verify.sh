#!/usr/bin/env bash
set -euo pipefail

readonly ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
readonly INTERNAL_SNAPSHOT="$(mktemp)"

cleanup() {
  rm -f "$INTERNAL_SNAPSHOT"
}
trap cleanup EXIT

cd "$ROOT"
node scripts/build-workforce-forms.mjs
node scripts/build-workforce-form-layout.mjs --check

# Syntax-check every executable source family before running generators.
python3 -m py_compile scripts/*.py
find scripts -type f -name '*.sh' -print0 | xargs -0 -n1 bash -n
find scripts public source/primetime source/workforce -type f \( -name '*.js' -o -name '*.mjs' \) -print0 \
  | xargs -0 -n1 node --check
node scripts/build-primetime-assets.mjs --check
node scripts/build-workforce-runtime.mjs --check
node scripts/build-workforce-assets.mjs --check
node --test scripts/build-primetime-assets.test.mjs
node --test scripts/build-workforce-assets.test.mjs
node --test scripts/verify_primetime_auth.test.mjs
node --test scripts/verify_workforce.test.mjs
node --test scripts/workforce-readings.test.mjs
node --test scripts/workforce-account.test.mjs scripts/workforce-navigation.test.mjs
node --test scripts/workforce-application-ux.test.mjs scripts/retire-careers.test.mjs
node --test scripts/workforce-eligibility.test.mjs
node --test scripts/workforce-support.test.mjs scripts/workforce-authorizations.test.mjs scripts/workforce-field-visits.test.mjs scripts/workforce-admission-pack.test.mjs scripts/workforce-form-workflow.test.mjs scripts/workforce-overlay.test.mjs scripts/workforce-idle.test.mjs
node --test scripts/workforce-management.test.mjs
node --test scripts/workforce-management-auth.test.mjs
node --test scripts/workforce-careers-release.test.mjs
node --test scripts/workforce-hha.test.mjs scripts/workforce-hha-records.test.mjs
node --test scripts/workforce-authorization-security.test.mjs
node --test scripts/workforce-matching.test.mjs
node --test scripts/workforce-coverage.test.mjs

node --test scripts/workforce-auth-preview.test.mjs
node --test scripts/workforce-camera.test.mjs scripts/workforce-form-fields.test.mjs
node --test scripts/verify_primetime_file_session.test.mjs
node --test scripts/verify_primetime_forms.test.mjs
node --test scripts/verify_primetime_maintenance.test.mjs
node --test scripts/verify_primetime_maintenance_search.test.mjs
node --test scripts/verify_primetime_manual_snapshots.test.mjs
node --test scripts/verify_primetime_read_filters.test.mjs
node --test scripts/verify_primetime_read_health.test.mjs
node --test scripts/verify_primetime_investigations.test.mjs
node --test scripts/verify_primetime_assets.test.mjs
node --test scripts/verify_primetime_data_mode.test.mjs
node --test scripts/verify_primetime_office_day.test.mjs
for source_time_tz in UTC America/Chicago Pacific/Auckland; do
  TZ="$source_time_tz" node --test scripts/verify_primetime_fallback_source_time.test.mjs
done
node --test scripts/verify_primetime_revisions.test.mjs
node --test scripts/verify-hosting-only.test.mjs
node --test scripts/release-scope.test.mjs scripts/deployment-window.test.mjs scripts/scheduled-release.test.mjs
node --test scripts/marketing-budget.test.mjs
node --test analytics-functions/report.test.js analytics-functions/query.test.js analytics-functions/live-views.test.js
python3 scripts/verify_hha_preservation_evidence.py

# Internal entries and the retired Careers redirect own separate UI contracts.
# Marketing generators must never rewrite or prune them.
find public/primetime public/caregiver.html public/home-care-careers.html -type f -print0 | sort -z | xargs -0 sha256sum > "$INTERNAL_SNAPSHOT"

python3 scripts/batch_b2_route_migration.py --guide-only
python3 scripts/build_articles.py
python3 scripts/sync_article_navigation.py
node scripts/site-polish.mjs
node scripts/site-polish-finalize.mjs
python3 scripts/seo_foundation.py
python3 scripts/verify_seo_metadata.py
python3 scripts/verify_sitemap_dates.py
python3 scripts/verify_pthhs_articles.py
python3 scripts/accessibility_foundation.py
node scripts/performance_foundation.mjs
node scripts/frontend_controls.mjs

node scripts/verify-site-output.mjs
node scripts/verify-insurance-logos.mjs
python3 scripts/generate_sensitive_term_register.py
python3 scripts/verify_batch_a.py
python3 scripts/verify_batch_b1.py
python3 scripts/verify_batch_b2.py
python3 scripts/verify_batch_b3.py
python3 scripts/verify_batch_b4.py
python3 scripts/verify_structured_navigation.py
python3 scripts/verify_accessibility_foundation.py
node scripts/verify_performance_foundation.mjs
node scripts/verify_frontend_controls.mjs
python3 scripts/repository_audit.py

diff -u "$INTERNAL_SNAPSHOT" <(
  find public/primetime public/caregiver.html public/home-care-careers.html -type f -print0 | sort -z | xargs -0 sha256sum
)

# A deployment must not contain uncommitted changes generated at release time.
# This prevents a docs-only push from silently publishing different site data.
git diff --exit-code -- \
  public \
  scripts \
  source/primetime \
  source-assets/performance \
  PTHHS_SENSITIVE_TERM_REGISTER.csv \
  firebase.json

echo "PTHHS_BUILD_AND_VERIFICATION: PASS"
