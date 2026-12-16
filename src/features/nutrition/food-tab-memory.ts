const KEY = 'forza:food-tab';

/**
 * La pestaña con la que se abre "Agregar alimento". La promesa de la app es describir lo que se comió con palabras, así
 * que arranca en "Describir"; si la persona elige otra, se acuerda de la última (buscar o describir).
 */
export function initialFoodTab(): 'search' | 'describe' {
  try {
    return window.localStorage.getItem(KEY) === 'search' ? 'search' : 'describe';
  } catch {
    return 'describe';
  }
}

export function rememberFoodTab(tab: string): void {
  if (tab !== 'search' && tab !== 'describe') return;
  try {
    window.localStorage.setItem(KEY, tab);
  } catch {
    /* no se recuerda */
  }
}
