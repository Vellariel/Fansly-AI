/**
 * OnboardingModal Component
 * First-time setup guide with smooth, Telegram-style UX
 * Appears once after license activation to guide new users
 */

import React, { useEffect, useState } from 'react'
import { design } from '../design/tokens'
import { useTheme, useShadow } from '../theme/ThemeContext'
import { Button } from './Button'
import { MonitorIcon, LockIcon, UsersIcon, ArrowRightIcon, CheckIcon, ArrowLeftIcon } from '../icons'

export interface OnboardingModalProps {
  isOpen: boolean
  onComplete: () => void
  onSkip: () => void
}

interface StepItem {
  text: string
  link?: {
    text: string
    url: string
  }
}

interface Step {
  id: number
  icon: React.ReactNode
  title: string
  description: string
  items: StepItem[]
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  onComplete,
  onSkip,
}) => {
  const [currentStep, setCurrentStep] = useState(0)
  const [isVisible, setIsVisible] = useState(false)
  const [isAnimating, setIsAnimating] = useState(false)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [copiedText, setCopiedText] = useState<string | null>(null)
  const { theme } = useTheme()
  const shadow = useShadow()

  const steps: Step[] = [
    {
      id: 1,
      icon: <MonitorIcon size={32} />,
      title: 'Set Up Browser Profile',
      description: 'Download and configure Dolphin Anty for secure account management',
      items: [
        {
          text: 'Download and install',
          link: { text: 'dolphin-anty.net', url: 'https://dolphin-anty.net' }
        },
        { text: 'Create a new browser profile' },
        { text: 'Copy your Profile ID' },
      ],
    },
    {
      id: 2,
      icon: <LockIcon size={32} />,
      title: 'Log In to Fansly',
      description: 'Use your Dolphin profile to access your account',
      items: [
        { text: 'Launch your Dolphin Anty profile' },
        {
          text: 'Open',
          link: { text: 'fansly.com', url: 'https://fansly.com' }
        },
        { text: 'Sign in to your Fansly account' },
      ],
    },
    {
      id: 3,
      icon: <UsersIcon size={32} />,
      title: 'Create Two Lists',
      description: 'Required for automatic subscriber segmentation',
      items: [
        {
          text: 'Go to',
          link: { text: 'fansly.com/lists', url: 'https://fansly.com/lists' }
        },
        { text: 'Create a list named "Active Chat"' },
        { text: 'Create a list named "Completed"' },
      ],
    },
  ]

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true)
      requestAnimationFrame(() => {
        setIsAnimating(true)
      })
    } else {
      setIsAnimating(false)
      const timer = setTimeout(() => {
        setIsVisible(false)
        setCurrentStep(0)
      }, 300)
      return () => clearTimeout(timer)
    }
  }, [isOpen])

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        handleBackdropClick()
      }
    }

    if (isOpen) {
      document.addEventListener('keydown', handleEscape)
    }

    return () => {
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  if (!isVisible) return null

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setIsTransitioning(true)
      setTimeout(() => {
        setCurrentStep(currentStep + 1)
        setIsTransitioning(false)
      }, 150)
    } else {
      onComplete()
    }
  }

  const handleBack = () => {
    if (currentStep > 0) {
      setIsTransitioning(true)
      setTimeout(() => {
        setCurrentStep(currentStep - 1)
        setIsTransitioning(false)
      }, 150)
    }
  }

  const handleBackdropClick = () => {
    onSkip()
  }

  const handleCopyLink = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedText(text)
      setTimeout(() => {
        setCopiedText(null)
      }, 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  const overlayStyle: React.CSSProperties = {
    position: 'fixed',
    inset: 0,
    backgroundColor: theme.overlay,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: design.spacing[4],
    zIndex: design.zIndex.modal,
    opacity: isAnimating ? 1 : 0,
    transition: `opacity ${design.animation.duration.slow} ${design.animation.easing.ease}`,
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
  }

  const dialogStyle: React.CSSProperties = {
    backgroundColor: theme.surface,
    borderRadius: design.radius['2xl'],
    boxShadow: shadow.xl,
    border: `1px solid ${theme.border}`,
    width: '100%',
    maxWidth: '560px',
    transform: isAnimating ? 'translateY(0) scale(1)' : 'translateY(30px) scale(0.96)',
    transition: `transform ${design.animation.duration.slow} ${design.animation.easing.spring}`,
    outline: 'none',
    position: 'relative',
    overflow: 'hidden',
  }

  const headerStyle: React.CSSProperties = {
    padding: design.spacing[6],
    paddingBottom: design.spacing[4],
    borderBottom: `1px solid ${theme.borderSubtle}`,
    position: 'relative',
  }

  const progressBarContainerStyle: React.CSSProperties = {
    display: 'flex',
    gap: design.spacing[2],
    marginBottom: design.spacing[4],
  }

  const progressBarStyle = (index: number): React.CSSProperties => ({
    flex: 1,
    height: '3px',
    borderRadius: design.radius.full,
    backgroundColor: theme.borderSubtle,
    overflow: 'hidden',
    position: 'relative',
  })

  const progressBarFillStyle = (index: number): React.CSSProperties => ({
    position: 'absolute',
    top: 0,
    left: 0,
    height: '100%',
    width: index <= currentStep ? '100%' : '0%',
    backgroundColor: theme.primary,
    transition: `width ${design.animation.duration.slow} ${design.animation.easing.spring}`,
    borderRadius: design.radius.full,
  })

  const backButtonStyle: React.CSSProperties = {
    position: 'absolute',
    top: design.spacing[6],
    right: design.spacing[6],
    background: 'transparent',
    border: 'none',
    padding: `${design.spacing[2]} ${design.spacing[3]}`,
    cursor: 'pointer',
    color: theme.textMuted,
    display: 'flex',
    alignItems: 'center',
    gap: design.spacing[2],
    fontSize: design.typography.fontSize.sm,
    fontWeight: design.typography.fontWeight.medium,
    opacity: currentStep === 0 ? 0 : 0.7,
    pointerEvents: currentStep === 0 ? 'none' : 'auto',
    transition: `opacity ${design.animation.duration.normal} ${design.animation.easing.ease}`,
    borderRadius: design.radius.md,
  }

  const stepCountStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.xs,
    color: theme.textMuted,
    fontWeight: design.typography.fontWeight.medium,
    letterSpacing: '0.05em',
  }

  const contentStyle: React.CSSProperties = {
    padding: design.spacing[6],
    minHeight: '340px',
    display: 'flex',
    flexDirection: 'column',
  }

  const iconContainerStyle: React.CSSProperties = {
    width: 80,
    height: 80,
    borderRadius: design.radius.xl,
    background: theme.primarySubtle,
    color: theme.primary,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: design.spacing[5],
    transition: `all ${design.animation.duration.normal} ${design.animation.easing.spring}`,
  }

  const titleStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize['2xl'],
    fontWeight: design.typography.fontWeight.semibold,
    color: theme.text,
    marginBottom: design.spacing[2],
    lineHeight: design.typography.lineHeight.tight,
  }

  const descriptionStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.base,
    color: theme.textSecondary,
    lineHeight: design.typography.lineHeight.relaxed,
    marginBottom: design.spacing[6],
  }

  const itemsListStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: design.spacing[4],
  }

  const itemStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'flex-start',
    gap: design.spacing[3],
    fontSize: design.typography.fontSize.base,
    color: theme.text,
    lineHeight: design.typography.lineHeight.relaxed,
  }

  const bulletStyle: React.CSSProperties = {
    width: '6px',
    height: '6px',
    borderRadius: design.radius.full,
    backgroundColor: theme.primary,
    marginTop: '9px',
    flexShrink: 0,
  }

  const linkStyle: React.CSSProperties = {
    color: theme.primary,
    fontWeight: design.typography.fontWeight.medium,
    cursor: 'pointer',
    transition: `all ${design.animation.duration.fast} ${design.animation.easing.ease}`,
    textDecoration: 'none',
    borderBottom: `1.5px solid ${theme.primary}60`,
    paddingBottom: '1px',
  }

  const toastStyle: React.CSSProperties = {
    position: 'fixed',
    bottom: design.spacing[6],
    left: '50%',
    transform: copiedText ? 'translateX(-50%) translateY(0)' : 'translateX(-50%) translateY(20px)',
    padding: `${design.spacing[3]} ${design.spacing[4]}`,
    backgroundColor: theme.surface,
    color: theme.text,
    border: `1px solid ${theme.border}`,
    borderRadius: design.radius.lg,
    boxShadow: shadow.xl,
    fontSize: design.typography.fontSize.sm,
    fontWeight: design.typography.fontWeight.medium,
    zIndex: design.zIndex.toast,
    opacity: copiedText ? 1 : 0,
    pointerEvents: 'none',
    transition: `all ${design.animation.duration.normal} ${design.animation.easing.spring}`,
    display: 'flex',
    alignItems: 'center',
    gap: design.spacing[2],
  }

  const footerStyle: React.CSSProperties = {
    padding: design.spacing[6],
    paddingTop: design.spacing[4],
    borderTop: `1px solid ${theme.borderSubtle}`,
    display: 'flex',
    justifyContent: 'flex-end',
  }

  const step = steps[currentStep]

  return (
    <div
      style={overlayStyle}
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div style={dialogStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <div style={progressBarContainerStyle}>
            {steps.map((_, index) => (
              <div key={index} style={progressBarStyle(index)}>
                <div style={progressBarFillStyle(index)} />
              </div>
            ))}
          </div>

          <div style={stepCountStyle}>
            STEP {currentStep + 1} OF {steps.length}
          </div>

          {currentStep > 0 && (
            <button
              style={backButtonStyle}
              onClick={handleBack}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = '1'
                e.currentTarget.style.color = theme.text
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = '0.7'
                e.currentTarget.style.color = theme.textMuted
              }}
            >
              <ArrowLeftIcon size={14} />
              <span>Back</span>
            </button>
          )}
        </div>

        <div style={contentStyle}>
          <div
            style={{
              ...iconContainerStyle,
              opacity: isAnimating && !isTransitioning ? 1 : 0,
              transform: isAnimating && !isTransitioning ? 'scale(1)' : 'scale(0.8)',
            }}
          >
            {step.icon}
          </div>

          <h2
            id="onboarding-title"
            style={{
              ...titleStyle,
              opacity: isAnimating && !isTransitioning ? 1 : 0,
              transform: isAnimating && !isTransitioning ? 'translateY(0)' : 'translateY(10px)',
              transition: `all ${design.animation.duration.slow} ${design.animation.easing.spring} 100ms`,
            }}
          >
            {step.title}
          </h2>

          <p
            style={{
              ...descriptionStyle,
              opacity: isAnimating && !isTransitioning ? 1 : 0,
              transform: isAnimating && !isTransitioning ? 'translateY(0)' : 'translateY(10px)',
              transition: `all ${design.animation.duration.slow} ${design.animation.easing.spring} 150ms`,
            }}
          >
            {step.description}
          </p>

          <div style={itemsListStyle}>
            {step.items.map((item, index) => (
              <div
                key={`${currentStep}-${index}`}
                style={{
                  ...itemStyle,
                  opacity: isAnimating && !isTransitioning ? 1 : 0,
                  transform: isAnimating && !isTransitioning ? 'translateY(0)' : 'translateY(10px)',
                  transition: `all ${design.animation.duration.slow} ${design.animation.easing.spring} ${200 + index * 50}ms`,
                }}
              >
                <div style={bulletStyle} />
                <span>
                  {item.text}
                  {item.link && (
                    <>
                      {' '}
                      <span
                        onClick={() => handleCopyLink(item.link!.text)}
                        style={linkStyle}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.color = theme.primaryHover
                          e.currentTarget.style.borderBottomColor = theme.primaryHover
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.color = theme.primary
                          e.currentTarget.style.borderBottomColor = `${theme.primary}60`
                        }}
                      >
                        {item.link.text}
                      </span>
                    </>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div style={footerStyle}>
          <Button
            size="md"
            onClick={handleNext}
            style={{
              minWidth: '140px',
              gap: design.spacing[2],
            }}
          >
            {currentStep === steps.length - 1 ? (
              <>
                <CheckIcon size={16} />
                Get Started
              </>
            ) : (
              <>
                Next
                <ArrowRightIcon size={16} />
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Toast notification */}
      <div style={toastStyle}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={theme.primary} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6L9 17l-5-5"></path>
        </svg>
        <span>Copied to clipboard</span>
      </div>
    </div>
  )
}

