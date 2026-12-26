import 'server-only';
import type { RpcFunction, RpcTable } from './rpc-call';

/**
 * La lista completa de funciones de la web que la app puede llamar (necesitan internet). Cada una ya valida lo que
 * recibe, identifica a la persona con `requireUser` y aplica los límites de su plan: es la misma que usa la web.
 * Para sumar una, revisar que no dependa de cookies ni redirija.
 */
const from =
  <M>(load: () => Promise<M>, name: keyof M) =>
  async () =>
    (await load())[name] as unknown as RpcFunction;

const coach = () => import('@/features/coach/actions');
const coachScreen = () => import('./coach-screen');
const nutrition = () => import('@/features/nutrition/actions');
const coachPages = () => import('./coach-pages');
const memory = () => import('@/features/coach-memory/actions');
const settingsPages = () => import('./settings-pages');
const trainingPages = () => import('./training-pages');
const homePage = () => import('./home-extras');
const training = () => import('@/features/training/actions');
const plansPage = () => import('./plans-page');
const billing = () => import('@/features/billing/actions');
const gymPages = () => import('./gym-pages');
const gym = () => import('@/features/gym/actions');
const gymClasses = () => import('@/features/gym/class-actions');
const gymChallenges = () => import('@/features/gym/challenge-actions');
const progressPages = () => import('./progress-pages');
const checkinView = () => import('@/features/checkin/view-data');
const checkin = () => import('@/features/checkin/actions');
const friends = () => import('@/features/friends/actions');
const mealPlan = () => import('@/features/nutrition/meal-plan-actions');
const recipe = () => import('@/features/nutrition/recipe-actions');
const onboarding = () => import('@/features/onboarding/complete');
const onboardingPhotos = () => import('@/features/onboarding/analyze');
const technique = () => import('@/features/technique/actions');
const settings = () => import('@/features/settings/actions');
const sports = () => import('@/features/sports/actions');
const coachProfile = () => import('@/features/coach-profile/actions');
const account = () => import('@/features/account/actions');
const notifications = () => import('@/features/notifications/actions');
const reminders = () => import('@/features/notifications/reminder-actions');
const progressActions = () => import('@/features/progress/actions');
const deviceTokens = () => import('@/features/notifications/device-token-actions');

