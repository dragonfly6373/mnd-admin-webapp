// Public API of the `feedback` feature. Other features and src/app may import ONLY from this file
// (as '@features/feedback'). Everything else in this folder is private. See .rules/RULES.md §8.

// Review moderation (TASK-019). Pages are lazy-loaded by src/app/routes/router.jsx.
export { ReviewsPage } from './pages/ReviewsPage.jsx';
export { ReportsPage } from './pages/ReportsPage.jsx';
// Store surveys (TASK-029).
export { SurveysPage } from './pages/SurveysPage.jsx';
export { NewSurveyPage } from './pages/NewSurveyPage.jsx';
export { SurveyQuestionsPage } from './pages/SurveyQuestionsPage.jsx';
export { SurveyPage } from './pages/SurveyPage.jsx';
export { SurveyResultsPage } from './pages/SurveyResultsPage.jsx';
export { FollowUpsPage } from './pages/FollowUpsPage.jsx';
export { SharesPage } from './pages/SharesPage.jsx';
export { ResponsesPage } from './pages/ResponsesPage.jsx';
export { PlatformSurveysPage } from './pages/PlatformSurveysPage.jsx';
export { SurveyTemplateEditorPage } from './pages/SurveyTemplateEditorPage.jsx';
export { SurveyTemplatesPage } from './pages/SurveyTemplatesPage.jsx';
export { BenchmarksPage } from './pages/BenchmarksPage.jsx';
export { feedbackKeys } from './hooks/useModeration.js';
// Idea box (TASK-030).
export { IdeasPage } from './pages/IdeasPage.jsx';
export { IdeaCategoriesPage } from './pages/IdeaCategoriesPage.jsx';
