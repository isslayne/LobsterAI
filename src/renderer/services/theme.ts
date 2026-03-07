import { configService } from './config';

type ThemeType = 'light' | 'dark' | 'system';
export type ThemeStyle = 'tahoe' | 'steelblue';

class ThemeService {
  private mediaQuery: MediaQueryList | null = null;
  private currentTheme: ThemeType = 'system';
  private currentStyle: ThemeStyle = 'tahoe';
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
      this.currentStyle = config.themeStyle || 'tahoe';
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
    this.currentTheme = theme;
    const effectiveTheme = theme === 'system'
      ? (this.mediaQuery?.matches ? 'dark' : 'light')
      : theme;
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

  setStyle(style: ThemeStyle): void {
    if (this.currentStyle === style) return;
    this.currentStyle = style;
    const root = document.documentElement;
    root.setAttribute('data-theme', style);
  }

  getStyle(): ThemeStyle {
    return this.currentStyle;
  }

  private applyTheme(theme: 'light' | 'dark'): void {
    const root = document.documentElement;

    root.setAttribute('data-theme', this.currentStyle);

    root.classList.remove('dark', 'light');
    root.classList.add(theme);

    document.body.classList.remove('dark', 'light');
    document.body.classList.add(theme);
  }
}

export const themeService = new ThemeService();
