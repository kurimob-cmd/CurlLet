# CurlLet

curl, but it lives in your bookmark bar.

A bookmarklet curl client that runs **inside the page you are viewing**.
Set method, URL, headers and body, send, and read the status, headers and
body — with your logged-in cookies, because requests go out as that page's
own origin.

- Paste a curl command (e.g. DevTools' "Copy as cURL") to import it into the form
- Copy any request back out as a curl command
- Per-site history (last 20 requests), tap to restore
- JSON pretty-printing, timing and size display
- Japanese / English UI

**Try it / install:** https://kurimob-cmd.github.io/CurlLet/

## Install

- **Desktop:** drag the CurlLet button on the page above to your bookmarks bar
  (full version, works even on strict-CSP sites).
- **Mobile:** copy the short loader code (~1,250 characters) from the page,
  bookmark any page, then edit it — name it `curllet` and replace the URL
  with the copied code.

> ⚠ On Android Chrome, tapping the bookmark in the bookmarks list does NOT
> run it. On the target page, type `curllet` in the address bar and tap the
> bookmark suggestion with the star.

## Limits (how it differs from curl)

- Same-origin requests are sent freely with cookies. Cross-origin requests
  depend on the target site's CORS settings; without permission the browser
  blocks them.
- Forbidden headers (Cookie, Host, Origin, Referer, User-Agent, ...) cannot
  be set; the panel warns you. Cookies are attached by the browser.
- http targets from an https page are blocked as mixed content.
- The mobile loader fetches `payload.js` externally, so strict-CSP
  (`script-src`) sites may block it. Use the full version on desktop there.
- No file uploads (multipart) or binary bodies. Response display is capped
  at the first 200KB.
- History lives in each site's localStorage (Safari may clear it after long
  inactivity).

## Safety

For your own sites and authorized testing. The mobile loader connects to
kurimob-cmd.github.io to fetch its payload, but never sends your request
data anywhere — everything runs inside your browser.

## Development

`payload.js` is the single source of truth for the panel.
`index.html` is generated from `index.template.html` + `payload.js`:

```sh
python3 tools/build.py
```

## License

MIT
