/**
 * Visitor stats for the NUBTK Cover Page Generator.
 *
 * Runs in Google Apps Script (script.google.com), NOT on the website.
 * It reads Google Analytics as the account that owns the script and returns
 * only two numbers as JSON, so no login ever reaches the browser:
 *
 *   { "activeNow": 4, "totalVisitors": 5210, "updatedAt": "..." }
 *
 * Setup steps: see analytics/README.md.
 */

// Your GA4 property ID: Analytics > Admin > Property details. A plain number, not the "G-..." ID.
const PROPERTY_ID = 'PASTE_YOUR_PROPERTY_ID_HERE';

// Count total visitors from this date (yyyy-mm-dd). 2015-08-14 is the earliest Google
// allows, so it means "all time". Set it to the site's launch date if you prefer.
const START_DATE = '2015-08-14';

// Reuse the numbers for this many seconds, to stay well within Google's free quota.
const CACHE_SECONDS = 60;

/** Answers the website's request. Called by the deployed web app URL. */
function doGet() {
  const cache = CacheService.getScriptCache();
  let json = cache.get('stats');

  if (!json) {
    try {
      json = JSON.stringify(fetchStats());
      cache.put('stats', json, CACHE_SECONDS);
    } catch (error) {
      // Log the details for you; tell the website only that it failed.
      console.error(error);
      json = JSON.stringify({ error: 'unavailable' });
    }
  }

  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/** Asks Google Analytics for active users now and total visitors. */
function fetchStats() {
  const property = 'properties/' + PROPERTY_ID;

  // Users active in the last 30 minutes (Google's definition of "realtime").
  const realtime = AnalyticsData.Properties.runRealtimeReport(
    { metrics: [{ name: 'activeUsers' }] },
    property
  );

  // All visitors since START_DATE.
  const total = AnalyticsData.Properties.runReport(
    {
      dateRanges: [{ startDate: START_DATE, endDate: 'today' }],
      metrics: [{ name: 'totalUsers' }]
    },
    property
  );

  return {
    activeNow: readFirstMetric(realtime),
    totalVisitors: readFirstMetric(total),
    updatedAt: new Date().toISOString()
  };
}

/** A report with no visitors has no rows, so treat that as 0. */
function readFirstMetric(report) {
  const rows = report.rows || [];
  return rows.length ? Number(rows[0].metricValues[0].value) : 0;
}

/** Run this once from the editor to approve access and check the numbers in the log. */
function testStats() {
  console.log(JSON.stringify(fetchStats(), null, 2));
}
