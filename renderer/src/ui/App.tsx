import React, { useEffect, useState } from 'react'
import { design } from './design/tokens'
import { ThemeProvider, useTheme } from './theme/ThemeContext'
import { ConfirmDialogProvider, useConfirmDialog } from './ConfirmDialogContext'
import { LoadingScreen } from './screens/LoadingScreen'
import { LicenseScreen } from './screens/LicenseScreen'
import { WorkersScreen } from './screens/WorkersScreen'
import { MassMessagesScreen } from './screens/MailingsScreen'
import { ScreenProvider } from './ScreenContext'
import { OnboardingModal } from './components/OnboardingModal'
import { TitleBar } from './components/TitleBar'

export type Screen = 'loading' | 'license' | 'workers' | 'massMessages'

const AppContent: React.FC = () => {
  const [screen, setScreen] = useState<Screen>('loading')
  const [showOnboarding, setShowOnboarding] = useState(false)
  const { theme } = useTheme()
  const { confirm } = useConfirmDialog()
  
  // Global styles for the app
  const globalStyles = `
    * {
      box-sizing: border-box;
      scrollbar-width: none;
      -ms-overflow-style: none;
    }
    
    *::-webkit-scrollbar {
      width: 0;
      height: 0;
    }
    
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      font-family: ${design.typography.fontFamily};
      font-size: ${design.typography.fontSize.base};
      line-height: ${design.typography.lineHeight.normal};
      color: ${theme.text};
      background: ${theme.background};
      overflow: hidden;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    
    #root {
      height: 100vh;
      overflow: hidden;
    }
    
    /* Selection styles */
    ::selection {
      background: ${theme.primary}20;
      color: ${theme.text};
    }
    
    /* Focus styles */
    :focus-visible {
      outline: 2px solid ${theme.borderFocus};
      outline-offset: 2px;
      border-radius: 4px;
    }
    
    /* Animation keyframes */
    @keyframes fadeIn {
      from {
        opacity: 0;
        transform: translateY(20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
    
    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateX(20px);
      }
      to {
        opacity: 1;
        transform: translateX(0);
      }
    }
    
    @keyframes spin {
      from {
        transform: rotate(0deg);
      }
      to {
        transform: rotate(360deg);
      }
    }
    
    @keyframes pulse {
      0%, 100% {
        opacity: 1;
      }
      50% {
        opacity: 0.5;
      }
    }
    
    @keyframes bounce {
      0%, 20%, 53%, 80%, 100% {
        transform: translate3d(0, 0, 0);
      }
      40%, 43% {
        transform: translate3d(0, -8px, 0);
      }
      70% {
        transform: translate3d(0, -4px, 0);
      }
      90% {
        transform: translate3d(0, -2px, 0);
      }
    }

    /* Utility classes */
    .animate-fadeIn {
      animation: fadeIn ${design.animation.duration.normal} ${design.animation.easing.ease} forwards;
    }
    
    .animate-slideIn {
      animation: slideIn ${design.animation.duration.normal} ${design.animation.easing.ease} forwards;
    }
    
    .animate-spin {
      animation: spin 1s linear infinite;
    }
    
    .animate-pulse {
      animation: pulse 2s ease-in-out infinite;
    }
    
    .animate-bounce {
      animation: bounce 1s ease infinite;
    }
  `

  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Add a small delay for smooth loading experience
        await new Promise(resolve => setTimeout(resolve, 800))
        
        const result = await window.api.bootstrap()
        
        if (!result.hasLicense) {
          setScreen('license')
        } else {
          setScreen('workers')
        }
      } catch (error) {
        console.error('Failed to initialize app:', error)
        // Fallback to license screen on error
        setScreen('license')
      }
    }

    initializeApp()
  }, [])

  const handleLicenseSuccess = async () => {
    setScreen('workers')
    
    // Check if onboarding needs to be shown
    try {
      const { completed } = await window.api.onboarding.check()
      if (!completed) {
        // Small delay to let the screen transition complete
        setTimeout(() => {
          setShowOnboarding(true)
        }, 300)
      }
    } catch (error) {
      console.error('Failed to check onboarding status:', error)
    }
  }

  const handleOnboardingComplete = async () => {
    try {
      await window.api.onboarding.complete()
      setShowOnboarding(false)
    } catch (error) {
      console.error('Failed to complete onboarding:', error)
      // Still close it even if save fails
      setShowOnboarding(false)
    }
  }

  const handleOnboardingSkip = async () => {
    const confirmed = await confirm({
      title: 'Skip Setup?',
      message: 'The app won\'t work properly without completing the setup.',
      confirmLabel: 'Skip Anyway',
      cancelLabel: 'Continue Setup',
      variant: 'warning',
    })
    
    if (confirmed) {
      handleOnboardingComplete()
    }
  }

  const appStyle: React.CSSProperties = {
    height: '100vh',
    width: '100vw',
    overflow: 'hidden',
    background: theme.background,
    fontFamily: design.typography.fontFamily,
    filter: showOnboarding ? 'blur(8px)' : 'none',
    transition: `filter ${design.animation.duration.slow} ${design.animation.easing.ease}`,
  }

  const contentStyle: React.CSSProperties = {
    paddingTop: 40, // Height of title bar
    height: '100vh', // Full viewport height
    overflow: 'hidden',
    boxSizing: 'border-box', // Include padding in height calculation
  }

  return (
    <>
      <style>{globalStyles}</style>
      <ScreenProvider screen={screen} setScreen={setScreen}>
        <div style={appStyle}>
          {/* Custom Title Bar */}
          <TitleBar />
          
          {/* Main Content */}
          <div style={contentStyle}>
            {screen === 'loading' && <LoadingScreen />}
            {screen === 'license' && <LicenseScreen onSuccess={handleLicenseSuccess} />}
            {screen === 'workers' && <WorkersScreen />}
            {screen === 'massMessages' && <MassMessagesScreen />}
          </div>
        </div>
        
        <OnboardingModal
          isOpen={showOnboarding}
          onComplete={handleOnboardingComplete}
          onSkip={handleOnboardingSkip}
        />
      </ScreenProvider>
    </>
  )
}

export const App: React.FC = () => {
  return (
    <ThemeProvider defaultMode="dark">
      <ConfirmDialogProvider>
        <AppContent />
      </ConfirmDialogProvider>
    </ThemeProvider>
  )
}