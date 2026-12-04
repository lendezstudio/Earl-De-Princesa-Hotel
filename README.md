# Earl De Princesa Hotel website

Static site (HTML, CSS, JavaScript) for GitHub Pages:
https://lendezstudio.github.io/Earl-De-Princesa-Hotel/

## Editing

- Edit the page in `src/index.html` (and `src/404.html`), not the root copies.
- Rebuild after any change to `src/`, `css/style.css` or `js/main.js`:

  ```
  python -I tools/build.py
  ```

  This expands the `{{pic:name|alt text|sizes|options}}` image tags into responsive
  `<picture>` markup and adds cache-busting versions to the CSS and JS links.

## Switches (top of `js/main.js`)

```js
const SITE = {
  showRates: true,         // false shows "Ask for today's rate" instead of prices
  showPlaceholders: true,  // false hides the small "TBC" tags
  whatsapp: '639201125424',
  email: 'management@earldeprincesa.com'
};
```

## Photos

- `assets/originals/` holds the untouched source photos (client, social, stock).
- `assets/img/` holds the enhanced web versions (AVIF, WebP, JPEG at 800 and 1600 px),
  made with `python -I tools/enhance.py`.
- Stock photos are from Unsplash (Unsplash License: free for commercial use,
  no attribution required). Source page: `https://unsplash.com/photos/<id>`,
  using the id in each file name.
