---
name: z-screenshot-proof
description: Take and read screenshots that prove what they claim. Open before you script, take or read pictures for a before-and-after, a merge request or any visual claim - line wraps, toasts and fixed bars, tall pages, mocked network calls, clicks that save data, dark themes and addresses in test data.
---

# z-screenshot-proof: Screenshots That Prove What They Claim

Each rule comes from a picture that hid a fault or showed the wrong state (October to November 2026).

- **Page text proves words, never how they are drawn.** `innerText`, `textContent` and DOM probes cannot show where a line wraps, whether a dot sits on its own line or whether something is clipped; comparing `scrollWidth` with the viewport passes clipped content. Open the picture, cropped, at each width you name.
- **Full-page screenshots can lose fixed elements.** Toasts, sticky bars and bottom sheets are `position: fixed`. A full-page shot can drop or misplace them, and test helpers often hide toasts on purpose. Shoot them as viewport shots. Before you call a missing fixed element a defect, check whether your own screenshot code hid it.
- **Chromium draws nothing below 16,384 device pixels in one shot.** A taller page turns grey past that point. Scroll to the part you need, or clip to it.
- **Read several pictures in one turn.** Every turn can resend the whole session. Tile 6 to 8 film frames or phone shots into one sheet and read that; send full-size desktop reads together. A sheet only finds problems: open any frame that looks wrong, and every picture you will show, at full size.
- **Playwright's `page.route(url, ...)` answers every method on that URL.** In the handler, check `route.request().method()` and call `route.fallback()` for methods you are not mocking. Mock the exact write route, never a wildcard that also serves the page's reads. A run that exits `0` with an error message in the picture is a broken setup, not a pass.
- **A click that saves data changes every later shot.** Runners often shoot every route at one width before the next, so a click made at 1440 has already happened before every 390 shot. Seed each state you need or reset between shots, and never take a "before" picture after a write.
- **Check that the theme really applied.** A theme name the code does not know can silently shoot the light theme. Open each dark picture, or check its mean brightness: with Pillow, `Image.open(f).convert('L').resize((40, 40))` with a mean under about 60 is dark.
- **Wait for a visible element, never a hidden input.** `waitForSelector` waits for visibility by default, so it times out on a hidden checkbox. Wait for and click its label.
- **Do not call a picture missing while the run that writes it is still writing.** Wait until the run has ended.
- **Use made-up addresses and emails in seeds, undo files and pictures.** Text checks read text, not pixels, so a real address drawn in a picture passes them. Use something like `123 Example St` and `name@example.com`.
