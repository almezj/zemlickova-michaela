# Michaela Zemlickova — website

Frontend (`public/`: plain HTML, CSS and JS) and backend (`server.js`: Node, no dependencies).

```bash
npm start      # http://localhost:3000
npm test
```

- `data/artworks.json` holds the works shown in the grid. Add a work by adding an entry and its image in `public/img/`. `technique` is one of `ink-white`, `ink-black`, `gold`, `watercolour`.
- Enquiries from the site are saved to `data/enquiries.jsonl` (not committed).
- API: `GET /api/artworks[?technique=]`, `GET /api/artworks/:id`, `POST /api/enquiries`.

The look follows the Michaela Zemlickova design system (Manrope, white paper, signature and signature line). Artwork images are web captures for now; titles and sizes are placeholders until proper scans and details arrive.

## Instagram and print sales

- `data/site.json` holds the Instagram handle (without @), the currency, the CZK per EUR rate used for the euro figure next to original prices, and the print sizes with prices in cents.
- Each work in `data/artworks.json` has `price`: the original's price in CZK.
- "buy print" starts a Stripe Checkout payment when the server runs with `STRIPE_SECRET_KEY` set (and `SITE_URL` once it is hosted). Without a key, the button says online payment is not switched on yet.