export const RPC_TABLE: RpcTable = {
  'coach.screen': from(coachScreen, 'coachScreen'),
  'coach.sendCoachMessage': from(coach, 'sendCoachMessage'),
  'coach.applyCoachEdit': from(coach, 'applyCoachEdit'),
  'coach.undoCoachEdit': from(coach, 'undoCoachEdit'),
  'coach.setCoachAutoApply': from(coach, 'setCoachAutoApply'),
  'coach.addCoachExerciseToPlan': from(coach, 'addCoachExerciseToPlan'),
  'coach.addCoachFoodToToday': from(coach, 'addCoachFoodToToday'),
  'coach.archiveCoachConversation': from(coach, 'archiveCoachConversation'),
  'coach.loadCoachConversation': from(coach, 'loadCoachConversation'),
  'coach.reopenCoachConversation': from(coach, 'reopenCoachConversation'),
  'coach.generatePlan': from(coach, 'generatePlan'),
  'coach.acceptGeneratedPlan': from(coach, 'acceptGeneratedPlan'),
  'coach.discardGeneratedPlan': from(coach, 'discardGeneratedPlan'),
  'coach.latestPlanDraftAction': from(coach, 'latestPlanDraftAction'),
  'coach.resolveExerciseMuscles': from(coach, 'resolveExerciseMuscles'),
  'newPlan.screen': from(coachPages, 'newPlanScreen'),
  'memory.screen': from(coachPages, 'memoryScreen'),
  'memory.add': from(memory, 'addCoachMemory'),
  'memory.delete': from(memory, 'deleteCoachMemory'),
  'memory.clear': from(memory, 'clearCoachMemories'),
  'settings.profile': from(settingsPages, 'profileScreen'),
  'settings.goals': from(settingsPages, 'goalsScreen'),
  'settings.updateProfile': from(settings, 'updateProfile'),
  'settings.updateAppearance': from(settings, 'updateAppearance'),
  'settings.updateGoal': from(settings, 'updateGoalAndTargets'),
  'sports.screen': from(settingsPages, 'sportsScreen'),
  'sports.addSport': from(sports, 'addSport'),
  'sports.updateSport': from(sports, 'updateSport'),
  'sports.deleteSport': from(sports, 'deleteSport'),
  'sports.addCompetition': from(sports, 'addCompetition'),
  'sports.deleteCompetition': from(sports, 'deleteCompetition'),
  'coachProfile.screen': from(settingsPages, 'aboutScreen'),
  'coachProfile.save': from(coachProfile, 'saveCoachProfile'),
  'coachProfile.analyzePhysique': from(coachProfile, 'analyzePhysiqueAction'),
  'account.export': from(account, 'exportUserData'),
  // La de la web además redirige y usa cookies: la app tiene la suya, con el mismo borrado.
  'account.delete': from(settingsPages, 'deleteMyAccount'),
  'notifications.screen': from(settingsPages, 'notificationsScreen'),
  'notifications.set': from(notifications, 'setNotificationPref'),
  'notifications.reminderPlan': from(reminders, 'getReminderPlan'),
  // Sólo se lee el estado: anotar y borrar pesos pasa por la sincronización.
  'notifications.weighIn': from(progressActions, 'getWeighInStatus'),
  'notifications.saveToken': from(deviceTokens, 'saveDeviceToken'),
  // La de la web redirige: la app usa la parte que guarda y decide ella a dónde ir.
  'onboarding.submit': from(onboarding, 'completeOnboarding'),
  'onboarding.analyzePhotos': from(onboardingPhotos, 'analyzeSignupPhotos'),
  // Corrección de técnica con video: viajan unos cuadros sueltos, nunca el video.
  'technique.analyze': from(technique, 'analyzeTechniqueAction'),
  'technique.status': from(technique, 'techniqueStatusAction'),
  'checkin.screen': from(checkinView, 'loadCheckinView'),
  'checkin.submit': from(checkin, 'submitCheckin'),
  'checkin.apply': from(checkin, 'applyCheckinAdjustments'),
  'friends.screen': from(progressPages, 'friendsScreen'),
  'friends.redeem': from(friends, 'redeemCodeAction'),
  'friends.remove': from(friends, 'removeFriendAction'),
  'report.screen': from(progressPages, 'reportScreen'),
  'calendar.screen': from(progressPages, 'calendarScreen'),
  'mealPlan.screen': from(progressPages, 'mealPlanScreen'),
  'mealPlan.generate': from(mealPlan, 'generateMealPlanAction'),
  'mealPlan.add': from(mealPlan, 'addMealPlanToDay'),
  'recipe.get': from(recipe, 'getRecipeAction'),
  'gym.hub': from(gymPages, 'gymHubScreen'),
  'gym.classes': from(gymPages, 'gymClassesScreen'),
  'gym.challenges': from(gymPages, 'gymChallengesScreen'),
  'gym.settings': from(gymPages, 'gymSettingsScreen'),
  'gym.join': from(gym, 'joinGym'),
  'gym.leave': from(gym, 'leaveMyGym'),
  'gym.share': from(gym, 'setMyShareActivity'),
  'gym.book': from(gymClasses, 'bookMyClass'),
  'gym.cancel': from(gymClasses, 'cancelMyClass'),
  'gym.joinWaitlist': from(gymClasses, 'joinMyWaitlist'),
  'gym.leaveWaitlist': from(gymClasses, 'leaveMyWaitlist'),
  'gym.joinChallenge': from(gymChallenges, 'joinMyChallenge'),
  'gym.leaveChallenge': from(gymChallenges, 'leaveMyChallenge'),
  'plans.screen': from(plansPage, 'plansScreen'),
  // Sólo vuelve a preguntarle a la tienda (vía RevenueCat) qué tiene pagado la cuenta de la sesión.
  'billing.sync': from(billing, 'syncMyEntitlementAction'),
  'home.extras': from(homePage, 'homeExtras'),
  'widgets.snapshot': from(homePage, 'widgetSnapshot'),
  'training.shiftPlanWeekdays': from(training, 'shiftPlanWeekdays'),
  'training.plans': from(trainingPages, 'plansScreen'),
  'training.planEditor': from(trainingPages, 'planEditorScreen'),
  'training.exercise': from(trainingPages, 'exerciseScreen'),
  'training.exerciseGuide': from(trainingPages, 'exerciseGuideScreen'),
  'training.workout': from(trainingPages, 'workoutScreen'),
  // Las de la web redirigen: la app usa las suyas, con la misma parte que guarda.
  'training.createPlan': from(trainingPages, 'createMyPlan'),
  'training.deletePlan': from(trainingPages, 'deleteMyPlan'),
  'training.updatePlan': from(training, 'updatePlan'),
  'training.addPlanDay': from(training, 'addPlanDay'),
  'training.updatePlanDay': from(training, 'updatePlanDay'),
  'training.deletePlanDay': from(training, 'deletePlanDay'),
  'training.addPlanExercise': from(training, 'addPlanExercise'),
  'training.updatePlanExercise': from(training, 'updatePlanExercise'),
  'training.deletePlanExercise': from(training, 'deletePlanExercise'),
  'training.reorderPlanExercises': from(training, 'reorderPlanExercises'),
  'training.createExercise': from(training, 'createExercise'),
  // De la alimentación sólo lo que necesita internet: anotar pasa por la sincronización.
  'food.lookupBarcode': from(nutrition, 'lookupBarcodeAction'),
  'food.estimatePhoto': from(nutrition, 'estimateMealPhotoAction'),
  'food.estimateText': from(nutrition, 'estimateMealTextAction'),
  'food.create': from(nutrition, 'createCustomFood'),
};
