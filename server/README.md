# Suggestion server

A small Cloudflare Worker that writes resume lines with Workers AI. It has no keys or passwords. The AI belongs to the Cloudflare account it is deployed in.

Deploy: in Cloudflare, open Workers & Pages, create an application from this GitHub repository, and set the root directory to `server`. Then put the Worker's address in `config.js` at the top of the repository.

Limits, in `wrangler.jsonc`: 400 calls a day for the whole site, 30 per browser, 200 per network. One suggestion uses one or two calls. On Cloudflare's free plan, the AI stops at its daily allowance and does not bill.
