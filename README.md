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
