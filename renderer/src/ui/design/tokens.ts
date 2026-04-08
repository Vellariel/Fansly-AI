/**
 * Design System Tokens - Telegram/Durov Style
 * Clean, minimal, functional design inspired by world-class interfaces
 */

export const design = {
  // Typography System
  typography: {
    fontFamily: 'SF Pro Display, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif',
    fontWeight: {
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
    fontSize: {
      xs: '11px',
      sm: '13px',
      base: '15px',
      lg: '17px',
      xl: '20px',
      '2xl': '24px',
      '3xl': '32px',
    },
    lineHeight: {
      tight: 1.2,
      normal: 1.4,
      relaxed: 1.6,
    },
  },

  // Color System - Durov-Style Excellence
  colors: {
    // Primary Blue - Telegram-inspired with perfect balance
    primary: {
      50: '#f0f9ff',
      100: '#e0f2fe',
      200: '#bae6fd',
      300: '#7dd3fc',
      400: '#38bdf8',
      500: '#0ea5e9',
      600: '#0284c7',
      700: '#0369a1',
      800: '#075985',
      900: '#0c4a6e',
    },

    // Neutrals - Carefully crafted for dark theme excellence
    neutral: {
      0: '#ffffff',
      25: '#fcfcfc',
      50: '#f9f9f9',
      100: '#f1f1f1',
      150: '#eeeeee',
      200: '#e4e4e4',
      250: '#d9d9d9',
      300: '#d1d1d1',
      350: '#c4c4c4',
      400: '#a6a6a6',
      450: '#8b8b8b',
      500: '#6b6b6b',
      550: '#565656',
      600: '#4a4a4a',
      650: '#3d3d3d',
      700: '#2d2d2d',
      750: '#242424',
      800: '#1a1a1a',
      825: '#181818',
      850: '#151515',
      875: '#131313',
      900: '#111111',
      925: '#0e0e0e',
      950: '#0a0a0a',
      975: '#060606',
    },

    // Semantic Colors - Enhanced for dark theme visibility
    success: {
      50: '#f0fdf4',
      100: '#dcfce7',
      200: '#bbf7d0',
      300: '#86efac',
      400: '#4ade80',
      500: '#22c55e',
      600: '#16a34a',
      700: '#15803d',
      800: '#166534',
      900: '#14532d',
      950: '#052e16',
    },
    warning: {
      50: '#fffbeb',
      100: '#fef3c7',
      200: '#fde68a',
      300: '#fcd34d',
      400: '#fbbf24',
      500: '#f59e0b',
      600: '#d97706',
      700: '#b45309',
      800: '#92400e',
      900: '#78350f',
      950: '#451a03',
    },
    danger: {
      50: '#fef2f2',
      100: '#fee2e2',
      200: '#fecaca',
      300: '#fca5a5',
      400: '#f87171',
      500: '#ef4444',
      600: '#dc2626',
      700: '#b91c1c',
      800: '#991b1b',
      900: '#7f1d1d',
      950: '#450a0a',
    },

    // Special Colors - Refined for dark theme
    overlay: 'rgba(0, 0, 0, 0.75)',
    overlayLight: 'rgba(0, 0, 0, 0.4)',
    backdrop: 'rgba(255, 255, 255, 0.8)',
    backdropDark: 'rgba(0, 0, 0, 0.8)',
    glass: 'rgba(255, 255, 255, 0.1)',
    glassDark: 'rgba(0, 0, 0, 0.2)',
  },

  // Spacing System (8pt grid)
  spacing: {
    0: '0',
    1: '4px',
    2: '8px',
    3: '12px',
    4: '16px',
    5: '20px',
    6: '24px',
    7: '28px',
    8: '32px',
    10: '40px',
    12: '48px',
    16: '64px',
    20: '80px',
    24: '96px',
  },

  // Border Radius
  radius: {
    none: '0',
    sm: '4px',
    base: '6px',
    md: '8px',
    lg: '12px',
    xl: '16px',
    '2xl': '24px',
    full: '9999px',
  },

  // Shadows - Durov-Style Depth System
  shadow: {
    // Light theme shadows
    light: {
      xs: '0 1px 2px 0 rgba(0, 0, 0, 0.03)',
      sm: '0 1px 3px 0 rgba(0, 0, 0, 0.08), 0 1px 2px 0 rgba(0, 0, 0, 0.04)',
      base: '0 2px 4px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
      md: '0 4px 8px -2px rgba(0, 0, 0, 0.12), 0 2px 4px -1px rgba(0, 0, 0, 0.08)',
      lg: '0 8px 16px -4px rgba(0, 0, 0, 0.12), 0 4px 8px -2px rgba(0, 0, 0, 0.08)',
      xl: '0 16px 32px -8px rgba(0, 0, 0, 0.12), 0 8px 16px -4px rgba(0, 0, 0, 0.08)',
      inner: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)',
    },
    // Dark theme shadows - enhanced visibility
    dark: {
      xs: '0 1px 2px 0 rgba(0, 0, 0, 0.4)',
      sm: '0 2px 4px 0 rgba(0, 0, 0, 0.5), 0 1px 2px 0 rgba(0, 0, 0, 0.3)',
      base: '0 4px 8px 0 rgba(0, 0, 0, 0.6), 0 2px 4px 0 rgba(0, 0, 0, 0.4)',
      md: '0 8px 16px -2px rgba(0, 0, 0, 0.7), 0 4px 8px -1px rgba(0, 0, 0, 0.5)',
      lg: '0 16px 32px -4px rgba(0, 0, 0, 0.8), 0 8px 16px -2px rgba(0, 0, 0, 0.6)',
      xl: '0 24px 48px -8px rgba(0, 0, 0, 0.9), 0 16px 32px -4px rgba(0, 0, 0, 0.7)',
      inner: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.3)',
      glow: '0 0 20px rgba(14, 165, 233, 0.15)', // Subtle blue glow for focus states
    },
    // Legacy support
    sm: '0 1px 3px 0 rgba(0, 0, 0, 0.08), 0 1px 2px 0 rgba(0, 0, 0, 0.04)',
    base: '0 2px 4px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
    md: '0 4px 8px -2px rgba(0, 0, 0, 0.12), 0 2px 4px -1px rgba(0, 0, 0, 0.08)',
    lg: '0 8px 16px -4px rgba(0, 0, 0, 0.12), 0 4px 8px -2px rgba(0, 0, 0, 0.08)',
    xl: '0 16px 32px -8px rgba(0, 0, 0, 0.12), 0 8px 16px -4px rgba(0, 0, 0, 0.08)',
    inner: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)',
  },

  // Animation & Transitions
  animation: {
    duration: {
      fast: '150ms',
      normal: '200ms',
      slow: '300ms',
      slower: '500ms',
    },
    easing: {
      ease: 'cubic-bezier(0.4, 0, 0.2, 1)',
      easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
      easeOut: 'cubic-bezier(0, 0, 0.2, 1)',
      easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
      spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    },
  },

  // Z-Index System
  zIndex: {
    hide: -1,
    auto: 'auto',
    base: 0,
    docked: 10,
    dropdown: 1000,
    sticky: 1100,
    banner: 1200,
    overlay: 1300,
    modal: 1400,
    popover: 1500,
    skipLink: 1600,
    toast: 1700,
    tooltip: 1800,
    confirm: 1900, // Confirmation dialogs above everything else
  },

  // Layout Constants
  layout: {
    containerMaxWidth: '1200px',
    sidebarWidth: '240px',
    headerHeight: '60px',
    mobileBreakpoint: '768px',
  },

  // Component Specific
  components: {
    button: {
      height: {
        sm: '32px',
        md: '40px',
        lg: '48px',
      },
      padding: {
        sm: '0 12px',
        md: '0 16px',
        lg: '0 24px',
      },
    },
    input: {
      height: {
        sm: '32px',
        md: '40px',
        lg: '48px',
      },
    },
    card: {
      padding: '24px',
      radius: '12px',
    },
  },
} as const

