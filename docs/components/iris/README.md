# Vendored Iris UI

Copied from the Iris UI registry at irisui commit `b6aaa9a` (`~/DevFolder/My-Projects/irisui`, `public/r/<item>.json`, each file written to its `target` under this folder), then formatted with oxfmt.

Local changes (grep `Local change`): `SiteHeader` takes an `extra` slot rendered before its actions (search and theme controls).

`LogStream`'s clock cell has `suppressHydrationWarning` (it prints local time, which differs between server and browser).

Other local changes: each `delete el.dataset.x` carries an `oxlint-disable-next-line entro-auth/no-delete` comment, since the repo's other rule (unicorn/prefer-dom-node-dataset) forbids `removeAttribute`.

`styles/foundation.css` is not copied: `app/globals.css` imports the token, extras and theme sheets itself and loads its own fonts.
