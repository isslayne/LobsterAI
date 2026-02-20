import { configService } from './config';

type ThemeType = 'light' | 'dark' | 'system';
type ThemeStyle = 'tahoe';

const THEME_STYLE_MAP: Record<'light' | 'dark', ThemeStyle> = {
  dark: 'tahoe',
  light: 'tahoe',
};

class ThemeService {
  private mediaQuery: MediaQueryList | null = null;
  private currentTheme: ThemeType = 'system';
  private appliedStyle: ThemeStyle | null = null;
  private initialized = false;
  private mediaQueryListener: ((event: MediaQueryListEvent) => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    }
  }

  initialize(): void {
    if (this.initialized) {
      return;
    }
    this.initialized = true;

    try {
      const config = configService.getConfig();
      this.setTheme(config.theme);

      if (this.mediaQuery) {
        this.mediaQueryListener = (e) => {
          if (this.currentTheme === 'system') {
            this.applyTheme(e.matches ? 'dark' : 'light');
          }
        };
        this.mediaQuery.addEventListener('change', this.mediaQueryListener);
      }
    } catch (error) {
      console.error('Failed to initialize theme:', error);
      this.setTheme('system');
    }
  }

  setTheme(theme: ThemeType): void {
    const effectiveTheme = theme === 'system'
      ? (this.mediaQuery?.matches ? 'dark' : 'light')
      : theme;

    const targetStyle = THEME_STYLE_MAP[effectiveTheme];

    if (this.currentTheme === theme && this.appliedStyle === targetStyle) {
      return;
    }

    this.currentTheme = theme;
    this.applyTheme(effectiveTheme);
  }

  getTheme(): ThemeType {
    return this.currentTheme;
  }

  getEffectiveTheme(): 'light' | 'dark' {
    if (this.currentTheme === 'system') {
      return this.mediaQuery?.matches ? 'dark' : 'light';
    }
    return this.currentTheme;
  }

  private applyTheme(theme: 'light' | 'dark'): void {
    const style = THEME_STYLE_MAP[theme];

    if (this.appliedStyle === style) {
      return;
    }

    this.appliedStyle = style;
    const root = document.documentElement;

    root.setAttribute('data-theme', style);

    root.classList.remove('dark', 'light');
    root.classList.add(theme);

    document.body.classList.remove('dark', 'light');
    document.body.classList.add(theme);
  }
}

export const themeService = new ThemeService();
