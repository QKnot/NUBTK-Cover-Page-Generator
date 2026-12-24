/**
 * Visitor stats for the NUBTK Cover Page Generator.
 *
 * Runs in Google Apps Script (script.google.com), NOT on the website.
 * It reads Google Analytics as the account that owns the script and returns
 * only two numbers as JSON, so no login ever reaches the browser:
 *
 *   { "activeNow": 4, "totalVisitors": 5210, "updatedAt": "..." }
 *
 * It also makes TinyURL short links for the share button (?action=shorten).
 * TinyURL refuses requests sent straight from other websites (no CORS), so
 * the site asks this script, and the script asks TinyURL.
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

// Only links to this site are shortened, so nobody can use your script for other links.
const SITE_URL = 'https://qknot.github.io/NUBTK-Cover-Page-Generator/';

/** Answers the website's request. Called by the deployed web app URL. */
function doGet(e) {
  const params = (e && e.parameter) || {};
  if (params.action === 'shorten') {
    return jsonOutput(shortenLink(params.url));
  }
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

function jsonOutput(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

/** Makes a TinyURL short link (free, no TinyURL account needed). */
function shortenLink(url) {
  url = String(url || '');
  if (url.indexOf(SITE_URL) !== 0 || url.length > 8000) {
    return { error: 'not allowed' };
  }
  try {
    const response = UrlFetchApp.fetch(
      'https://tinyurl.com/api-create.php?url=' + encodeURIComponent(url),
      { muteHttpExceptions: true }
    );
    const shortUrl = response.getContentText().trim();
    if (response.getResponseCode() === 200 && /^https:\/\/tinyurl\.com\/[A-Za-z0-9_-]+$/.test(shortUrl)) {
      return { shortUrl: shortUrl };
    }
    console.error('TinyURL answered ' + response.getResponseCode() + ': ' + shortUrl.slice(0, 200));
  } catch (error) {
    console.error(error);
  }
  return { error: 'unavailable' };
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

/** Run this once from the editor to approve the TinyURL request and see a short link in the log. */
function testShorten() {
  console.log(JSON.stringify(shortenLink(SITE_URL + '?data=test')));
}
