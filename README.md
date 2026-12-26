# Wedding frontend

The website and its admin area: plain HTML, CSS and JavaScript. There is no build step, and any static host can serve it.

## Run it locally

Start the backend first (see its README), then in this folder:

```bash
npx http-server -p 3000 -c-1
```

Open http://localhost:3000, or http://localhost:3000/admin/login.html for the admin area. Use port 3000, because the API only accepts listed origins. Opening the files directly will not work: browsers block JavaScript modules there.

## Before you publish

Everything marked sample or placeholder must be replaced.

1. `js/config.js`: the production API address, and a Google Maps key if you want both venues on one styled map. Restrict that key to your domain in Google Cloud.
2. `index.html`, `guestbook.html`: names, date and domain in the `<title>`, description and `og:` tags. WhatsApp reads these directly, so the admin area cannot change them.
3. `assets/images/og.jpg`: the 1200 by 630 image shown when the link is shared.
4. Admin area: names, dates, story, venues, photographs, music. Then untick "Show the sample content notice".
5. Admin > Website > **Download offline copy**: replace `js/content.js` with it. Guests see this copy if the API is unreachable on their first visit, so download it again whenever details change.

## Deploy

Publish this repository as it is, with no build command.

- **Netlify** or **Cloudflare Pages**: publish directory `.`. Security headers come from `_headers`.
- **Vercel**: framework "Other". Headers come from `vercel.json`.

Connect your domain, then add that exact address to `FRONTEND_ORIGINS` on the backend.

## Where things are

| | |
| --- | --- |
| `css/variables.css` | Colours, fonts, spacing |
| `js/animations.js` | All motion. In HTML, add `data-reveal="lines"` (or `words`, `rise`, `clip-up`, `clip-left`, `clip-right`) or `data-parallax` |
| `js/api.js` | The only place requests are made |
| `js/site-data.js` | Loads the API, the saved copy, or `content.js` |
| `js/vendor/` | GSAP 3.12.7, ScrollTrigger, Lenis 1.1.18 |

## Credits

`assets/audio/the-golden-thread.mp3` was generated for this project and contains no third-party recordings.

The placeholder photographs, and the sample film made from them, come from Unsplash under the [Unsplash License](https://unsplash.com/license) and have been recoloured. They show real people who are not connected to this wedding, so replace them. Unsplash photo ids:

- `hero.webp`: 1532712938310-34cb3982ef74
- `countdown.webp`: 1519741497674-611481863552
- `closing.webp`: 1544078751-58fee2d8a03b
- `veil-hands.webp`: 1545232979-8bf68ee9b1af
- `story-met.webp`: 1439539698758-ba2680ecadb9
- `story-date.webp`: 1494774157365-9e04c6720e47
- `story-proposal.webp`: 1529634806980-85c3dd6d34ac
- `story-engagement.webp`: 1520854221256-17451cc331bf
- `story-journey.webp`: 1509610973147-232dfea52a97
- `venue-garden.webp`: 1523438885200-e635ba2c371e
- `venue-nave.webp`: 1473177104440-ffee2f376098
- `gallery-veil.webp`: 1460978812857-470ed1c77af0
- `gallery-shore.webp`: 1537633552985-df8429e8048b
- `gallery-meadow.webp`: 1546032996-6dfacbacbf3f
- `gallery-hills.webp`: 1604017011826-d3b4c23f8914
- `gallery-palm.webp`: 1606216794074-735e91aa2c92
- `gallery-lake.webp`: 1591604466107-ec97de577aff
- `gallery-bouquet.webp`: 1550005809-91ad75fb315f
- `gallery-hands.webp`: 1465495976277-4387d4b0b4c6
- `gallery-rings.webp`: 1515934751635-c81c6bc9a2d8
- `gallery-arch.webp`: 1529636798458-92182e662485
- `gallery-petals.webp`: 1583939003579-730e3918a45a
- `gallery-aisle.webp`: 1595407753234-0882f1e77954
- `gallery-shoes.webp`: 1509927083803-4bd519298ac4
- `gallery-table.webp`: 1519225421980-715cb0215aed
