# Command search focus styling — 2026-12-01

The shared site focus rule overrides the shadcn Command input's intended borderless appearance, drawing a rounded ring inside an already bordered popover. Fix the shared component boundary: exclude Command search inputs from the generic outer outline, make the integrated input square/borderless, and indicate keyboard focus with the search row's existing divider colour. Keep automatic input focus, active-option highlighting, arrow/Enter selection and Escape focus return. Other form controls retain the shared outer focus indicator.

Regression: language picker checks in both languages and390/1280px must assert no search outline/shadow, a visible focused divider, intact focus/ARIA/selection and no layout shift/overflow. No calculation, catalogue, scanner or other form-focus policy changes.

Verified: regression failed against the old search outline, then all eight bilingual desktop/mobile language-picker and normal-field-focus cases passed. Production build, ESLint and UI guard passed. The focused search has no outline, radius or shadow; the divider changes to the shared ring colour. Normal textareas retain their visible focus outline. No logic or dependencies changed.
