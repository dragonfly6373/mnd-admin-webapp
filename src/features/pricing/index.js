// Public API of the `pricing` feature. Other features and src/app may import ONLY from this file
// (as '@features/pricing'). Everything else in this folder is private. See .rules/RULES.md §8.

// Price lists, promotions, campaigns and budgets (TASK-008 slice 2). Pages are lazy-loaded by src/app/routes/router.jsx.
export { PriceListsPage } from './pages/PriceListsPage.jsx';
export { PriceListPage } from './pages/PriceListPage.jsx';
export { pricingKeys } from './hooks/usePricing.js';
export { PromotionsPage } from './pages/PromotionsPage.jsx';
export { PromotionPage } from './pages/PromotionPage.jsx';
export { CampaignsPage } from './pages/CampaignsPage.jsx';
export { CampaignPage } from './pages/CampaignPage.jsx';
// Survey reward assignments (TASK-029, backend E05-T08): platform screen.
export { SurveyRewardAssignmentsPage } from './pages/SurveyRewardAssignmentsPage.jsx';
// Slot markdown rules (TASK-028, backend E05-T09).
export { SlotMarkdownRulesPage } from './pages/SlotMarkdownRulesPage.jsx';
export { SlotMarkdownRulePage } from './pages/SlotMarkdownRulePage.jsx';
export { SlotPriceOverridesPage } from './pages/SlotPriceOverridesPage.jsx';
export { SlotPriceOverridePage } from './pages/SlotPriceOverridePage.jsx';
