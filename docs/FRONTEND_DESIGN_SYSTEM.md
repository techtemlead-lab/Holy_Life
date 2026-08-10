# Holy Life Frontend Design System

এই document Holy Life-এর frontend presentation layer-এর current design contract। Backend, database, authentication, RBAC, Super Admin isolation, data-scope এবং business workflow এই redesign-এর বাইরে এবং অপরিবর্তিত।

## 1. Product surfaces

Holy Life একটি unified ecosystem:

- Public Website — discovery-focused, branded, তুলনামূলক colorful
- Member Dashboard — balanced, friendly, task-focused
- Admin — dense but readable operational workspace
- Super Admin — restrained, high-authority control center

Healthcare, Learning ও Commerce-এর visual identity আলাদা থাকবে, কিন্তু একই brand system-এর ভেতরে।

## 2. Brand and semantic color

- Core: teal + deep blue
- Healthcare: teal/emerald
- Commerce: warm amber/orange
- Learning: indigo/violet
- Success/Warning/Danger/Info শুধুমাত্র semantic meaning-এ ব্যবহার করা হবে।

Page/component-এ uncontrolled literal color ছড়িয়ে না দিয়ে semantic CSS variables ব্যবহার করতে হবে। Light ও Dark theme-এ token value আলাদা, component contract একই।

## 3. Theme contract

Supported preference:

- `light`
- `dark`
- `system`

`system` preference নিজস্ব stored value; resolved visual theme Light/Dark হলেও stored preference বদলাবে না। Browser/OS theme পরিবর্তন হলে System mode live update হবে। Root layout body render হওয়ার আগে small bootstrap script theme resolve করে, যাতে obvious Light→Dark flash না হয়।

Theme cookie/local storage:

- `holy_life_theme`
- `holy-life-theme`

## 4. Language contract

Supported locale:

- `bn` — Bangla-focused Bangladesh UI
- `en` — complete English UI

Core/system UI text centralized dictionary-তে থাকবে। Known default CMS text exact-phrase map দিয়ে Bangla করা যাবে, কিন্তু custom admin/CMS-entered content silently machine-translate করা যাবে না।

Locale cookie/local storage:

- `holy_life_locale`
- `holy-life-locale`

Bangla version technical/product English terms naturalভাবে রাখতে পারে: Dashboard, Admin, Email, Password, Course, Product, Order, Invoice, Payment, API, OTP ইত্যাদি।

## 5. Typography

- Latin UI: Inter/system sans
- Bangla: Noto Sans Bengali / Hind Siliguri fallback stack
- Important navigation/sidebar text tiny করা যাবে না
- Bangla body line-height বেশি রাখা হয়েছে যাতে matra/conjunct clip না করে
- Minimum touch target: ~44px

## 6. Responsive contract

Official QA widths:

`320, 360, 375, 390, 430, 768, 820, 1024, 1280, 1366, 1440, 1920+`

Rules:

- Page-level accidental horizontal scrolling নিষিদ্ধ
- Mobile public menu/drawer normal document flow-এর বাইরে fixed/off-canvas থাকবে
- Mobile Admin/Super Admin sidebar drawer হবে; content-এর পাশে squeeze হবে না
- Wide table নিজ container-এর ভেতরে scroll করবে
- Long Bangla label হলে wrap/reflow করতে হবে, font-size অস্বাভাবিক ছোট করা যাবে না
- 1366×768 operational UI-এর critical target

## 7. Public visual rhythm

Public hero একই generic glass card repeat করবে না। Context-aware hero visual:

- health
- doctors
- appointment
- learning
- commerce
- about

Card grid-এ healthcare/learning/commerce accent controlledভাবে ব্যবহার হবে। CTA-তে high contrast label বাধ্যতামূলক।

## 8. Healthcare

Doctor card:

- avatar/photo slot
- department/specialty
- experience
- fee
- location/room
- View profile / Check availability actions

Actions card-এর bottom row-তে থাকবে; badge/text/actions overlap করা নিষিদ্ধ।

## 9. Learning

একটি মাত্র published Course থাকলে huge empty grid দেখানো হবে না। Featured course + intentional “more learning coming” companion state ব্যবহার করা হবে। Multiple course হলে regular grid।

## 10. Commerce

Product imagery dominant থাকবে; fallback brand mark ব্যবহার করা যাবে। Category/brand, review state, price, stock state এবং primary action scan-friendly থাকবে।

## 11. Accessibility

- keyboard focus visible
- semantic labels
- theme-independent contrast
- color alone status indicator নয়
- reduced-motion respect
- drawer closed থাকলে focus/pointer interaction বন্ধ

## 12. Functional safety

Frontend redesign কখনোই নিচের logic পরিবর্তনের কারণ হতে পারবে না:

- existing routes
- member authentication
- dedicated `/super-admin` environment credential login
- `/admin` RBAC
- permissions/data scopes
- APIs
- appointment calculations and booking logic
- commerce inventory/order/payment logic
- learning/enrollment logic
- audit/finance/messaging/notification logic

## 13. Acceptance matrix

- Bangla + Light
- Bangla + Dark
- Bangla + System
- English + Light
- English + Dark
- English + System
- Public/Auth/Member/Admin/Super Admin shared shells
- 320px → 1920+ responsive behavior
- no page-level accidental horizontal overflow
- no Appointment doctor-card overlap
- no theme hydration error/obvious initial flash
- custom CMS content preserved