// Theme variants - Durov-Style Excellence
export const themes = {
  light: {
    // Backgrounds - Telegram/macOS Style: мягкие, тёплые, не ослепляющие
    background: '#f5f5f7', // Мягкий серый, как в macOS/iOS
    surface: '#ffffff',
    surfaceElevated: '#ffffff',
    surfaceHover: '#e8e8ea', // Чёткий, но не резкий hover
    surfaceActive: '#d1d1d6', // Видимый active state
    
    // Borders - Чёткие и видимые, как в Telegram
    border: '#d1d1d6', // Хорошо видимые границы
    borderSubtle: '#e5e5ea', // Тонкие разделители
    borderStrong: '#aeaeb2', // Акцентные границы
    borderFocus: design.colors.primary[500], // Яркий фокус
    
    // Text - Высокий контраст для читаемости
    text: '#000000', // Чистый чёрный для основного текста
    textSecondary: '#86868b', // iOS-style серый
    textMuted: '#aeaeb2', // Приглушённый текст
    textInverse: design.colors.neutral[0],
    
    // Interactive colors - Яркие и заметные
    primary: design.colors.primary[500], // Яркий синий
    primaryHover: design.colors.primary[600], // Темнее при hover
    primaryActive: design.colors.primary[700], // Ещё темнее при клике
    primarySubtle: design.colors.primary[100], // Заметный фон
    
    // Semantic colors - Высокий контраст
    success: design.colors.success[600],
    successSubtle: design.colors.success[100],
    warning: design.colors.warning[600],
    warningSubtle: design.colors.warning[100],
    danger: design.colors.danger[600],
    dangerSubtle: design.colors.danger[100],
    
    // Special
    overlay: design.colors.overlayLight,
    backdrop: design.colors.backdrop,
    shadow: design.shadow.light,
  },
  
  // ЭТАЛОННАЯ ТЕМНАЯ ТЕМА - Durov-Style Perfection
  dark: {
    // Backgrounds - Deep, comfortable, with perfect hierarchy
    background: design.colors.neutral[925], // Глубокий, но не черный
    surface: design.colors.neutral[875],    // Четкое отличие от фона
    surfaceElevated: design.colors.neutral[850], // Поднятые элементы
    surfaceHover: design.colors.neutral[825],    // Состояние hover
    surfaceActive: design.colors.neutral[800],   // Активное состояние
    
    // Borders - Видимые, но элегантные
    border: design.colors.neutral[750],      // Основные границы
    borderSubtle: design.colors.neutral[800], // Тонкие разделители
    borderStrong: design.colors.neutral[650], // Акцентные границы
    borderFocus: design.colors.primary[500],  // Фокус - яркий синий
    
    // Text - Идеальная читаемость без усталости глаз
    text: design.colors.neutral[100],        // Основной текст - мягкий белый
    textSecondary: design.colors.neutral[350], // Вторичный текст
    textMuted: design.colors.neutral[500],    // Приглушенный текст
    textInverse: design.colors.neutral[900],  // Обратный текст
    
    // Interactive colors - Telegram-style brilliance
    primary: design.colors.primary[400],     // Яркий, но не режущий
    primaryHover: design.colors.primary[300], // Светлее при hover
    primaryActive: design.colors.primary[500], // Темнее при клике
    primarySubtle: 'rgba(14, 165, 233, 0.1)', // Тонкий фон
    
    // Semantic colors - Enhanced visibility
    success: design.colors.success[400],     // Зеленый для темной темы
    successSubtle: 'rgba(34, 197, 94, 0.1)',
    warning: design.colors.warning[400],     // Желтый для темной темы
    warningSubtle: 'rgba(245, 158, 11, 0.1)',
    danger: design.colors.danger[400],       // Красный для темной темы
    dangerSubtle: 'rgba(239, 68, 68, 0.1)',
    
    // Special effects - Enhanced depth
    overlay: design.colors.overlay,          // Более плотный overlay
    backdrop: design.colors.backdropDark,
    shadow: design.shadow.dark,              // Глубокие тени
  },
} as const

export type Theme = (typeof themes)[keyof typeof themes]
export type DesignTokens = typeof design
