# Visitor counter setup

This shows a badge like **🟢 4 online now · 5,210 visitors** in the site footer, using the
numbers Google Analytics already collects. It takes about 10 minutes and is free.

`visitor-stats.gs` runs in Google Apps Script, not on the website. It reads Analytics with
your Google account and gives the website only the two numbers. The website file to change
is `script.js` (step 6).

## 1. Find your Analytics property ID
1. Open [analytics.google.com](https://analytics.google.com) with the account that owns the site's Analytics.
2. Click **Admin** (the gear, bottom left).
3. Under **Property**, open **Property details**.
4. Copy the **Property ID**. It's a plain number such as `412345678`, not the `G-W27RK1M2VR` ID.

## 2. Create the script
1. Open [script.google.com](https://script.google.com) with the **same Google account**.
2. Click **New project** and name it `NUBTK Visitor Stats` (top left).
3. Delete everything in `Code.gs`, then paste in the whole of `visitor-stats.gs`.
4. Replace `PASTE_YOUR_PROPERTY_ID_HERE` with your property ID, keeping the quotes:
   `const PROPERTY_ID = '412345678';`
5. Click **Save** (the disk icon).

## 3. Turn on the Analytics service
1. In the left sidebar, click **+** next to **Services**.
2. Choose **Google Analytics Data API**.
3. Leave the identifier as `AnalyticsData` and click **Add**.

## 4. Test it and approve access
1. In the function menu at the top, choose **testStats**, then click **Run**.
2. Google asks for permission: click **Review permissions** and choose your account.
3. If you see "Google hasn't verified this app", click the link
   **Go to NUBTK Visitor Stats (unsafe)**. Newer versions of this screen show the link in a
   red box; older ones hide it under **Advanced** (small grey text at the bottom left).
   Don't click "Back to safety". This warning is normal for your own script.
4. Scroll down and click **Allow** or **Continue**.
5. The **Execution log** at the bottom should show something like:
   ```
   { "activeNow": 2, "totalVisitors": 5210, "updatedAt": "..." }
   ```

## 5. Deploy it as a web app
1. Click **Deploy** (top right), then **New deployment**.
2. Click the gear next to **Select type** and choose **Web app**.
3. Set:
   - **Description:** `Visitor stats`
   - **Execute as:** **Me**
   - **Who has access:** **Anyone**
4. Click **Deploy**, then copy the **Web app URL**. It ends in `/exec`.
5. Open that URL in a new browser tab. You should see the same JSON numbers.

"Anyone" means anyone with the link can see the two numbers. It doesn't give access to
your Analytics account.

## 6. Connect the website
1. Open `script.js` and find:
   ```js
   const VISITOR_STATS_URL = '';
   ```
2. Paste the Web app URL between the quotes:
   ```js
   const VISITOR_STATS_URL = 'https://script.google.com/macros/s/AKfy.../exec';
   ```
3. Commit and push. Once GitHub Pages updates, the badge appears in the footer.

## 7. (Optional) TinyURL short links for the Share button
Without this step, the Share button makes short links with is.gd, which works with no setup.
To get TinyURL links instead, use the same script. It already contains the code.

TinyURL refuses requests sent straight from other websites, so the site asks your script and
the script asks TinyURL. Only links to `SITE_URL` (your site) are shortened.

1. In the editor, choose **testShorten** in the function menu and click **Run**. Approve the new
   access request ("Connect to an external service"). The log should show a `tinyurl.com` link.
2. Deploy a new version (see "Changing the script later" below). The URL stays the same.
3. In `script.js`, paste the same Web app URL into:
   ```js
   const SHORT_LINK_URL = 'https://script.google.com/macros/s/AKfy.../exec';
   ```
4. Commit and push. If TinyURL ever fails, the site falls back to is.gd, then to the full link.

This works even if the visitor counter isn't working yet; the two parts are independent.

## Good to know
- **Accuracy:** "Online now" means people active in the last 30 minutes. Visitors who block
  Analytics aren't counted, so the real numbers are a little higher.
- **Updates:** the website checks again every minute. The script reuses its answer for
  60 seconds, which keeps it well within Google's free limits.
- **If something fails**, the badge just stays hidden. The website never shows an error or a 0.
- **Changing the script later:** after editing it, go to **Deploy → Manage deployments**,
  click the pencil, set **Version** to **New version** and click **Deploy**. This keeps the
  same URL, so you don't need to change `script.js`.
