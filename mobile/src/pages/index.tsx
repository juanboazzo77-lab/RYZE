import type { ComponentType } from 'react';
import { matchPath, type AppLink } from '@/lib/app-routes';
import type { Tab } from '../shell';
import { MemoryPage, NewPlanPage } from './coach';
import { AboutPage, AccountPage, GoalsPage, NotificationsPage, ProfilePage, SportsPage } from './settings';
import { CalendarPage, CheckinPage, FriendsPage, MealPlanPage, NutritionHistoryPage, PhotosPage, ReportPage } from './progress';
import { GymChallengesPage, GymClassesPage, GymHubPage, GymSettingsPage } from './gym';
import { PlansPage } from './plans';
import { ExercisePage, PlanEditorPage, PlansListPage, WorkoutPage } from './training';
import type { PageProps } from './types';

export type PageTab = Tab | 'settings';

interface PageDef {
  pattern: string;
  /** Qué botón queda marcado mientras está abierta. */
  tab: PageTab;
  Component: ComponentType<PageProps>;
}

/** Las pantallas internas de la app, con la misma dirección que en la web. */
const PAGES: PageDef[] = [
  { pattern: '/coach/memory', tab: 'coach', Component: MemoryPage },
  { pattern: '/coach/new-plan', tab: 'coach', Component: NewPlanPage },
  { pattern: '/checkin', tab: 'progress', Component: CheckinPage },
  { pattern: '/progress/photos', tab: 'progress', Component: PhotosPage },
  { pattern: '/progress/friends', tab: 'progress', Component: FriendsPage },
  { pattern: '/progress/report', tab: 'progress', Component: ReportPage },
  { pattern: '/calendar', tab: 'home', Component: CalendarPage },
  { pattern: '/nutrition/plan', tab: 'nutrition', Component: MealPlanPage },
  { pattern: '/nutrition/history', tab: 'nutrition', Component: NutritionHistoryPage },
  { pattern: '/training/gym', tab: 'train', Component: GymHubPage },
  { pattern: '/training/gym/clases', tab: 'train', Component: GymClassesPage },
  { pattern: '/training/gym/retos', tab: 'train', Component: GymChallengesPage },
  { pattern: '/settings/gym', tab: 'settings', Component: GymSettingsPage },
  { pattern: '/settings/plans', tab: 'settings', Component: PlansPage },
  { pattern: '/training/plans', tab: 'train', Component: PlansListPage },
  { pattern: '/training/plans/:planId', tab: 'train', Component: PlanEditorPage },
  { pattern: '/training/exercises/:exerciseId', tab: 'train', Component: ExercisePage },
  { pattern: '/training/workouts/:workoutId', tab: 'train', Component: WorkoutPage },
  { pattern: '/settings/profile', tab: 'settings', Component: ProfilePage },
  { pattern: '/settings/goals', tab: 'settings', Component: GoalsPage },
  { pattern: '/settings/sports', tab: 'settings', Component: SportsPage },
  { pattern: '/settings/about', tab: 'settings', Component: AboutPage },
  { pattern: '/settings/notifications', tab: 'settings', Component: NotificationsPage },
  { pattern: '/settings/account', tab: 'settings', Component: AccountPage },
];

/** Las direcciones que en la app son una de las secciones principales. */
export const SECTIONS: Record<string, PageTab> = {
  '/dashboard': 'home',
  '/nutrition': 'nutrition',
  '/training': 'train',
  '/progress': 'progress',
  '/coach': 'coach',
  '/settings': 'settings',
};

export function findPage(link: AppLink) {
  for (const page of PAGES) {
    const params = matchPath(page.pattern, link.path);
    if (params) return { ...page, params };
  }
  return null;
}
